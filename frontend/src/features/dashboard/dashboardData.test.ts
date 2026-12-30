import { describe, expect, it } from "vitest";

import type { Activity, DashboardData } from "@/api/types";
import type { Stage } from "@/features/deals/stages";
import {
  FUNNEL_MIN_WIDTH,
  bandPoints,
  dealsSummary,
  dueLabel,
  followUpGroups,
  funnelBands,
  heroFigures,
  monthlySeries,
  niceAxis,
  parseRange,
  rangeMonths,
  revenueSummary,
  stageBar,
  stageBarLabel,
  winRate,
} from "@/features/dashboard/dashboardData";

type Funnel = DashboardData["funnel"];
type Kpis = DashboardData["kpis"];

const kpis: Kpis = {
  open_value: 755000,
  open_count: 15,
  late_count: 3,
  expected_revenue: 379850,
  revenue_won: 342500,
  deals_won: 8,
};

function step(stage: Stage, value: number, count: number, share: number | null): Funnel["steps"][number] {
  return { stage, value, count, share };
}

function followUp(overrides: Partial<Activity>): Activity {
  return { id: 1, description: "Follow up", follow_up_date: "2026-12-29", follow_up_state: "today", follow_up_days: 0, ...overrides } as Activity;
}

describe("monthly series", () => {
  it("D-3: a six-month range ends at the current month and fills empty months with zero", () => {
    const series = monthlySeries(
      [
        { month: "2026-08", deals_won: 2, revenue_won: 76000 },
        { month: "2026-12", deals_won: 1, revenue_won: 58000 },
      ],
      "2026-12-29",
      6,
    );
    expect(series.map((p) => p.month)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(series.map((p) => p.revenue)).toEqual([0, 76000, 0, 0, 0, 58000]);
    expect(series.map((p) => p.deals)).toEqual([0, 2, 0, 0, 0, 1]);
    expect(series.map((p) => p.label)).toEqual(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
    expect(series[1].long).toBe("August 2026");
    expect(series.filter((p) => p.latest).map((p) => p.month)).toEqual(["2026-12"]);
  });

  it("D-3: the range rolls over the year, and twelve months from January reach back to February", () => {
    expect(rangeMonths("2027-02-03", 3)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(rangeMonths("2026-01-15", 12)[0]).toBe("2025-02");
    expect(rangeMonths("2026-01-15", 12).at(-1)).toBe("2026-01");
  });

  it("D-3: the text summaries name every month, zeros included, with the currency", () => {
    const series = monthlySeries([{ month: "2026-11", deals_won: 2, revenue_won: 64500 }], "2026-12-29", 3);
    expect(revenueSummary(series)).toBe(
      "Revenue won, last 3 months: October 2026, $0 USD; November 2026, $64,500 USD; December 2026, $0 USD.",
    );
    expect(dealsSummary(series)).toBe("Deals won, last 3 months: October 2026, 0 deals; November 2026, 2 deals; December 2026, 0 deals.");
  });

  it("D-3: the value axis starts at zero, rounds to readable steps and leaves room above the tallest point", () => {
    const money = niceAxis(88000, { headroom: 1.15, minTop: 10_000 });
    expect(money.top).toBe(150_000);
    expect(money.ticks).toEqual([0, 50_000, 100_000, 150_000]);

    const deals = niceAxis(2, { headroom: 1.15, minTop: 4, integer: true });
    expect(deals.ticks).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("funnel bands", () => {
  it("D-4: each band is as wide as its value against the first step, and never narrower than the minimum", () => {
    const bands = funnelBands([
      step("new", 1000, 10, null),
      step("qualified", 500, 5, 0.5),
      step("proposal", 10, 1, 0.02),
      step("negotiation", 0, 0, 0),
      step("won", 0, 0, null),
    ]);
    expect(bands.map((b) => b.top)).toEqual([100, 50, FUNNEL_MIN_WIDTH, FUNNEL_MIN_WIDTH, FUNNEL_MIN_WIDTH]);
    expect(bands[0].bottom).toBe(50);
    expect(bands[4].bottom).toBeCloseTo(FUNNEL_MIN_WIDTH * 0.82);
  });

  it("D-4: the steps keep pipeline order, Won is the last band and uses the Midnight stage colour", () => {
    const bands = funnelBands([
      step("new", 100, 1, null),
      step("qualified", 90, 1, 0.9),
      step("proposal", 80, 1, 0.89),
      step("negotiation", 70, 1, 0.88),
      step("won", 60, 1, 0.86),
    ]);
    expect(bands.map((b) => b.label)).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won"]);
    expect(bands.at(-1)?.fill).toBe("var(--stage-won)");
  });

  it("D-4: the share beneath each band reads All deals, a percentage of the step before, or a note when nothing reached it", () => {
    const bands = funnelBands([
      step("new", 1_444_500, 30, null),
      step("qualified", 1_325_000, 25, 0.9172724),
      step("proposal", 0, 0, 0),
      step("negotiation", 0, 0, null),
      step("won", 0, 0, null),
    ]);
    expect(bands.map((b) => b.shareText)).toEqual([
      "All deals",
      "92% of previous",
      "0% of previous",
      "Nothing reached the step before",
      "Nothing reached the step before",
    ]);
  });

  it("D-4: with no deals the five bands still show, all at the minimum width", () => {
    const bands = funnelBands([]);
    expect(bands).toHaveLength(5);
    expect(bands.every((b) => b.top === FUNNEL_MIN_WIDTH && b.count === 0)).toBe(true);
  });

  it("D-4: a band's corners are a trapezium in a 100 by 44 box", () => {
    expect(bandPoints({ top: 50, bottom: 20 })).toBe("25,0 75,0 60,44 40,44");
  });
});

describe("win rate", () => {
  it("D-4: with no closed deals the win rate is null and the panel says so", () => {
    expect(winRate({ win_rate: null, won_count: 0, lost_count: 0 })).toEqual({
      percent: null,
      text: "No deals have closed yet, so there is no win rate.",
    });
  });

  it("D-4: the win rate is won as a share of all closed deals, rounded to a whole percent", () => {
    expect(winRate({ win_rate: 11 / 15, won_count: 11, lost_count: 4 })).toEqual({
      percent: 73,
      text: "across closed deals: 11 won and 4 lost.",
    });
  });

  it("D-4: a win rate of zero is shown as 0%, not as no closed deals", () => {
    expect(winRate({ win_rate: 0, won_count: 0, lost_count: 3 }).percent).toBe(0);
  });
});

describe("stage bar", () => {
  const openByStage: { stage: Stage; value: number; count: number }[] = [
    { stage: "new", value: 73_500, count: 4 },
    { stage: "qualified", value: 183_000, count: 4 },
    { stage: "proposal", value: 242_500, count: 4 },
    { stage: "negotiation", value: 256_000, count: 3 },
  ];

  it("D-9: the four open stages come in pipeline order, with their values and counts", () => {
    const segments = stageBar(openByStage);
    expect(segments.map((s) => s.stage)).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(segments.map((s) => s.count)).toEqual([4, 4, 4, 3]);
    expect(segments[3].fill).toBe("var(--stage-negotiation)");
  });

  it("D-9: the percentages add up to exactly 100, with the remainder given to the largest fractions", () => {
    expect(stageBar(openByStage).map((s) => s.percent)).toEqual([10, 24, 32, 34]);
  });

  it("D-9: the shares sum to 100% for any mix of values", () => {
    for (const values of [
      [1, 1, 1, 0],
      [1, 2, 3, 4],
      [999, 1, 1, 1],
      [333, 333, 333, 1],
      [7, 0, 0, 0],
    ]) {
      const segments = stageBar(openByStage.map((row, index) => ({ ...row, value: values[index] })));
      expect(segments.reduce((sum, s) => sum + s.percent, 0)).toBe(100);
    }
  });

  it("D-9: an empty pipeline gives zero shares and says so to screen readers", () => {
    const segments = stageBar([]);
    expect(segments.map((s) => s.percent)).toEqual([0, 0, 0, 0]);
    expect(stageBarLabel(segments)).toBe("Open pipeline by stage: no open deals.");
  });
});

describe("hero", () => {
  it("D-2: the open line counts the open deals and the late ones, with plurals", () => {
    expect(heroFigures(kpis, 6).openLine).toBe("15 open deals, 3 late");
    expect(heroFigures({ ...kpis, open_count: 1, late_count: 0 }, 6).openLine).toBe("1 open deal, 0 late");
    expect(heroFigures({ ...kpis, open_count: 0, late_count: 0 }, 6).openLine).toBe("0 open deals, 0 late");
  });

  it("D-2: the labels name the range they cover", () => {
    const figures = heroFigures(kpis, 12);
    expect(figures.revenueLabel).toBe("Revenue won, last 12 months");
    expect(figures.dealsLabel).toBe("Deals won, last 12 months");
    expect(figures.revenueWon).toBe(342500);
    expect(figures.dealsWon).toBe(8);
  });

  it("D-1: a stored range is kept only when it is 3, 6 or 12, otherwise the default of 6", () => {
    expect(parseRange("12")).toBe(12);
    expect(parseRange("3")).toBe(3);
    expect(parseRange("7")).toBe(6);
    expect(parseRange(null)).toBe(6);
    expect(parseRange("abc")).toBe(6);
  });
});

describe("follow-ups", () => {
  it("D-5: the groups come in the order Overdue, Today, Upcoming, and empty groups are left out", () => {
    const groups = followUpGroups({
      overdue: [],
      today: [followUp({ id: 2 })],
      upcoming: [followUp({ id: 3, follow_up_state: "upcoming" })],
    });
    expect(groups.map((g) => g.key)).toEqual(["today", "upcoming"]);
    expect(groups.map((g) => g.label)).toEqual(["Today", "Upcoming"]);
  });

  it("D-5: the due label says how late, or when it is due", () => {
    expect(dueLabel({ follow_up_date: "2026-12-20", follow_up_state: "overdue", follow_up_days: -9 })).toBe("9 days overdue");
    expect(dueLabel({ follow_up_date: "2026-12-28", follow_up_state: "overdue", follow_up_days: -1 })).toBe("1 day overdue");
    expect(dueLabel({ follow_up_date: "2026-12-29", follow_up_state: "today", follow_up_days: 0 })).toBe("Due today");
    expect(dueLabel({ follow_up_date: "2027-01-03", follow_up_state: "upcoming", follow_up_days: 5 })).toBe("Due Jan 3");
  });
});
