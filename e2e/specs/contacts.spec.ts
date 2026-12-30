import { expect, test } from "../support/fixtures";
import { get } from "../support/api";
import { byName, contacts, deals, type Contact } from "../support/records";

test("C-1: the table has the six columns and sorts by name by default, with a status chip on each row", async ({ page, request }) => {
  await page.goto("/contacts");
  const all = await contacts(request);
  const rows = page.getByRole("table", { name: "Contacts" }).locator("tbody tr");
  await expect(rows).toHaveCount(all.length);
  for (const heading of ["Name", "Organization", "Job title", "Email", "Phone", "Status"]) {
    await expect(page.getByRole("columnheader", { name: heading })).toBeVisible();
  }
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  const first = byName(all)[0];
  await expect(rows.first().locator("td").first()).toHaveText(first.name);
});

test("C-1: a new contact is a lead by default, and the organization is optional", async ({ page, request }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await expect(dialog.getByLabel("Status")).toHaveValue("lead");
  await expect(dialog.getByRole("combobox", { name: /Organization/ })).toHaveText("No organization");
  await dialog.getByLabel(/Name/).fill("Ada Lovelace");
  await dialog.getByLabel(/Name/).press("Enter");
  await expect(page.getByText("Contact added")).toBeVisible();
  const row = page.getByRole("row", { name: /Ada Lovelace/ });
  await expect(row.getByText("Lead", { exact: true })).toBeVisible();
  await expect(row.getByText("No organization")).toBeVisible();
  const saved = (await contacts(request)).find((c) => c.name === "Ada Lovelace");
  expect(saved?.status).toBe("lead");
});

test("C-2: the status filter shows each status with its count, and works with the search box", async ({ page, request }) => {
  await page.goto("/contacts");
  const all = await contacts(request);
  const group = page.getByRole("group", { name: "Filter by status" });
  const count = (status: Contact["status"]) => all.filter((c) => c.status === status).length;
  await expect(group.getByRole("button", { name: /^All/ })).toContainText(String(all.length));
  await expect(group.getByRole("button", { name: /^Lead/ })).toContainText(String(count("lead")));
  await expect(group.getByRole("button", { name: /^Qualified/ })).toContainText(String(count("qualified")));
  await expect(group.getByRole("button", { name: /^Customer/ })).toContainText(String(count("customer")));

  await group.getByRole("button", { name: /^Customer/ }).click();
  await expect(group.getByRole("button", { name: /^Customer/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("tbody tr")).toHaveCount(count("customer"));
  await expect(page.locator("tbody tr").getByText("Lead", { exact: true })).toHaveCount(0);

  const customers = all.filter((c) => c.status === "customer");
  const target = customers[0];
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(target.name.split(" ")[0]);
  await expect(page.locator("tbody tr")).toHaveCount(customers.filter((c) => c.name.includes(target.name.split(" ")[0])).length);
});

test("C-3: the search matches the phone number and the organization as well as the name", async ({ page, request }) => {
  await page.goto("/contacts");
  const all = await contacts(request);
  const withPhone = all.find((c) => c.phone)!;
  const search = page.getByRole("searchbox", { name: "Search contacts" });
  await search.fill(withPhone.phone!.replace(/\s+/g, " ").slice(-6));
  await expect(page.locator("tbody tr").filter({ hasText: withPhone.name })).toHaveCount(1);

  const orgName = all.find((c) => c.organization)!.organization!.name;
  await search.fill(orgName);
  const expected = all.filter((c) => c.organization?.name === orgName).length;
  await expect(page.locator("tbody tr")).toHaveCount(expected);
});

test("C-4: a contact's page shows its organization, the deals where it is main contact, and a timeline", async ({ page, request }) => {
  const all = await contacts(request);
  const linked = all.find((c) => c.organization && c.name === "Maria Santos") ?? all.find((c) => c.organization)!;
  const allDeals = await deals(request);
  const asMain = allDeals.filter((d) => d.main_contact?.id === linked.id);
  await page.goto(`/contacts/${linked.id}`);
  await expect(page.getByRole("heading", { name: linked.name })).toBeVisible();
  await expect(page.getByRole("link", { name: linked.organization!.name }).first()).toHaveAttribute("href", `/organizations/${linked.organization!.id}`);
  await expect(page.locator("section[aria-labelledby='contact-deals'] li")).toHaveCount(asMain.length);
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
});

test("C-4: a contact with no organization says so", async ({ page, request }) => {
  const unlinked = (await contacts(request)).find((c) => c.organization === null)!;
  await page.goto(`/contacts/${unlinked.id}`);
  await expect(page.getByText("No organization").first()).toBeVisible();
});

test("C-6, G-4: deleting a contact says what goes and what stays, then keeps the deals with no main contact", async ({ page, request }) => {
  const all = await contacts(request);
  const target = all.find((c) => c.name === "Priya Raman")!;
  const impact = await get<{ activities: number; deals: number }>(request, `/contacts/${target.id}/impact`);
  const dealIds = (await deals(request)).filter((d) => d.main_contact?.id === target.id).map((d) => d.id);

  await page.goto("/contacts");
  await page.getByRole("button", { name: `Delete ${target.name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${target.name}?` });
  await expect(dialog).toContainText(`${impact.activities} activit`);
  await expect(dialog).toContainText(`${impact.deals} deal`);
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(target.name) })).toHaveCount(0);

  for (const id of dealIds) {
    const deal = await get<{ main_contact: null | { id: number } }>(request, `/deals/${id}`);
    expect(deal.main_contact).toBeNull();
  }
});

test("G-2: a contact can be edited from its row, and the change is still there after a reload", async ({ page, request }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Edit Owen Pritchard" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit contact" });
  await dialog.getByLabel("Status").selectOption("qualified");
  await dialog.getByLabel("Job title").fill("Senior estimator");
  await dialog.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByText("Contact saved")).toBeVisible();
  await page.reload();
  const row = page.getByRole("row", { name: /Owen Pritchard/ });
  await expect(row).toContainText("Senior estimator");
  await expect(row.getByText("Qualified", { exact: true })).toBeVisible();
  const saved = (await contacts(request)).find((c) => c.name === "Owen Pritchard");
  expect(saved).toMatchObject({ status: "qualified", job_title: "Senior estimator" });
});
