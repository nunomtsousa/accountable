import { expect, test } from "../support/fixtures";
import { get, post } from "../support/api";
import { contacts, deals } from "../support/records";

test("A-1: a call logged from a contact's page appears at the top of its timeline with its follow-up", async ({ page, request }) => {
  const maria = (await contacts(request)).find((c) => c.name === "Maria Santos")!;
  await page.goto(`/contacts/${maria.id}`);
  await page.getByRole("radio", { name: "Call" }).check();
  await page.getByLabel(/What happened/).fill("Confirmed the renewal date and the seat count");
  await page.getByLabel("Follow-up date").fill("2027-01-05");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();

  const first = page.locator("section[aria-labelledby='timeline'] li").first();
  await expect(first).toContainText("Confirmed the renewal date and the seat count");
  await expect(first).toContainText("Call");
  await expect(first).toContainText("Follow-up Jan 5, 2027");
  const saved = await get<{ type: string; contact: { id: number } | null; deal: unknown }[]>(request, `/contacts/${maria.id}/timeline`);
  expect(saved[0]).toMatchObject({ type: "call", contact: { id: maria.id }, deal: null });
});

test("A-1: a note logged from a deal's page lands on the deal and on its main contact's timeline", async ({ page, request }) => {
  const deal = (await deals(request)).find((d) => d.main_contact && d.stage === "negotiation")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByLabel(/What happened/).fill("Board approval expected on the 14th");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();
  await expect(page.locator("section[aria-labelledby='timeline'] li").first()).toContainText("Board approval expected on the 14th");

  await page.goto(`/contacts/${deal.main_contact!.id}`);
  const entry = page.locator("section[aria-labelledby='timeline'] li").filter({ hasText: "Board approval expected on the 14th" });
  await expect(entry).toHaveCount(1);
  await expect(entry.getByRole("link", { name: deal.name })).toHaveAttribute("href", `/deals/${deal.id}`);
});

test("C-5: an activity logged on a deal shows in its main contact's timeline, labelled with the deal", async ({ page, request }) => {
  const deal = (await deals(request)).find((d) => d.main_contact && d.stage === "proposal")!;
  await post(request, "/activities", { type: "email", description: "Sent the proposal PDF", deal_id: deal.id, contact_id: null, follow_up_date: null });
  await page.goto(`/contacts/${deal.main_contact!.id}`);
  const entry = page.locator("section[aria-labelledby='timeline'] li").filter({ hasText: "Sent the proposal PDF" });
  await expect(entry).toHaveCount(1);
  await expect(entry.getByRole("link", { name: deal.name })).toBeVisible();
});

test("A-3: a follow-up is marked done from the timeline, and reopened", async ({ page, request }) => {
  const maria = (await contacts(request)).find((c) => c.name === "Maria Santos")!;
  await post(request, "/activities", { type: "call", description: "Check the depot list", contact_id: maria.id, deal_id: null, follow_up_date: "2027-01-12" });
  await page.goto(`/contacts/${maria.id}`);
  const entry = page.locator("section[aria-labelledby='timeline'] li").filter({ hasText: "Check the depot list" });
  await entry.getByRole("button", { name: /Mark follow-up done for/ }).click();
  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(entry).toContainText("Follow-up Jan 12, 2027, done");
  let saved = await get<{ description: string; follow_up_done: boolean }[]>(request, `/contacts/${maria.id}/timeline`);
  expect(saved.find((a) => a.description === "Check the depot list")?.follow_up_done).toBe(true);

  await entry.getByRole("button", { name: /Reopen follow-up for/ }).click();
  await expect(page.getByText("Follow-up reopened")).toBeVisible();
  await expect(entry).toContainText("Follow-up Jan 12, 2027");
  saved = await get(request, `/contacts/${maria.id}/timeline`);
  expect(saved.find((a) => a.description === "Check the depot list")?.follow_up_done).toBe(false);
});

test("A-4: an activity can be edited and deleted from the timeline, after asking", async ({ page, request }) => {
  const maria = (await contacts(request)).find((c) => c.name === "Maria Santos")!;
  await post(request, "/activities", { type: "note", description: "Wrong figure in the draft", contact_id: maria.id, deal_id: null, follow_up_date: null });
  await page.goto(`/contacts/${maria.id}`);
  const entry = () => page.locator("section[aria-labelledby='timeline'] li").filter({ hasText: /Wrong figure in the draft|Right figure in the draft/ });

  await entry().getByRole("button", { name: /^Edit note: Wrong figure/ }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await dialog.getByLabel("Description").fill("Right figure in the draft");
  await dialog.getByRole("button", { name: "Save activity" }).click();
  await expect(entry()).toContainText("Right figure in the draft");

  await entry().getByRole("button", { name: /^Delete note: Right figure/ }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this activity?" });
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirm.getByRole("button", { name: "Delete activity" }).click();
  await expect(page.getByText("Activity deleted")).toBeVisible();
  await expect(entry()).toHaveCount(0);
});

test("A-4: a stage change can be edited and deleted, and deleting it leaves the funnel as it was", async ({ page, request }) => {
  const deal = (await deals(request)).find((d) => d.stage === "qualified")!;
  await post(request, `/deals/${deal.id}/move`, { stage: "proposal", index: 0 });
  const before = await get<{ funnel: { steps: { value: number; count: number }[] } }>(request, "/dashboard?months=6");

  await page.goto(`/deals/${deal.id}`);
  const stageEntry = page.locator("section[aria-labelledby='timeline'] li").filter({ hasText: "Moved from Qualified to Proposal" });
  await expect(stageEntry).toHaveCount(1);
  await expect(stageEntry.getByRole("button", { name: /^Edit stage change/ })).toBeVisible();
  await stageEntry.getByRole("button", { name: /^Delete stage change/ }).click();
  await page.getByRole("dialog", { name: "Delete this activity?" }).getByRole("button", { name: "Delete activity" }).click();
  await expect(stageEntry).toHaveCount(0);

  const after = await get<{ funnel: { steps: { value: number; count: number }[] } }>(request, "/dashboard?months=6");
  expect(after.funnel.steps).toEqual(before.funnel.steps);
});

test("A-2: the log form links the activity to the contact it was logged from, and to a deal only if one is picked", async ({ page, request }) => {
  const maria = (await contacts(request)).find((c) => c.name === "Maria Santos")!;
  const target = (await deals(request)).find((d) => d.stage === "new")!;
  await page.goto(`/contacts/${maria.id}`);
  await page.getByLabel(/What happened/).fill("Pairs with a deal");
  await page.getByRole("combobox", { name: /Deal \(optional\)/ }).click();
  await page.getByRole("option", { name: target.name }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();
  const logged = await get<{ description: string; contact: { id: number } | null; deal: { id: number } | null }[]>(request, `/contacts/${maria.id}/timeline`);
  expect(logged.find((a) => a.description === "Pairs with a deal")).toMatchObject({ contact: { id: maria.id }, deal: { id: target.id } });
});

test("D-5: a follow-up logged on a contact shows on the dashboard, and can be marked done there", async ({ page, request }) => {
  const priya = (await contacts(request)).find((c) => c.name === "Priya Raman")!;
  await post(request, "/activities", { type: "call", description: "Send the migration estimate", contact_id: priya.id, deal_id: null, follow_up_date: "2026-12-20" });
  await page.goto("/");
  const followUps = page.getByRole("region", { name: /Follow-ups/ }).or(page.locator("section").filter({ hasText: "Follow-ups" })).first();
  await expect(followUps.getByText("Send the migration estimate")).toBeVisible();
  await followUps.getByRole("button", { name: /Mark follow-up done for call: Send the migration estimate/ }).click();
  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(followUps.getByText("Send the migration estimate")).toHaveCount(0);
  const saved = await get<{ description: string; follow_up_done: boolean }[]>(request, `/contacts/${priya.id}/timeline`);
  expect(saved.find((a) => a.description === "Send the migration estimate")?.follow_up_done).toBe(true);
});

test("D-6: a stage change appears in recent activity on the dashboard, labelled as a stage change", async ({ page, request }) => {
  const deal = (await deals(request)).find((d) => d.stage === "new")!;
  await post(request, `/deals/${deal.id}/move`, { stage: "qualified", index: 0 });
  await page.goto("/");
  const recent = page.locator("section").filter({ hasText: "Recent activity" }).first();
  await expect(recent.getByText("Moved from New to Qualified")).toBeVisible();
  await expect(recent.getByRole("link", { name: deal.name }).first()).toBeVisible();
});
