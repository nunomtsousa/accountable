import { expect, test } from "../support/fixtures";
import { get } from "../support/api";
import { deals } from "../support/records";

const STAGE_ORDER = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];

test("DL-1: the name is required and the value must be whole dollars", async ({ page, request }) => {
  const before = (await deals(request)).length;
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(dialog.getByText("Enter the deal’s name")).toBeVisible();
  await dialog.getByLabel(/Name/).fill("Pilot");
  await dialog.getByLabel(/Value/).fill("12.5");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(dialog.getByText("Enter whole dollars, 0 or more")).toBeVisible();
  expect((await deals(request)).length).toBe(before);
});

test("DL-1: picking a stage fills in its probability, and picking Won fills in today as the close date", async ({ page, request }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel(/Name/).fill("Pilot in proposal");
  await dialog.getByLabel(/^Stage/).selectOption("proposal");
  await expect(dialog.getByLabel("Probability")).toHaveValue("50");
  await dialog.getByLabel(/Value/).fill("24000");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal added")).toBeVisible();
  const row = page.getByRole("row", { name: /Pilot in proposal/ });
  await expect(row.getByText("Proposal", { exact: true })).toBeVisible();
  await expect(row.getByText("50%")).toBeVisible();
  const saved = (await deals(request)).find((d) => d.name === "Pilot in proposal")!;
  expect(saved).toMatchObject({ stage: "proposal", probability: 50, value: 24000 });

  await page.getByRole("button", { name: "Edit Pilot in proposal" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel(/^Stage/).selectOption("won");
  await expect(edit.getByLabel("Probability")).toHaveValue("100");
  await expect(edit.getByLabel("Close date")).toHaveValue("2026-12-29");
  await edit.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  const won = (await deals(request)).find((d) => d.id === saved.id)!;
  expect(won).toMatchObject({ stage: "won", probability: 100, close_date: "2026-12-29" });
});

test("DL-2: the default order is pipeline order, and clicking Stage sorts by pipeline order rather than the alphabet", async ({ page }) => {
  await page.goto("/deals");
  const stageCells = page.locator("tbody tr td:nth-child(4)");
  const defaults = await stageCells.allTextContents();
  const indexes = defaults.map((label) => STAGE_ORDER.indexOf(label.trim()));
  expect(indexes.every((index, i) => i === 0 || index >= indexes[i - 1])).toBe(true);

  // Stage is already the sort column, so a click on it would reverse. Switch away first.
  await page.getByRole("button", { name: "Value" }).click();
  await page.getByRole("button", { name: "Stage" }).click();
  const sorted = (await stageCells.allTextContents()).map((s) => s.trim());
  expect(sorted[0]).toBe("New");
  expect(sorted.at(-1)).toBe("Lost");
  await expect(page.getByRole("columnheader", { name: "Stage" })).toHaveAttribute("aria-sort", "ascending");
});

test("DL-3: the search matches name, organization, main contact and stage", async ({ page, request }) => {
  await page.goto("/deals");
  const all = await deals(request);
  const search = page.getByRole("searchbox", { name: "Search deals" });
  await search.fill("negotiation");
  await expect(page.locator("tbody tr")).toHaveCount(all.filter((d) => d.stage === "negotiation").length);
  const withContact = all.find((d) => d.main_contact)!;
  await search.fill(withContact.main_contact!.name);
  await expect(page.locator("tbody tr").filter({ hasText: withContact.name })).toHaveCount(1);
  await search.fill(withContact.organization?.name ?? withContact.name);
  await expect(page.locator("tbody tr").filter({ hasText: withContact.name })).toHaveCount(1);
});

test("DL-4: a late deal shows its date, the Late label and the days, and the table counts match the API", async ({ page, request }) => {
  await page.goto("/deals");
  const all = await deals(request);
  const late = all.filter((d) => d.is_late);
  expect(late.length).toBeGreaterThan(0);
  const lateRows = page.locator("tbody tr").filter({ hasText: "Late by" });
  await expect(lateRows).toHaveCount(late.length);
  const example = late[0];
  await expect(page.getByRole("row", { name: new RegExp(example.name) })).toContainText(`Late by ${example.days_late} day`);
});

test("DL-5: a deal's page shows its details and a timeline with its stage changes, newest first", async ({ page, request }) => {
  const all = await deals(request);
  const moved = all.find((d) => d.stage === "proposal")!;
  await page.goto(`/deals/${moved.id}`);
  await expect(page.getByRole("heading", { name: moved.name })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("Expected revenue");
  await expect(details.getByText(moved.organization ? moved.organization.name : "No organization")).toBeVisible();
  await expect(details.getByText(moved.main_contact ? moved.main_contact.name : "No main contact")).toBeVisible();
  const expected = await get<{ description: string }[]>(request, `/deals/${moved.id}/timeline`);
  expect(expected.some((a) => a.description.startsWith("Moved from"))).toBe(true);
  const items = page.locator("section[aria-labelledby='timeline'] li");
  await expect(items).toHaveCount(expected.length);
  for (const [index, activity] of expected.entries()) {
    await expect(items.nth(index)).toContainText(activity.description);
  }
});

test("DL-5: a deal with no organization says so on its page, and one with no main contact says so too", async ({ page, request }) => {
  const all = await deals(request);
  const noOrganization = all.find((d) => d.organization === null)!;
  await page.goto(`/deals/${noOrganization.id}`);
  await expect(page.getByText("No organization")).toBeVisible();

  const noContact = all.find((d) => d.main_contact === null)!;
  await page.goto(`/deals/${noContact.id}`);
  await expect(page.getByText("No main contact")).toBeVisible();
});

test("G-2: an edit changes the stage, the probability shown is the new stage's, and it is saved", async ({ page, request }) => {
  const target = (await deals(request)).find((d) => d.name === "Fleet telematics pilot")!;
  await page.goto("/deals");
  await page.getByRole("button", { name: `Edit ${target.name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByLabel(/^Stage/).selectOption("negotiation");
  await expect(dialog.getByLabel("Probability")).toHaveValue("75");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  const saved = (await deals(request)).find((d) => d.id === target.id)!;
  expect(saved).toMatchObject({ stage: "negotiation", probability: 75 });
});

test("DL-6, G-4: deleting a deal says how many activities go, asks first, and removes it", async ({ page, request }) => {
  const target = (await deals(request)).find((d) => d.name === "Cold store refrigeration upgrade") ?? (await deals(request))[0];
  const impact = await get<{ activities: number }>(request, `/deals/${target.id}/impact`);
  await page.goto("/deals");
  await page.getByRole("button", { name: `Delete ${target.name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${target.name}?` });
  if (impact.activities > 0) await expect(dialog).toContainText(`${impact.activities} activit`);
  await expect(dialog).toContainText("including stage changes");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(target.name) })).toHaveCount(0);
  const gone = await request.get(`/api/deals/${target.id}`, { failOnStatusCode: false });
  expect(gone.status()).toBe(404);
});
