import type { APIRequestContext, Locator, Page } from "@playwright/test";

type Scope = Page | Locator;

import { get, restartApi } from "../support/api";
import { expect, test } from "../support/fixtures";

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
type Stage = (typeof STAGES)[number];
const OPEN: Stage[] = ["new", "qualified", "proposal", "negotiation"];
const LABEL: Record<Stage, string> = { new: "New", qualified: "Qualified", proposal: "Proposal", negotiation: "Negotiation", won: "Won", lost: "Lost" };
const DEFAULT_PROBABILITY: Record<Stage, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 };

interface Row {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  probability: number;
  position: number;
  close_date: string | null;
  is_late: boolean;
  days_late: number;
  organization: { id: number; name: string } | null;
  main_contact: { id: number; name: string } | null;
}

// ---------- Figures worked out from the API's deals ----------

const dealsFrom = (request: APIRequestContext) => get<Row[]>(request, "/deals");
const inStage = (rows: Row[], stage: Stage) => rows.filter((r) => r.stage === stage).sort((a, b) => a.position - b.position);
const total = (rows: Row[]) => rows.reduce((sum, r) => sum + r.value, 0);
const expectedRevenue = (rows: Row[]) => Math.floor((rows.reduce((sum, r) => sum + r.value * r.probability, 0) + 50) / 100);
const usd = (amount: number) => `$${amount.toLocaleString("en-US")} USD`;
const dealWord = (count: number) => (count === 1 ? "deal" : "deals");
const openRows = (rows: Row[]) => rows.filter((r) => OPEN.includes(r.stage));

/** The board the way a drop leaves it: the card out of its column and into the target at `index`, with the stage's probability. */
function afterMove(rows: Row[], id: number, stage: Stage, index: number): Row[] {
  const moved = rows.find((r) => r.id === id)!;
  const others = rows.filter((r) => r.id !== id);
  const target = inStage(others, stage).map((r) => r.id);
  target.splice(index, 0, id);
  const changed = moved.stage !== stage ? { stage, probability: DEFAULT_PROBABILITY[stage] } : {};
  return [...others.map((r) => ({ ...r, position: r.stage === stage ? target.indexOf(r.id) : r.position })), { ...moved, ...changed, position: target.indexOf(id), stage }];
}

// ---------- The page ----------

const column = (page: Page, stage: Stage) => page.getByRole("region", { name: LABEL[stage], exact: true });
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A card is named "Name, $41,000 USD, Proposal". */
const card = (scope: Scope, name: string) => scope.getByRole("article", { name: new RegExp(`^${escape(name)}, \\$`) });
const announcement = (page: Page) => page.locator('[id^="rfd-announcement"]');
const figure = (page: Page, label: string) => page.getByRole("term").filter({ hasText: new RegExp(`^${label}$`) }).locator("xpath=following-sibling::*[1]");

async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(column(page, "new")).toBeVisible();
  await expect(column(page, "lost").getByRole("article").first()).toBeVisible();
}

async function namesIn(page: Page, stage: Stage) {
  return (await column(page, stage).getByRole("link").allTextContents()).map((text) => text.trim());
}

const namesOf = (rows: Row[], stage: Stage) => inStage(rows, stage).map((r) => r.name);

/** The head of a column and the board's headline figures, against what the deals say. */
async function expectFigures(page: Page, rows: Row[]) {
  for (const stage of STAGES) {
    const mine = inStage(rows, stage);
    const head = column(page, stage);
    await expect(head.locator('[data-part="count"]')).toHaveText(`${mine.length} ${dealWord(mine.length)}`);
    await expect(head.locator('[data-part="value"]')).toHaveText(usd(total(mine)));
    await expect(head.locator('[data-part="expected"]')).toHaveText(`Expected ${usd(expectedRevenue(mine))}`);
  }
  const open = openRows(rows);
  await expect(figure(page, "Open pipeline")).toHaveText(usd(total(open)));
  await expect(figure(page, "Expected revenue")).toHaveText(usd(expectedRevenue(open)));
  await expect(figure(page, "Open deals")).toHaveText(String(open.length));
  await expect(figure(page, "Late")).toHaveText(String(open.filter((r) => r.is_late).length));
}

/** Holds every move request until `release` is called, so a test can look at the board while the server hasn't answered. */
async function holdMoves(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const seen: string[] = [];
  await page.route("**/api/deals/*/move", async (route) => {
    seen.push(route.request().postData() ?? "");
    await gate;
    await route.continue();
  });
  return { release, seen };
}

// ---------- Keyboard moves (the drag library's lift, arrow and drop keys) ----------

async function lift(page: Page, name: string) {
  await card(page, name).focus();
  await page.keyboard.press("Space");
  await expect(announcement(page)).toContainText(`Lifted ${name}`);
}

async function arrow(page: Page, key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight") {
  const before = await announcement(page).textContent();
  await page.keyboard.press(key);
  await expect.poll(() => announcement(page).textContent()).not.toBe(before);
}

async function drop(page: Page, name: string) {
  await page.keyboard.press("Space");
  await expect(announcement(page)).toContainText(`Moved ${name}`);
  await settle(page);
}

/**
 * The drag library hands focus back to the card it dropped a frame or two later. Wait until it has, so
 * the next card's focus isn't taken back.
 */
async function settle(page: Page) {
  await expect(page.locator("[data-dropping], [data-rfd-placeholder-context-id]")).toHaveCount(0);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}

/** The spot a drop leaves a card in, read from the announcement, as a stage and a zero-based index. */
async function announcedPlace(page: Page): Promise<{ stage: Stage; index: number }> {
  const text = (await announcement(page).textContent()) ?? "";
  const match = text.match(/to (\w+), position (\d+) of/);
  if (!match) throw new Error(`No place in the announcement: ${text}`);
  const stage = STAGES.find((s) => LABEL[s] === match[1])!;
  return { stage, index: Number(match[2]) - 1 };
}

// ---------------------------------------------------------------------------------------

test("P-1: the six columns show their deal count, value and expected revenue, as the API's deals add up", async ({ page, request }) => {
  await openBoard(page);
  const headings = await page.getByRole("heading", { level: 2 }).allTextContents();
  expect(headings).toEqual(STAGES.map((s) => LABEL[s]));
  await expectFigures(page, await dealsFrom(request));
});

test("P-1: each open column has a bar of its share of the open pipeline, and Won and Lost have none", async ({ page, request }) => {
  await openBoard(page);
  const rows = await dealsFrom(request);
  const openTotal = total(openRows(rows));
  const percents: number[] = [];
  for (const stage of OPEN) {
    const bar = column(page, stage).getByRole("img", { name: /of open pipeline value$/ });
    const label = (await bar.getAttribute("aria-label"))!;
    const percent = Number(label.match(/^(\d+)%/)![1]);
    const exact = (total(inStage(rows, stage)) / openTotal) * 100;
    expect(Math.abs(percent - exact), `${LABEL[stage]} is ${exact.toFixed(1)}% of the open pipeline`).toBeLessThan(1);
    const width = await bar.locator("i").evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width);
    expect(width * 100).toBeCloseTo(exact, 0);
    percents.push(percent);
  }
  expect(percents.reduce((sum, p) => sum + p, 0)).toBe(100);
  for (const stage of ["won", "lost"] as const) {
    await expect(column(page, stage).getByRole("img", { name: /of open pipeline value$/ })).toHaveCount(0);
  }
});

test("P-2: the headline figures are the open deals' value, expected revenue and count, and how many are late", async ({ page, request }) => {
  await openBoard(page);
  const rows = await dealsFrom(request);
  const open = openRows(rows);
  await expect(figure(page, "Open pipeline")).toHaveText(usd(total(open)));
  await expect(figure(page, "Expected revenue")).toHaveText(usd(expectedRevenue(open)));
  await expect(figure(page, "Open deals")).toHaveText(String(open.length));
  const late = open.filter((r) => r.is_late).length;
  expect(late).toBeGreaterThan(0);
  await expect(figure(page, "Late")).toHaveText(String(late));
  await expect(figure(page, "Late")).toHaveCSS("color", "rgb(184, 29, 69)");
  await expect(page.getByRole("heading", { name: "Pipeline", level: 1 })).toBeVisible();
});

test("P-3, P-4: a card moved to another column by keyboard changes stage and probability, the totals change before the server answers, and the deals list agrees after a reload", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "new")[0];
  const held = await holdMoves(page);

  await lift(page, mover.name);
  await arrow(page, "ArrowRight");
  await drop(page, mover.name);
  const place = await announcedPlace(page);
  expect(place.stage).toBe("qualified");

  // The server hasn't answered, and the board already shows the move.
  const predicted = afterMove(before, mover.id, "qualified", place.index);
  await expectFigures(page, predicted);
  await expect(card(column(page, "qualified"), mover.name)).toBeVisible();
  await expect(card(column(page, "qualified"), mover.name)).toContainText("25%");
  expect(held.seen).toHaveLength(1);
  expect(JSON.parse(held.seen[0])).toEqual({ stage: "qualified", index: place.index });
  expect((await dealsFrom(request)).find((r) => r.id === mover.id)).toMatchObject({ stage: "new", probability: 10 });

  held.release();
  await expect.poll(async () => (await dealsFrom(request)).find((r) => r.id === mover.id)?.stage).toBe("qualified");
  const saved = await dealsFrom(request);
  expect(saved.find((r) => r.id === mover.id)).toMatchObject({ stage: "qualified", probability: 25, position: place.index });
  expect(namesOf(saved, "qualified")).toEqual(namesOf(predicted, "qualified"));

  await page.reload();
  await expect(column(page, "new")).toBeVisible();
  await expectFigures(page, saved);
  expect(await namesIn(page, "qualified")).toEqual(namesOf(saved, "qualified"));

  await page.goto("/deals");
  const row = page.getByRole("row", { name: new RegExp(mover.name) });
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");
});

test("P-3: a card moved up by keyboard stays there after a reload", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const names = namesOf(before, "proposal");
  expect(names.length).toBeGreaterThanOrEqual(3);
  const mover = names[2];

  await lift(page, mover);
  await arrow(page, "ArrowUp");
  await arrow(page, "ArrowUp");
  await drop(page, mover);

  const expected = [mover, names[0], names[1], ...names.slice(3)];
  await expect.poll(async () => namesOf(await dealsFrom(request), "proposal")).toEqual(expected);
  expect(await namesIn(page, "proposal")).toEqual(expected);

  await page.reload();
  await expect(column(page, "proposal")).toBeVisible();
  expect(await namesIn(page, "proposal")).toEqual(expected);
  // Nothing else moved, and the probability stayed what it was.
  const after = await dealsFrom(request);
  expect(after.find((r) => r.name === mover)!.probability).toBe(before.find((r) => r.name === mover)!.probability);
  for (const stage of STAGES.filter((s) => s !== "proposal")) expect(namesOf(after, stage)).toEqual(namesOf(before, stage));
});

test("P-3: a card dropped into Won by keyboard is won, with today as its close date, and leaves the open figures", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "negotiation")[0];

  await lift(page, mover.name);
  await arrow(page, "ArrowRight");
  await drop(page, mover.name);
  const place = await announcedPlace(page);
  expect(place.stage).toBe("won");

  await expect(figure(page, "Open deals")).toHaveText(String(openRows(before).length - 1));
  await expect.poll(async () => (await dealsFrom(request)).find((r) => r.id === mover.id)?.stage).toBe("won");
  const saved = (await dealsFrom(request)).find((r) => r.id === mover.id)!;
  expect(saved).toMatchObject({ probability: 100, close_date: "2026-12-29" });
  await expectFigures(page, await dealsFrom(request));
  await expect(card(page, mover.name)).toContainText("Dec 29");
});

test("P-3: a card dragged with the mouse lands in the other column, and stays", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "new")[1];
  const from = (await card(page, mover.name).boundingBox())!;
  const into = (await column(page, "qualified").getByRole("article").nth(1).boundingBox())!;

  await page.mouse.move(from.x + from.width / 2, from.y + 24);
  await page.mouse.down();
  const startX = from.x + from.width / 2;
  const startY = from.y + 24;
  const endX = into.x + into.width / 2;
  const endY = into.y + 24;
  for (let step = 1; step <= 14; step++) {
    await page.mouse.move(startX + ((endX - startX) * step) / 14, startY + ((endY - startY) * step) / 14);
    await page.waitForTimeout(25);
  }
  await expect(column(page, "qualified").locator("[data-drop-slot]")).toBeVisible();
  await page.mouse.up();

  await expect.poll(async () => (await dealsFrom(request)).find((r) => r.id === mover.id)?.stage).toBe("qualified");
  const saved = await dealsFrom(request);
  expect(saved.find((r) => r.id === mover.id)).toMatchObject({ stage: "qualified", probability: 25 });
  await expectFigures(page, saved);
  expect(await namesIn(page, "qualified")).toEqual(namesOf(saved, "qualified"));
  expect(await namesIn(page, "new")).toEqual(namesOf(saved, "new"));

  await page.reload();
  await expect(column(page, "new")).toBeVisible();
  expect(await namesIn(page, "qualified")).toEqual(namesOf(saved, "qualified"));
});

test("P-3: a moved card is still in place after the API restarts", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "qualified")[0];

  await lift(page, mover.name);
  await arrow(page, "ArrowRight");
  await drop(page, mover.name);
  await expect.poll(async () => (await dealsFrom(request)).find((r) => r.id === mover.id)?.stage).toBe("proposal");
  const saved = await dealsFrom(request);

  await restartApi();
  // The dev server's proxy can still hold a connection to the old API and answer 502 once; the browser would log that, so warm it up from here first.
  await expect.poll(() => get(request, "/meta").then(() => true, () => false)).toBe(true);
  await page.reload();
  await expect(column(page, "new")).toBeVisible();
  expect(await namesIn(page, "proposal")).toEqual(namesOf(saved, "proposal"));
  expect(namesOf(await dealsFrom(request), "proposal")).toEqual(namesOf(saved, "proposal"));
});

test("P-4: if the save fails the card goes back where it was, the figures too, and a message says so", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "proposal")[1];
  // The reply is made in the page: a 500 from the network would also put a "Failed to load resource" line in the console, which the guard counts.
  await page.evaluate(() => {
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (/\/api\/deals\/\d+\/move$/.test(url)) {
        return Promise.resolve(new Response(JSON.stringify({ detail: "The save failed." }), { status: 500, headers: { "Content-Type": "application/json" } }));
      }
      return realFetch(input, init);
    };
  });

  await lift(page, mover.name);
  await arrow(page, "ArrowRight");
  await drop(page, mover.name);

  await expect(page.getByText(`Couldn’t move ${mover.name}. It has gone back to Proposal. Try again.`)).toBeVisible();
  await expect.poll(() => namesIn(page, "proposal")).toEqual(namesOf(before, "proposal"));
  // A keyboard user keeps their place: the card that went back has focus.
  await expect(card(column(page, "proposal"), mover.name)).toBeFocused();
  expect(await namesIn(page, "negotiation")).toEqual(namesOf(before, "negotiation"));
  await expectFigures(page, before);
  expect(await dealsFrom(request)).toEqual(before);
});

test("P-4: two quick drops are sent one at a time and end in the right order", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const [first, second] = inStage(before, "new");
  const held = await holdMoves(page);

  // The first card goes down into Qualified; the answer is held back.
  await lift(page, first.name);
  await arrow(page, "ArrowRight");
  await drop(page, first.name);
  const firstPlace = await announcedPlace(page);
  await expect.poll(() => held.seen.length).toBe(1);
  await expect(card(page, first.name)).toBeFocused();

  // The second card goes into the same column before the server has answered the first.
  await lift(page, second.name);
  await arrow(page, "ArrowRight");
  await drop(page, second.name);
  const secondPlace = await announcedPlace(page);

  const predicted = afterMove(afterMove(before, first.id, "qualified", firstPlace.index), second.id, "qualified", secondPlace.index);
  await expect.poll(() => namesIn(page, "qualified")).toEqual(namesOf(predicted, "qualified"));
  await expectFigures(page, predicted);
  expect(held.seen, "the second move waits for the first").toHaveLength(1);

  held.release();
  await expect.poll(async () => namesOf(await dealsFrom(request), "qualified")).toEqual(namesOf(predicted, "qualified"));
  const saved = await dealsFrom(request);
  expect(held.seen).toHaveLength(2);
  expect(JSON.parse(held.seen[0])).toEqual({ stage: "qualified", index: firstPlace.index });
  expect(JSON.parse(held.seen[1])).toEqual({ stage: "qualified", index: secondPlace.index });
  // A late reply to the first move must not have put the board back to how it looked then.
  await expect.poll(() => namesIn(page, "qualified")).toEqual(namesOf(saved, "qualified"));
  expect(await namesIn(page, "new")).toEqual(namesOf(saved, "new"));
  await expectFigures(page, saved);

  await page.reload();
  await expect(column(page, "new")).toBeVisible();
  expect(await namesIn(page, "qualified")).toEqual(namesOf(saved, "qualified"));
});

test("P-5: Add deal in a column opens with that stage chosen, and the new card is at the top", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  await column(page, "proposal").getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await dialog.getByLabel(/Name/).fill("Harbour dredging study");
  await dialog.getByLabel(/Value/).fill("33000");
  await dialog.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal added")).toBeVisible();

  const expected = ["Harbour dredging study", ...namesOf(before, "proposal")];
  await expect.poll(() => namesIn(page, "proposal")).toEqual(expected);
  await expect(column(page, "proposal").getByRole("article").first()).toContainText("Harbour dredging study");
  const saved = await dealsFrom(request);
  expect(saved.find((r) => r.name === "Harbour dredging study")).toMatchObject({ stage: "proposal", position: 0, probability: 50, value: 33_000 });
  await expectFigures(page, saved);
});

test("P-5: every column has an Add deal button that opens with its own stage", async ({ page }) => {
  await openBoard(page);
  for (const stage of STAGES) {
    await column(page, stage).getByRole("button", { name: "Add deal" }).click();
    const dialog = page.getByRole("dialog", { name: "Add deal" });
    await expect(dialog.getByLabel("Stage")).toHaveValue(stage);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("P-6, DL-4: a late card is tinted and says how late it is, and the others are white", async ({ page, request }) => {
  await openBoard(page);
  const rows = await dealsFrom(request);
  const late = rows.filter((r) => r.is_late);
  expect(late.length).toBeGreaterThan(0);
  for (const deal of late) {
    const tile = card(page, deal.name);
    await expect(tile).toHaveCSS("background-color", "rgb(252, 221, 229)");
    await expect(tile).toContainText(`Late by ${deal.days_late} ${deal.days_late === 1 ? "day" : "days"}`);
    await expect(tile.getByText(/^Late by/)).toHaveCSS("color", "rgb(184, 29, 69)");
    // Secondary text is a shade darker on the tint.
    await expect(tile.locator("div.truncate").first()).toHaveCSS("color", "rgb(68, 96, 107)");
  }
  const onTime = rows.find((r) => !r.is_late && r.stage !== "won" && r.stage !== "lost")!;
  await expect(card(page, onTime.name)).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(card(page, onTime.name).getByText(/Late by/)).toHaveCount(0);
});

test("P-6: a card shows the value, the name linking to the deal, the organization, the main contact, the probability and the close date", async ({ page, request }) => {
  await openBoard(page);
  const detail = await dealsFrom(request);
  const full = detail.find((d) => d.organization && d.main_contact && d.close_date)!;
  const tile = card(page, full.name);
  await expect(tile.locator(":scope > :first-child")).toContainText("USD");
  await expect(tile.getByRole("link", { name: full.name, exact: true })).toHaveAttribute("href", `/deals/${full.id}`);
  await expect(tile).toContainText(full.organization!.name);
  await expect(tile).toContainText(full.main_contact!.name);
  await expect(tile).toContainText(`${full.probability}%`);
  await expect(tile.getByRole("img", { name: `${full.probability}% probability of close` })).toBeVisible();

  const none = detail.find((d) => !d.organization) ?? detail.find((d) => !d.main_contact);
  if (none) {
    const label = !none.organization ? "No organization" : "No main contact";
    await expect(card(page, none.name).getByText(label)).toBeVisible();
  }
  await tile.getByRole("link", { name: full.name, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/deals/${full.id}$`));
});

test("P-7: the move is announced to screen readers", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "qualified")[0];
  const live = announcement(page);
  await expect(live).toHaveAttribute("aria-live", "assertive");

  await card(page, mover.name).focus();
  await page.keyboard.press("Space");
  await expect(live).toContainText(`Lifted ${mover.name}, in Qualified, position 1 of ${inStage(before, "qualified").length}`);
  await page.keyboard.press("ArrowRight");
  await expect(live).toContainText(`${mover.name} is over Proposal, position`);
  await page.keyboard.press("Space");
  await expect(live).toContainText(`Moved ${mover.name} to Proposal, position`);
  await expect.poll(async () => (await dealsFrom(request)).find((r) => r.id === mover.id)?.stage).toBe("proposal");
});

test("P-7: Escape cancels a lifted card, and the cancel is announced", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "new")[0];
  await lift(page, mover.name);
  await arrow(page, "ArrowRight");
  await page.keyboard.press("Escape");
  await expect(announcement(page)).toContainText(`Move cancelled. ${mover.name} is back in New, position 1 of ${inStage(before, "new").length}`);
  await expect(card(column(page, "new"), mover.name)).toBeVisible();
  await expect(column(page, "new").locator("[data-drop-slot]")).toHaveCount(0);
  expect(await dealsFrom(request)).toEqual(before);
});

test("P-7: every card can be reached with the Tab key and says how to move it", async ({ page }) => {
  await openBoard(page);
  const first = column(page, "new").getByRole("article").first();
  await first.focus();
  await expect(first).toBeFocused();
  const described = await first.getAttribute("aria-describedby");
  expect(described).toBeTruthy();
  await expect(page.locator(`[id="${described}"]`)).toContainText("Space");
  await page.keyboard.press("Tab");
  await expect(first.getByRole("link")).toBeFocused();
});

test("P-9: while a card is lifted a dashed slot shows where it will land, and it goes when the card is dropped", async ({ page, request }) => {
  await openBoard(page);
  const before = await dealsFrom(request);
  const mover = inStage(before, "qualified")[0];
  const slot = page.locator("[data-drop-slot]");
  await expect(slot).toHaveCount(0);

  await lift(page, mover.name);
  await expect(column(page, "qualified").locator("[data-drop-slot]")).toBeVisible();
  await arrow(page, "ArrowRight");
  const there = column(page, "proposal").locator("[data-drop-slot]");
  await expect(there).toBeVisible();
  await expect(slot).toHaveCount(1);
  await expect(there).toHaveCSS("border-top-style", "dashed");
  await expect(there).toHaveCSS("border-top-color", "rgb(4, 108, 85)");
  await expect(there).toHaveCSS("background-color", "rgb(211, 247, 236)");
  const box = (await there.boundingBox())!;
  const area = (await column(page, "proposal").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(area.x);
  expect(box.x + box.width).toBeLessThanOrEqual(area.x + area.width);

  await drop(page, mover.name);
  await expect(slot).toHaveCount(0);
});

test("P-8: each column scrolls on its own, and the headline figures and column titles stay where they are", async ({ page, request }) => {
  await openBoard(page);
  const rows = await dealsFrom(request);
  const busiest = STAGES.reduce((a, b) => (inStage(rows, b).length > inStage(rows, a).length ? b : a));
  const list = column(page, busiest).locator('[data-part="cards"]');
  const others = STAGES.filter((s) => s !== busiest);
  expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight), `${LABEL[busiest]} has more cards than fit`).toBeGreaterThan(0);

  const title = column(page, busiest).getByRole("heading", { level: 2 });
  const titleBefore = await title.boundingBox();
  const figuresBefore = await page.getByRole("term").first().boundingBox();
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

  expect(await title.boundingBox()).toEqual(titleBefore);
  expect(await page.getByRole("term").first().boundingBox()).toEqual(figuresBefore);
  for (const stage of others) {
    expect(await column(page, stage).locator('[data-part="cards"]').evaluate((el) => el.scrollTop)).toBe(0);
  }
  await expectFigures(page, rows);
});
