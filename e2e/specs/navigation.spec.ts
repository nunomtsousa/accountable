import { expect, test } from "../support/fixtures";
import { contacts, deals, organizations } from "../support/records";

test("G-1: the app opens on the dashboard, and each section has its own URL that survives a reload and the back button", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

  const sections = [
    { link: "Organizations", path: "/organizations", heading: "Organizations" },
    { link: "Contacts", path: "/contacts", heading: "Contacts" },
    { link: "Deals", path: "/deals", heading: "Deals" },
    { link: "Pipeline", path: "/pipeline", heading: "Pipeline" },
  ];
  for (const section of sections) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: section.link }).click();
    await expect(page).toHaveURL(new RegExp(`${section.path}$`));
    await expect(page.getByRole("heading", { name: section.heading, level: 1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: section.heading, level: 1 })).toBeVisible();
  }

  await page.goBack();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
});

test("G-1: a record's page has its own URL, which survives a reload", async ({ page, request }) => {
  const org = (await organizations(request))[0];
  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: org.name, level: 1 })).toBeVisible();
});

test("G-5: names in the tables link to their records", async ({ page, request }) => {
  const org = (await organizations(request)).find((o) => o.name === "Brightside Retail Group")!;
  await page.goto("/organizations");
  await page.getByRole("link", { name: org.name }).click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`));

  const contact = (await contacts(request)).find((c) => c.name === "Kenji Watanabe")!;
  await page.goto("/contacts");
  await page.getByRole("link", { name: contact.name }).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));

  const deal = (await deals(request)).find((d) => d.name === "Store analytics subscription")!;
  await page.goto("/deals");
  await page.getByRole("link", { name: deal.name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
});

test("G-5: names in a timeline and on a contact's page open the records they name", async ({ page, request }) => {
  const deal = (await deals(request)).find((d) => d.main_contact && d.organization)!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("region", { name: "Details" }).getByRole("link", { name: deal.main_contact!.name }).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${deal.main_contact!.id}$`));
  await page.locator("section[aria-labelledby='contact-deals']").getByRole("link", { name: deal.name }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
});
