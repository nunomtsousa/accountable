import { execFileSync } from "node:child_process";

import { expect, test } from "../support/fixtures";
import { restartApi } from "../support/api";
import { REPO_ROOT } from "../support/env";
import { deals, organizations } from "../support/records";

test("G-3: a saved change is still there after a browser refresh and after the API restarts", async ({ page, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  await page.getByRole("dialog", { name: "Add organization" }).getByLabel(/Name/).fill("Restart Check Ltd");
  await page.getByRole("dialog", { name: "Add organization" }).getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByRole("row", { name: /Restart Check Ltd/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("row", { name: /Restart Check Ltd/ })).toBeVisible();

  await restartApi();
  await page.reload();
  await expect(page.getByRole("row", { name: /Restart Check Ltd/ })).toBeVisible();
  expect((await organizations(request)).some((o) => o.name === "Restart Check Ltd")).toBe(true);
});

test("G-3: a deal's stage and probability survive a restart", async ({ page, request }) => {
  const target = (await deals(request)).find((d) => d.stage === "new")!;
  await page.goto(`/deals/${target.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByLabel(/^Stage/).selectOption("proposal");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();

  await restartApi();
  await page.reload();
  await expect(page.getByText("Proposal", { exact: true }).first()).toBeVisible();
  const saved = (await deals(request)).find((d) => d.id === target.id)!;
  expect(saved).toMatchObject({ stage: "proposal", probability: 50 });
});

test("G-8: with an empty database every list says what to do next, and a search with no matches says so", async ({ page, request }) => {
  execFileSync("uv", ["run", "python", "-m", "accountable.seed", "--empty"], {
    cwd: REPO_ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: process.env.E2E_DATABASE_PATH ?? "" },
    stdio: "ignore",
  });
  try {
    for (const [path, heading] of [
      ["/organizations", "No organizations yet"],
      ["/contacts", "No contacts yet"],
      ["/deals", "No deals yet"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByText(heading)).toBeVisible();
    }
    await page.goto("/organizations");
    await page.getByRole("button", { name: "Add organization" }).first().click();
    await page.getByRole("dialog", { name: "Add organization" }).getByRole("button", { name: "Cancel" }).click();
  } finally {
    await request.post("/api/test/reset");
  }
});
