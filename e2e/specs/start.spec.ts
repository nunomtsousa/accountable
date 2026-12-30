import AxeBuilder from "@axe-core/playwright";

import { expect, test } from "../support/fixtures";
import { contacts, deals, organizations } from "../support/records";

const SCREENS = [
  { path: "/", heading: "Dashboard" },
  { path: "/organizations", heading: "Organizations" },
  { path: "/contacts", heading: "Contacts" },
  { path: "/deals", heading: "Deals" },
  { path: "/pipeline", heading: "Pipeline" },
] as const;

test("criterion 1: the app starts on the dashboard, and each section shows the sample data", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

  await page.goto("/organizations");
  await expect(page.locator("tbody tr")).toHaveCount((await organizations(request)).length);
  await page.goto("/contacts");
  await expect(page.locator("tbody tr")).toHaveCount((await contacts(request)).length);
  await page.goto("/deals");
  await expect(page.locator("tbody tr")).toHaveCount((await deals(request)).length);
});

for (const screen of SCREENS) {
  test(`N-4: the ${screen.heading} screen has no automatically detectable accessibility violations`, async ({ page }) => {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { name: screen.heading, level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`);
    expect(summary, "axe violations").toEqual([]);
  });
}

test("N-4: record pages and an open dialog have no automatically detectable accessibility violations", async ({ page, request }) => {
  const org = (await organizations(request))[0];
  const contact = (await contacts(request)).find((c) => c.organization)!;
  const deal = (await deals(request)).find((d) => d.main_contact)!;
  const scan = async () => {
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`);
  };

  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
  expect(await scan(), "organization page").toEqual([]);

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { name: contact.name, level: 1 })).toBeVisible();
  expect(await scan(), "contact page").toEqual([]);

  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { name: deal.name, level: 1 })).toBeVisible();
  expect(await scan(), "deal page").toEqual([]);

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit deal" })).toBeVisible();
  expect(await scan(), "deal dialog").toEqual([]);
});
