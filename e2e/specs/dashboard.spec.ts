import type { APIRequestContext, Locator, Page } from "@playwright/test";

import type { components } from "../../frontend/src/api/schema";
import { get, post } from "../support/api";
import { TODAY, WEB_ORIGIN } from "../support/env";
import { expect, test } from "../support/fixtures";

type Dashboard = components["schemas"]["Dashboard"];
type Deal = components["schemas"]["DealOut"];
type Activity = components["schemas"]["ActivityOut"];
type Contact = components["schemas"]["ContactOut"];

const OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"];
const FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const money = (amount: number) => `$${amount.toLocaleString("en-US")} USD`;
const deals = (count: number) => `${count} ${count === 1 ? "deal" : "deals"}`;
const monthName = (month: string) => {
  const [year, number] = month.split("-").map(Number);
  return `${MONTH_NAMES[number - 1]} ${year}`;
};
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const region = (page: Page, name: string) => page.getByRole("region", { name });
const summaryOf = (panel: Locator) => panel.locator("p.sr-only");

/** The text of the value beside a label in the hero, whitespace tidied. */
async function heroFigure(page: Page, label: string): Promise<string> {
  const term = region(page, "Headline figures").locator("dt", { hasText: new RegExp(`^${label}$`) });
  const text = await term.locator("xpath=following-sibling::dd[1]").textContent();
  return (text ?? "").replace(/\s+/g, " ").trim();
}

/** First day of the month `offset` months from the month of `today`, as a date string. */
function monthStart(today: string, offset: number): string {
  const [year, month] = today.split("-").map(Number);
  const index = year * 12 + (month - 1) + offset;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01`;
}

function revenueSummary(monthly: Dashboard["monthly"], months: number): string {
  const parts = monthly.map((m) => `${monthName(m.month)}, ${money(m.revenue_won)}`);
  return `Revenue won, last ${months} months: ${parts.join("; ")}.`;
}

function dealsSummary(monthly: Dashboard["monthly"], months: number): string {
  const parts = monthly.map((m) => `${monthName(m.month)}, ${deals(m.deals_won)}`);
  return `Deals won, last ${months} months: ${parts.join("; ")}.`;
}

async function patch(request: APIRequestContext, path: string, data: unknown) {
  const response = await request.patch(`${WEB_ORIGIN}/api${path}`, { data });
  if (!response.ok()) throw new Error(`PATCH ${path} failed: ${response.status()} ${await response.text()}`);
}

async function remove(request: APIRequestContext, path: string) {
  const response = await request.delete(`${WEB_ORIGIN}/api${path}`);
  if (!response.ok()) throw new Error(`DELETE ${path} failed: ${response.status()} ${await response.text()}`);
}

async function addFollowUp(request: APIRequestContext, dealId: number, description: string, followUpDate: string) {
  return post<Activity>(request, "/activities", {
    type: "call",
    description,
    deal_id: dealId,
    occurred_at: "2026-12-28T15:00:00Z",
    follow_up_date: followUpDate,
  });
}

test("D-2: the hero figures equal the values worked out from the deals", async ({ page, request }) => {
  const allDeals = await get<Deal[]>(request, "/deals");
  const dashboard = await get<Dashboard>(request, "/dashboard?months=6");

  const open = allDeals.filter((deal) => OPEN_STAGES.includes(deal.stage));
  const openValue = sum(open.map((deal) => deal.value));
  const late = open.filter((deal) => deal.close_date !== null && deal.close_date < TODAY).length;
  const expected = Math.round(sum(open.map((deal) => deal.value * deal.probability)) / 100);

  // The current month and the five before it; a deal counts in the month of its close date.
  const from = monthStart(TODAY, -5);
  const until = monthStart(TODAY, 1);
  const won = allDeals.filter((deal) => deal.stage === "won" && deal.close_date !== null && deal.close_date >= from && deal.close_date < until);
  const revenueWon = sum(won.map((deal) => deal.value));
  expect(dashboard.kpis.revenue_won, "The API and the deals list disagree about revenue won").toBe(revenueWon);
  expect(dashboard.kpis.deals_won, "The API and the deals list disagree about deals won").toBe(won.length);

  await page.goto("/");
  await expect(region(page, "Headline figures")).toBeVisible();

  expect(await heroFigure(page, "Open pipeline")).toBe(money(openValue));
  await expect(region(page, "Headline figures")).toContainText(`${deals(open.length).replace("deal", "open deal")}, ${late} late`);
  expect(await heroFigure(page, "Expected revenue")).toBe(money(expected));
  expect(await heroFigure(page, "Revenue won, last 6 months")).toBe(money(revenueWon));
  expect(await heroFigure(page, "Deals won, last 6 months")).toBe(String(won.length));
});

test("D-2, D-4, D-5, D-6: with no deals or activity every figure is zero and each panel says what to do", async ({ page, request }) => {
  for (const deal of await get<Deal[]>(request, "/deals")) await remove(request, `/deals/${deal.id}`);
  for (const contact of await get<Contact[]>(request, "/contacts")) await remove(request, `/contacts/${contact.id}`);

  await page.goto("/");
  await expect(region(page, "Headline figures")).toBeVisible();
  expect(await heroFigure(page, "Open pipeline")).toBe(money(0));
  expect(await heroFigure(page, "Expected revenue")).toBe(money(0));
  expect(await heroFigure(page, "Revenue won, last 6 months")).toBe(money(0));
  expect(await heroFigure(page, "Deals won, last 6 months")).toBe("0");
  await expect(region(page, "Headline figures")).toContainText("0 open deals, 0 late");
  await expect(page.getByRole("img", { name: "Open pipeline by stage: no open deals." })).toBeVisible();

  await expect(summaryOf(region(page, "Revenue won"))).toContainText("December 2026, $0 USD.");
  await expect(summaryOf(region(page, "Deals won"))).toContainText("December 2026, 0 deals.");
  await expect(region(page, "Sales funnel").getByText("No deals yet")).toBeVisible();
  await expect(region(page, "Sales funnel").getByText("No deals have closed yet, so there is no win rate.")).toBeVisible();
  await expect(region(page, "Follow-ups").getByText("No follow-ups due")).toBeVisible();
  await expect(region(page, "Follow-ups").getByText("Log a call or email with a follow-up date to see it here.")).toBeVisible();
  await expect(region(page, "Recent activity").getByText("Nothing logged yet")).toBeVisible();
});

test("D-1: the range starts at 6 months, 3 and 12 change both charts and the won figures, and the choice survives a reload", async ({ page, request }) => {
  await page.goto("/");
  const choice = page.getByRole("group", { name: "Range for won deals" });
  await expect(choice.getByRole("radio", { name: "6 months" })).toBeChecked();

  for (const months of [3, 12]) {
    const api = await get<Dashboard>(request, `/dashboard?months=${months}`);
    await choice.getByRole("radio", { name: `${months} months` }).check();

    await expect(summaryOf(region(page, "Revenue won"))).toHaveText(revenueSummary(api.monthly, months));
    await expect(summaryOf(region(page, "Deals won"))).toHaveText(dealsSummary(api.monthly, months));
    await expect(region(page, "Revenue won").locator("[data-point]")).toHaveCount(months);
    await expect(region(page, "Deals won").locator("[data-bar]")).toHaveCount(months);
    expect(await heroFigure(page, `Revenue won, last ${months} months`)).toBe(money(api.kpis.revenue_won));
    expect(await heroFigure(page, `Deals won, last ${months} months`)).toBe(String(api.kpis.deals_won));
  }

  await page.reload();
  await expect(choice.getByRole("radio", { name: "12 months" })).toBeChecked();
  await expect(region(page, "Revenue won").locator("[data-point]")).toHaveCount(12);
  await expect(region(page, "Headline figures")).toContainText("Revenue won, last 12 months");
});

test("D-3: both charts draw their marks, and their text summaries give every month's value", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  await page.goto("/");

  const revenue = region(page, "Revenue won");
  const won = region(page, "Deals won");
  await expect(revenue.locator("svg.recharts-surface")).toHaveCount(1);
  await expect(won.locator("svg.recharts-surface")).toHaveCount(1);
  await expect(revenue.locator("[data-point]")).toHaveCount(api.monthly.length);
  await expect(won.locator("[data-bar]")).toHaveCount(api.monthly.length);
  // A month with nothing won draws no bar rectangle, so the rectangles are the months that won something.
  await expect(won.locator("[data-bar] path")).toHaveCount(api.monthly.filter((m) => m.deals_won > 0).length);

  await expect(summaryOf(revenue)).toHaveText(revenueSummary(api.monthly, 6));
  await expect(summaryOf(won)).toHaveText(dealsSummary(api.monthly, 6));
  await expect(revenue.getByText("Each month, in USD, last 6 months")).toBeVisible();
  await expect(won.getByText("Each month, last 6 months")).toBeVisible();
});

test("D-3: the charts and their summaries render under reduced motion", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  await expect(region(page, "Revenue won").locator("[data-point]")).toHaveCount(6);
  await expect(region(page, "Deals won").locator("[data-bar]")).toHaveCount(6);
  await expect(summaryOf(region(page, "Revenue won"))).not.toBeEmpty();
  await expect(summaryOf(region(page, "Deals won"))).not.toBeEmpty();
});

test("D-4: the funnel shows five steps with the API's values, the lost note and the win rate", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  await page.goto("/");

  const funnel = region(page, "Sales funnel");
  const steps = funnel.getByRole("list", { name: "Funnel steps" }).locator("li");
  await expect(steps).toHaveCount(5);
  expect(api.funnel.steps.map((s) => s.stage)).toEqual(FUNNEL_STAGES);

  for (const [index, apiStep] of api.funnel.steps.entries()) {
    const row = funnel.locator(`li[data-stage="${apiStep.stage}"]`);
    await expect(row).toContainText(money(apiStep.value));
    await expect(row).toContainText(deals(apiStep.count));
    await expect(row).toContainText(index === 0 ? "All deals" : `${Math.round((apiStep.share ?? 0) * 100)}% of previous`);
  }

  await expect(funnel).toContainText(`${deals(api.lost.count)} lost, ${money(api.lost.value)}`);
  const rate = funnel.getByRole("group", { name: "Win rate" });
  await expect(rate).toContainText(`${Math.round((api.funnel.win_rate ?? 0) * 100)}%`);
  await expect(rate).toContainText(`Win rate across closed deals: ${api.funnel.won_count} won and ${api.funnel.lost_count} lost.`);
});

test("D-7: a deal won through the API raises deals won, revenue won and the Won step of the funnel", async ({ page, request }) => {
  const before = await get<Dashboard>(request, "/dashboard?months=6");
  const deal = (await get<Deal[]>(request, "/deals")).find((d) => d.stage === "proposal");
  if (!deal) throw new Error("The sample data has no deal at Proposal");

  await post(request, `/deals/${deal.id}/move`, { stage: "won", index: 0 });
  const after = await get<Dashboard>(request, "/dashboard?months=6");
  expect(after.kpis.deals_won).toBe(before.kpis.deals_won + 1);
  expect(after.kpis.revenue_won).toBe(before.kpis.revenue_won + deal.value);

  await page.goto("/");
  expect(await heroFigure(page, "Deals won, last 6 months")).toBe(String(before.kpis.deals_won + 1));
  expect(await heroFigure(page, "Revenue won, last 6 months")).toBe(money(before.kpis.revenue_won + deal.value));
  expect(await heroFigure(page, "Open pipeline")).toBe(money(after.kpis.open_value));

  const won = after.funnel.steps.at(-1)!;
  const wonRow = region(page, "Sales funnel").locator('li[data-stage="won"]');
  await expect(wonRow).toContainText(money(won.value));
  await expect(wonRow).toContainText(deals(won.count));
  expect(won.value).toBe(before.funnel.steps.at(-1)!.value + deal.value);

  await page.reload();
  await expect(summaryOf(region(page, "Deals won"))).toHaveText(dealsSummary(after.monthly, 6));
});

test("D-7: marking a follow-up done updates the overdue count at once, with no reload", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  const overdue = api.follow_ups.overdue.length;
  expect(overdue).toBeGreaterThan(0);

  await page.goto("/");
  const panel = region(page, "Follow-ups");
  await expect(panel.getByText(`${overdue} overdue`, { exact: true })).toBeVisible();
  await panel.locator('[data-group="overdue"] li').first().getByRole("button", { name: /^Mark follow-up done for/ }).click();
  await expect(panel.getByText(`${overdue - 1} overdue`, { exact: true })).toBeVisible();
  await expect(panel.locator('[data-group="overdue"] li')).toHaveCount(overdue - 1);
});

test("D-5: a follow-up added through the API shows under Overdue, Today or Upcoming, soonest first", async ({ page, request }) => {
  const deal = (await get<Deal[]>(request, "/deals"))[0];
  await addFollowUp(request, deal.id, "Chase the signed order form", "2026-12-24");
  await addFollowUp(request, deal.id, "Send the revised quote", TODAY);
  await addFollowUp(request, deal.id, "Book the review call", "2027-01-05");
  const api = await get<Dashboard>(request, "/dashboard?months=6");

  await page.goto("/");
  const panel = region(page, "Follow-ups");
  await expect(panel.locator('[data-group="overdue"]')).toContainText("Chase the signed order form");
  await expect(panel.locator('[data-group="overdue"]')).toContainText("5 days overdue");
  await expect(panel.locator('[data-group="today"]')).toContainText("Send the revised quote");
  await expect(panel.locator('[data-group="today"]')).toContainText("Due today");
  await expect(panel.locator('[data-group="upcoming"]')).toContainText("Book the review call");
  await expect(panel.locator('[data-group="upcoming"]')).toContainText("Due Jan 5");

  // Each group lists its follow-ups in the API's order, which is soonest first.
  for (const group of ["overdue", "today", "upcoming"] as const) {
    const rows = panel.locator(`[data-group="${group}"] li`);
    await expect(rows).toHaveCount(api.follow_ups[group].length);
    for (const [index, activity] of api.follow_ups[group].entries()) {
      await expect(rows.nth(index)).toContainText(activity.description);
    }
    const dates = api.follow_ups[group].map((activity) => activity.follow_up_date ?? "");
    expect(dates).toEqual([...dates].sort());
  }
});

test("D-5: Mark follow-up done removes the row, confirms with a message and saves it as done", async ({ page, request }) => {
  const deal = (await get<Deal[]>(request, "/deals"))[0];
  await addFollowUp(request, deal.id, "Call back about the renewal", TODAY);

  await page.goto("/");
  const panel = region(page, "Follow-ups");
  await expect(panel.getByText("Call back about the renewal")).toBeVisible();
  await panel.getByRole("button", { name: "Mark follow-up done for call: Call back about the renewal" }).click();

  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(panel.getByText("Call back about the renewal")).toHaveCount(0);

  const timeline = await get<Activity[]>(request, `/deals/${deal.id}/timeline`);
  expect(timeline.find((activity) => activity.description === "Call back about the renewal")?.follow_up_done).toBe(true);
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  expect(api.follow_ups.today.map((activity) => activity.description)).not.toContain("Call back about the renewal");
});

test("D-5: with every follow-up done the panel says what to do next", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  for (const activity of [...api.follow_ups.overdue, ...api.follow_ups.today, ...api.follow_ups.upcoming]) {
    await patch(request, `/activities/${activity.id}`, { follow_up_done: true });
  }

  await page.goto("/");
  const panel = region(page, "Follow-ups");
  await expect(panel.getByText("No follow-ups due")).toBeVisible();
  await expect(panel.getByText("Log a call or email with a follow-up date to see it here.")).toBeVisible();
  await expect(panel.getByText(/\d+ overdue/)).toHaveCount(0);
});

test("D-6: recent activity lists the ten latest, newest first, as the API has them", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  expect(api.recent_activity).toHaveLength(10);
  const times = api.recent_activity.map((activity) => activity.occurred_at);
  expect(times).toEqual([...times].sort().reverse());

  await page.goto("/");
  const items = region(page, "Recent activity").locator("li");
  await expect(items).toHaveCount(10);
  for (const [index, activity] of api.recent_activity.entries()) {
    await expect(items.nth(index)).toContainText(activity.description);
  }
  const stageChange = api.recent_activity.findIndex((activity) => activity.source === "stage_change");
  if (stageChange >= 0) await expect(items.nth(stageChange)).toContainText("Moved from");
});

test("D-8, D-9: the dashboard has a line chart, a bar chart and the hero's stage bar in the four stage colours", async ({ page, request }) => {
  const api = await get<Dashboard>(request, "/dashboard?months=6");
  await page.goto("/");

  await expect(region(page, "Revenue won").locator("svg.recharts-surface path.recharts-area-curve")).toHaveCount(1);
  await expect(region(page, "Deals won").locator("svg.recharts-surface [data-bar]")).toHaveCount(6);

  const bar = page.getByRole("img", { name: /^Open pipeline by stage:/ });
  await expect(bar).toBeVisible();
  const colours = { new: "rgb(6, 214, 160)", qualified: "rgb(255, 193, 69)", proposal: "rgb(247, 140, 107)", negotiation: "rgb(17, 138, 178)" };
  await expect(bar.locator("[data-stage]")).toHaveCount(4);
  for (const [stage, colour] of Object.entries(colours)) {
    await expect(bar.locator(`[data-stage="${stage}"]`)).toHaveCSS("background-color", colour);
  }

  // Each stage's value and deal count sit below its name.
  const legend = region(page, "Headline figures").getByRole("list", { name: "Open pipeline by stage" }).locator("li");
  await expect(legend).toHaveCount(4);
  for (const [index, stage] of api.open_by_stage.entries()) {
    await expect(legend.nth(index)).toContainText(money(stage.value));
    await expect(legend.nth(index)).toContainText(deals(stage.count));
  }
  expect(api.open_by_stage.map((s) => s.stage)).toEqual(OPEN_STAGES);
});
