import { describe, expect, it } from "vitest";

import cases from "../../../../fixtures/move-cases.json";
import type { Deal } from "@/api/types";
import { STAGES, type Stage } from "@/features/deals/stages";
import {
  applyMove,
  boardOf,
  columnTotals,
  columnsOf,
  mergeDeals,
  moveCard,
  openTotals,
  shareOfOpen,
  type Board,
  type Move,
  type MoveRules,
} from "@/features/pipeline/move";

interface FixtureCase {
  name: string;
  before: Board;
  move: Move;
  after: Board;
  stageChanged: boolean;
}

const fixture = cases.cases as FixtureCase[];

const RULES: MoveRules = {
  defaultProbability: { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 },
  today: "2026-12-29",
};

function deal(partial: Partial<Deal> & Pick<Deal, "id" | "stage">): Deal {
  return {
    name: `Deal ${partial.id}`,
    organization: null,
    main_contact: null,
    value: 1_000,
    probability: 10,
    expected_revenue: 100,
    close_date: "2027-01-31",
    position: 0,
    is_late: false,
    days_late: 0,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

/** Deals placed as a board says: each id in its column, at its index. */
function dealsFrom(board: Board, values: Partial<Deal> = {}): Deal[] {
  return STAGES.flatMap((stage) => board[stage].map((id, position) => deal({ id, stage, position, ...values })));
}

function positionsOf(deals: Deal[]): Record<Stage, number[]> {
  const columns = columnsOf(deals);
  return Object.fromEntries(STAGES.map((stage) => [stage, columns[stage].map((d) => d.position)])) as Record<Stage, number[]>;
}

describe("move cases shared with the backend (fixtures/move-cases.json)", () => {
  for (const item of fixture) {
    it(`P-3: ${item.name}`, () => {
      const result = applyMove(dealsFrom(item.before), item.move, RULES);
      expect(boardOf(result)).toEqual(item.after);
      expect(moveCard(item.before, item.move).stageChanged).toBe(item.stageChanged);
    });

    it(`P-3: ${item.name} leaves no gaps in positions`, () => {
      const result = applyMove(dealsFrom(item.before), item.move, RULES);
      for (const stage of STAGES) {
        const count = item.after[stage].length;
        expect(positionsOf(result)[stage]).toEqual(Array.from({ length: count }, (_, index) => index));
      }
    });
  }
});

describe("the board's columns and figures", () => {
  it("P-1: six columns in pipeline order, and each open column's share adds up to 100", () => {
    expect(STAGES).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
    const deals = [
      deal({ id: 1, stage: "new", value: 67_000 }),
      deal({ id: 2, stage: "qualified", value: 168_000 }),
      deal({ id: 3, stage: "proposal", value: 263_500 }),
      deal({ id: 4, stage: "negotiation", value: 226_000 }),
      deal({ id: 5, stage: "won", value: 562_000 }),
      deal({ id: 6, stage: "lost", value: 173_000 }),
    ];
    const shares = shareOfOpen(columnTotals(deals));
    expect(Object.keys(shares)).toEqual(["new", "qualified", "proposal", "negotiation"]);
    const percents = Object.values(shares).map((share) => share!.percent);
    expect(percents.reduce((sum, p) => sum + p, 0)).toBe(100);
    expect(Object.keys(columnTotals(deals))).toEqual(STAGES);
  });

  it("P-1: each open column's share is its value over the open total, rounded to whole percents", () => {
    const deals = [
      deal({ id: 1, stage: "new", value: 1 }),
      deal({ id: 2, stage: "qualified", value: 1 }),
      deal({ id: 3, stage: "proposal", value: 1 }),
      deal({ id: 4, stage: "negotiation", value: 1 }),
      deal({ id: 5, stage: "won", value: 900 }),
    ];
    const shares = shareOfOpen(columnTotals(deals));
    for (const share of Object.values(shares)) {
      expect(share!.percent).toBe(25);
      expect(share!.share).toBe(0.25);
    }
    const uneven = [deal({ id: 1, stage: "new", value: 1 }), deal({ id: 2, stage: "qualified", value: 2 }), deal({ id: 3, stage: "proposal", value: 1 })];
    expect(Object.values(shareOfOpen(columnTotals(uneven))).map((s) => s!.percent)).toEqual([25, 50, 25, 0]);
  });

  it("P-1: with nothing open every open column's share is 0", () => {
    const shares = shareOfOpen(columnTotals([deal({ id: 1, stage: "won", value: 500 })]));
    expect(Object.values(shares).map((s) => s!.percent)).toEqual([0, 0, 0, 0]);
  });

  it("P-2: open figures leave out Won and Lost and count the late open deals", () => {
    const deals = [
      deal({ id: 1, stage: "new", value: 1_000, probability: 10 }),
      deal({ id: 2, stage: "qualified", value: 2_000, probability: 25, is_late: true, days_late: 3, close_date: "2026-12-26" }),
      deal({ id: 3, stage: "won", value: 50_000, probability: 100 }),
      deal({ id: 4, stage: "lost", value: 70_000, probability: 0 }),
    ];
    expect(openTotals(deals)).toEqual({ count: 2, value: 3_000, expected: 600, late: 1 });
  });

  it("P-2: the expected revenue of the open pipeline is rounded once, half up", () => {
    // Each of these is worth $0.50, so rounding one at a time would give $2. Rounded once the pair is $1.
    const pair = [deal({ id: 1, stage: "new", value: 5, probability: 10 }), deal({ id: 2, stage: "new", value: 5, probability: 10 })];
    expect(openTotals(pair).expected).toBe(1);
    // $2.50 rounds up.
    expect(openTotals([deal({ id: 3, stage: "new", value: 10, probability: 25 })]).expected).toBe(3);
  });
});

describe("the optimistic copy of a drop", () => {
  it("P-4: a drop out of the open pipeline into Won moves the card out of the open figures at once", () => {
    const deals = [
      deal({ id: 1, stage: "proposal", value: 40_000, probability: 50 }),
      deal({ id: 2, stage: "proposal", value: 10_000, probability: 50, position: 1 }),
      deal({ id: 3, stage: "won", value: 5_000, probability: 100 }),
    ];
    const before = openTotals(deals);
    const after = openTotals(applyMove(deals, { id: 1, stage: "won", index: 0 }, RULES));
    expect(before).toEqual({ count: 2, value: 50_000, expected: 25_000, late: 0 });
    expect(after).toEqual({ count: 1, value: 10_000, expected: 5_000, late: 0 });
    const totals = columnTotals(applyMove(deals, { id: 1, stage: "won", index: 0 }, RULES));
    expect(totals.won.count).toBe(2);
    expect(totals.won.value).toBe(45_000);
  });

  it("P-4: a card that changes column takes that column's probability and its expected revenue at once", () => {
    const deals = [deal({ id: 1, stage: "new", value: 20_000, probability: 10 })];
    const [moved] = applyMove(deals, { id: 1, stage: "negotiation", index: 0 }, RULES);
    expect(moved).toMatchObject({ stage: "negotiation", probability: 75, expected_revenue: 15_000 });
  });

  it("P-4: a drop where the card already is returns the same list, so nothing re-renders", () => {
    const deals = [deal({ id: 1, stage: "new" }), deal({ id: 2, stage: "new", position: 1 })];
    expect(applyMove(deals, { id: 2, stage: "new", index: 1 }, RULES)).toBe(deals);
  });

  it("P-4: a server reply replaces its copies and keeps pipeline order", () => {
    const deals = [deal({ id: 1, stage: "new", position: 0 }), deal({ id: 2, stage: "new", position: 1 }), deal({ id: 3, stage: "won", position: 0 })];
    const reply = [deal({ id: 1, stage: "won", position: 1, probability: 100 }), deal({ id: 2, stage: "new", position: 0 })];
    const merged = mergeDeals(deals, reply);
    expect(merged.map((d) => [d.id, d.stage, d.position])).toEqual([
      [2, "new", 0],
      [3, "won", 0],
      [1, "won", 1],
    ]);
    expect(mergeDeals(deals, [])).toBe(deals);
  });
});

describe("what a stage change does to the card (R-3, as the server does it)", () => {
  it("P-3: a card moved to Won gets today as its close date and Won's probability", () => {
    const deals = [deal({ id: 1, stage: "negotiation", probability: 75, close_date: "2027-01-13" })];
    const [moved] = applyMove(deals, { id: 1, stage: "won", index: 0 }, RULES);
    expect(moved).toMatchObject({ stage: "won", probability: 100, close_date: "2026-12-29", is_late: false });
  });

  it("P-3: a card moved to Lost gets today as its close date and probability 0", () => {
    const deals = [deal({ id: 1, stage: "proposal", probability: 50, close_date: "2026-12-01" })];
    const [moved] = applyMove(deals, { id: 1, stage: "lost", index: 0 }, RULES);
    expect(moved).toMatchObject({ stage: "lost", probability: 0, close_date: "2026-12-29" });
  });

  it("P-3: a card moved to an open stage keeps its close date and takes that stage's probability", () => {
    const deals = [deal({ id: 1, stage: "won", probability: 100, close_date: "2026-11-01" })];
    const [moved] = applyMove(deals, { id: 1, stage: "qualified", index: 0 }, RULES);
    expect(moved).toMatchObject({ stage: "qualified", probability: 25, close_date: "2026-11-01", is_late: true, days_late: 58 });
  });

  it("P-3: moving inside a column keeps the probability the card already has", () => {
    const deals = [deal({ id: 1, stage: "new", probability: 40 }), deal({ id: 2, stage: "new", position: 1, probability: 10 })];
    const result = applyMove(deals, { id: 2, stage: "new", index: 0 }, RULES);
    expect(result.map((d) => d.id)).toEqual([2, 1]);
    expect(result.map((d) => d.probability)).toEqual([10, 40]);
  });
});
