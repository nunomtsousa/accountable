import { expect, test } from "../support/fixtures";
import { get, post } from "../support/api";
import { byName, organizations, type Org } from "../support/records";

test("O-1: the table has the five columns and sorts by name by default, with the counts from the API", async ({ page, request }) => {
  await page.goto("/organizations");
  const orgs = await organizations(request);
  const rows = page.getByRole("table", { name: "Organizations" }).locator("tbody tr");
  await expect(rows).toHaveCount(orgs.length);
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  for (const heading of ["Industry", "Website", "Contacts", "Deals"]) {
    await expect(page.getByRole("columnheader", { name: heading })).toBeVisible();
  }
  const expected = byName(orgs);
  for (const [index, org] of expected.entries()) {
    const cells = rows.nth(index).locator("td");
    await expect(cells.nth(0)).toHaveText(org.name);
    await expect(cells.nth(3)).toHaveText(String(org.contact_count));
    await expect(cells.nth(4)).toHaveText(String(org.deal_count));
  }
});

test("G-2: a search box filters as you type, headings sort in both directions, and the count changes", async ({ page }) => {
  await page.goto("/organizations");
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("logistics");
  await expect(page.getByText("1 of 10 organizations")).toBeVisible();
  await search.fill("zzz-no-match");
  await expect(page.getByText("No organizations match “zzz-no-match”.")).toBeVisible();
  await search.fill("");

  await page.getByRole("button", { name: "Name" }).click();
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("tbody tr").first().locator("td").first()).toHaveText("Whitlock & Reyes Advisory");
});

test("O-2: the search matches name, industry, website and notes", async ({ page }) => {
  await page.goto("/organizations");
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("software");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText("Larkspur Software");
  await search.fill("budgets are set");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText("Northgate Academy");
  await search.fill("brightside.example");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr").first()).toContainText("Brightside Retail Group");
});

test("G-2: add, edit and find an organization, and the change is still there after a reload", async ({ page, request }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel(/Name/).fill("Acme Testing Co");
  await dialog.getByLabel("Industry").fill("Testing");
  await dialog.getByLabel(/Name/).press("Enter");
  await expect(page.getByText("Organization added")).toBeVisible();
  await expect(page.getByRole("row", { name: /Acme Testing Co/ })).toBeVisible();

  await page.getByRole("button", { name: "Edit Acme Testing Co" }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await edit.getByLabel("Industry").fill("Software testing");
  await edit.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByRole("row", { name: /Acme Testing Co.*Software testing/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("row", { name: /Acme Testing Co.*Software testing/ })).toBeVisible();
  const saved = (await organizations(request)).find((o) => o.name === "Acme Testing Co");
  expect(saved?.industry).toBe("Software testing");
});

test("G-3: a required name is flagged next to the field and nothing is saved", async ({ page, request }) => {
  const before = (await organizations(request)).length;
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByRole("button", { name: "Save organization" }).click();
  await expect(dialog.getByText("Enter the organization’s name")).toBeVisible();
  await expect(dialog.getByLabel(/Name/)).toHaveAttribute("aria-invalid", "true");
  expect((await organizations(request)).length).toBe(before);
});

test("G-4: delete asks first, says what stays with counts, starts on Cancel, and then deletes", async ({ page, request }) => {
  const harbor = (await organizations(request)).find((o) => o.name === "Harbor & Pine Logistics")!;
  const impact = await get<{ contacts: number; deals: number }>(request, `/organizations/${harbor.id}/impact`);
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Harbor & Pine Logistics" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete Harbor & Pine Logistics?" });
  await expect(dialog).toContainText(`${impact.contacts} contact`);
  await expect(dialog).toContainText(`${impact.deals} deal`);
  await expect(dialog).toContainText("will show “No organization”");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: /Harbor & Pine Logistics/ })).toHaveCount(0);
  const contacts = await get<{ organization: null | { name: string } }[]>(request, "/contacts");
  expect(contacts.filter((c) => c.organization === null).length).toBeGreaterThan(3);
});

test("O-3: an organization's page lists its contacts and deals, and Add contact starts with it filled in", async ({ page, request }) => {
  const orgs = await organizations(request);
  const org = orgs.find((o) => o.name === "Meridian Health Partners") as Org;
  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: "Meridian Health Partners" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Contacts at Meridian Health Partners" }).locator("tbody tr")).toHaveCount(org.contact_count);
  await expect(page.getByRole("table", { name: "Deals with Meridian Health Partners" }).locator("tbody tr")).toHaveCount(org.deal_count);

  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await expect(dialog.getByRole("combobox", { name: /Organization/ })).toHaveText("Meridian Health Partners");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Add deal" }).click();
  const deal = page.getByRole("dialog", { name: "Add deal" });
  await expect(deal.getByRole("combobox", { name: /Organization/ })).toHaveText("Meridian Health Partners");
});

test("O-4: deleting an organization leaves its contacts and deals with no organization", async ({ page, request }) => {
  const org = (await organizations(request)).find((o) => o.name === "Northgate Academy")!;
  const impact = await get<{ contacts: number; deals: number }>(request, `/organizations/${org.id}/impact`);
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(`${impact.deals} deal`);
  await page.getByRole("dialog").getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  const deals = await get<{ organization: null | { id: number } }[]>(request, "/deals");
  expect(deals.filter((d) => d.organization === null).length).toBeGreaterThan(0);
  await page.goto("/deals");
  await expect(page.getByText("No organization").first()).toBeVisible();
});
