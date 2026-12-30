import { get } from "../support/api";
import { expect, test } from "../support/fixtures";

// The keyboard-only tests for N-4 are added here later. This one proves P-7, the pipeline's keyboard moves.

interface Row {
  id: number;
  name: string;
  stage: string;
  position: number;
}

test("P-7: a card moves with the keyboard and the move is announced", async ({ page, request }) => {
  await page.goto("/pipeline");
  const board = (stage: string) => page.getByRole("region", { name: stage, exact: true });
  await expect(board("Negotiation")).toBeVisible();
  const live = page.locator('[id^="rfd-announcement"]');
  const before = (await get<Row[]>(request, "/deals")).filter((d) => d.stage === "proposal").sort((a, b) => a.position - b.position);
  const name = before[0].name;
  const card = page.getByRole("article", { name: new RegExp(`^${name}, `) });

  // The card is next in the Tab order after its column's Add deal button, and says how to move it.
  await board("Proposal").getByRole("button", { name: "Add deal" }).focus();
  await page.keyboard.press("Tab");
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute("aria-describedby", /.+/);

  await page.keyboard.press("Space");
  await expect(live).toContainText(`Lifted ${name}, in Proposal, position 1 of ${before.length}`);
  await page.keyboard.press("ArrowRight");
  await expect(live).toContainText(`${name} is over Negotiation, position`);
  await page.keyboard.press("Space");
  await expect(live).toContainText(new RegExp(`Moved ${name} to Negotiation, position \\d of \\d`));

  await expect.poll(async () => (await get<Row[]>(request, "/deals")).find((d) => d.id === before[0].id)?.stage).toBe("negotiation");
  await expect(board("Negotiation").getByRole("link", { name, exact: true })).toBeVisible();
  await expect(board("Proposal").getByRole("link", { name, exact: true })).toHaveCount(0);
});

// ---------- N-4: keyboard only, focus, names, dialogs ----------

test("N-4: the whole organization flow works with the keyboard alone, and focus goes back to the row that opened the dialog", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Name" }).focus();
  await page.keyboard.press("Enter"); // the Name heading: sorts by name, reversing the default
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");

  const edit = page.getByRole("button", { name: /^Edit / }).first();
  await edit.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit organization" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(/Name/)).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
});

test("N-4: a dialog keeps Tab inside itself, and Cancel returns focus to the control that opened it", async ({ page }) => {
  await page.goto("/deals");
  const add = page.getByRole("button", { name: "Add deal" }).first();
  await add.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog).toBeVisible();

  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const insideDialog = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    expect(insideDialog, `Tab step ${i + 1} left the dialog`).toBe(true);
  }
  await dialog.getByRole("button", { name: "Cancel" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
});

test("N-4: keyboard focus is always visible, with an outline on the focused control", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("searchbox", { name: "Search contacts" }).focus();
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement as HTMLElement);
    return { width: style.outlineWidth, style: style.outlineStyle };
  });
  expect(outline.style).not.toBe("none");
  expect(parseFloat(outline.width)).toBeGreaterThan(0);
});

test("N-4: every button on each screen has a name a screen reader can announce", async ({ page }) => {
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll("button, [role='button'], a[href]")]
        .filter((el) => !((el.getAttribute("aria-label") ?? el.textContent ?? "").trim()))
        .map((el) => el.outerHTML.slice(0, 120)),
    );
    expect(unnamed, `unnamed controls on ${path}`).toEqual([]);
  }
});

test("N-4: the sort state of each table is announced, and clicking a heading changes it", async ({ page }) => {
  await page.goto("/deals");
  const heading = page.getByRole("columnheader", { name: "Value" });
  await expect(heading).toHaveAttribute("aria-sort", "none");
  await page.getByRole("button", { name: "Value" }).click();
  await expect(heading).toHaveAttribute("aria-sort", "ascending");
  await page.getByRole("button", { name: "Value" }).click();
  await expect(heading).toHaveAttribute("aria-sort", "descending");
});
