/** Shapes the dashboard's API data for the hero, the charts and the funnel. Pure functions, unit-tested. */
import type { Activity, DashboardData } from "@/api/types";
import { FUNNEL_STAGES, OPEN_STAGES, STAGE_STYLE, type Stage } from "@/features/deals/stages";
import { formatDue, formatMoney, formatMonthLong, formatMonthShort, formatShare, plural } from "@/lib/format";

type Kpis = DashboardData["kpis"];
type OpenStage = DashboardData["open_by_stage"][number];
type MonthWon = DashboardData["monthly"][number];
type FunnelData = DashboardData["funnel"];
type FollowUpGroups = DashboardData["follow_ups"];

export const RANGES = [3, 6, 12] as const;
export type Range = (typeof RANGES)[number];
export const DEFAULT_RANGE: Range = 6;

/** A stored or typed range, or the default when it isn't one of the three choices. */
export function parseRange(value: unknown): Range {
  const number = Number(value);
  return (RANGES as readonly number[]).includes(number) ? (number as Range) : DEFAULT_RANGE;
}

export function rangeText(months: number): string {
  return `last ${months} months`;
}

// ---------- Hero ----------

export interface HeroFigures {
  openValue: number;
  /** `15 open deals, 3 late` */
  openLine: string;
  expected: number;
  revenueWon: number;
  dealsWon: number;
  revenueLabel: string;
  dealsLabel: string;
}

export function heroFigures(kpis: Kpis, months: number): HeroFigures {
  return {
    openValue: kpis.open_value,
    openLine: `${plural(kpis.open_count, "open deal")}, ${kpis.late_count} late`,
    expected: kpis.expected_revenue,
    revenueWon: kpis.revenue_won,
    dealsWon: kpis.deals_won,
    revenueLabel: `Revenue won, ${rangeText(months)}`,
    dealsLabel: `Deals won, ${rangeText(months)}`,
  };
}

export interface StageSegment {
  stage: Stage;
  label: string;
  value: number;
  count: number;
  /** Whole percent of the open pipeline value. The four add up to exactly 100, or are all 0 when it is empty. */
  percent: number;
  /** The exact share from 0 to 1, for the bar's widths. */
  share: number;
  fill: string;
}

/**
 * The hero's stage bar: the open pipeline split by stage, in pipeline order. Percentages are rounded by
 * largest remainder, so they always add up to 100.
 */
export function stageBar(openByStage: OpenStage[]): StageSegment[] {
  const byStage = new Map(openByStage.map((row) => [row.stage, row]));
  const rows = OPEN_STAGES.map((stage) => ({ stage, value: byStage.get(stage)?.value ?? 0, count: byStage.get(stage)?.count ?? 0 }));
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const exact = rows.map((row) => (total ? (row.value / total) * 100 : 0));
  const percents = exact.map(Math.floor);
  if (total) {
    let left = 100 - percents.reduce((sum, p) => sum + p, 0);
    const byRemainder = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest || a.index - b.index);
    for (const { index } of byRemainder) {
      if (left === 0) break;
      percents[index] += 1;
      left -= 1;
    }
  }
  return rows.map((row, index) => ({
    ...row,
    label: STAGE_STYLE[row.stage].label,
    percent: percents[index],
    share: total ? row.value / total : 0,
    fill: STAGE_STYLE[row.stage].fill,
  }));
}

/** The bar's name for screen readers. The legend beneath it gives each stage's value and count. */
export function stageBarLabel(segments: StageSegment[]): string {
  if (segments.every((s) => s.value === 0)) return "Open pipeline by stage: no open deals.";
  return `Open pipeline by stage: ${segments.map((s) => `${s.label} ${s.percent}%`).join(", ")}.`;
}

// ---------- Monthly charts ----------

/** The months a range covers, as `YYYY-MM`: the current month and the ones before it, oldest first. */
export function rangeMonths(today: string, months: number): string[] {
  const [year, month] = today.split("-").map(Number);
  const current = year * 12 + (month - 1);
  const result: string[] = [];
  for (let back = months - 1; back >= 0; back--) {
    const index = current - back;
    result.push(`${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`);
  }
  return result;
}

export interface MonthPoint {
  month: string;
  /** `Dec`, for the axis */
  label: string;
  /** `December 2026`, for tooltips and the text summary */
  long: string;
  revenue: number;
  deals: number;
  latest: boolean;
}

/** One point per month in the range, oldest first, with zero for months that won nothing. */
export function monthlySeries(monthly: MonthWon[], today: string, months: number): MonthPoint[] {
  const found = new Map(monthly.map((row) => [row.month, row]));
  const keys = rangeMonths(today, months);
  return keys.map((month, index) => ({
    month,
    label: formatMonthShort(month),
    long: formatMonthLong(month),
    revenue: found.get(month)?.revenue_won ?? 0,
    deals: found.get(month)?.deals_won ?? 0,
    latest: index === keys.length - 1,
  }));
}

export function revenueSummary(series: MonthPoint[]): string {
  return `Revenue won, ${rangeText(series.length)}: ${series.map((p) => `${p.long}, ${formatMoney(p.revenue)}`).join("; ")}.`;
}

export function dealsSummary(series: MonthPoint[]): string {
  return `Deals won, ${rangeText(series.length)}: ${series.map((p) => `${p.long}, ${plural(p.deals, "deal")}`).join("; ")}.`;
}

export interface Axis {
  top: number;
  ticks: number[];
}

/** A y axis from 0 with about four round steps, leaving `headroom` above the largest value for labels. */
export function niceAxis(max: number, { headroom = 1, minTop, integer = false }: { headroom?: number; minTop: number; integer?: boolean }): Axis {
  const target = Math.max(max * headroom, minTop);
  const rough = target / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
  if (integer) step = Math.max(1, Math.ceil(step));
  const top = Math.ceil(target / step) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 1000; value += step) ticks.push(Math.round(value * 1000) / 1000);
  return { top, ticks };
}

// ---------- Funnel ----------

export const FUNNEL_MIN_WIDTH = 22;

export interface FunnelBand {
  stage: Stage;
  label: string;
  value: number;
  count: number;
  /** `All deals`, `92% of previous` */
  shareText: string;
  /** Widths in percent of the band's box, at its top and bottom edge. */
  top: number;
  bottom: number;
  fill: string;
}

/**
 * The five bands, each as wide as its value against the first step's, never narrower than
 * FUNNEL_MIN_WIDTH so the last band stays visible. A band narrows to the next one's width; the last
 * narrows a little further.
 */
export function funnelBands(steps: FunnelData["steps"]): FunnelBand[] {
  const byStage = new Map(steps.map((step) => [step.stage, step]));
  const rows = FUNNEL_STAGES.map((stage) => byStage.get(stage) ?? { stage, value: 0, count: 0, share: null });
  const first = rows[0].value;
  const widths = rows.map((row) => (first ? Math.max(FUNNEL_MIN_WIDTH, (row.value / first) * 100) : FUNNEL_MIN_WIDTH));
  return rows.map((row, index) => ({
    stage: row.stage as Stage,
    label: STAGE_STYLE[row.stage as Stage].label,
    value: row.value,
    count: row.count,
    shareText: index === 0 ? "All deals" : row.share === null ? "Nothing reached the step before" : `${formatShare(row.share)} of previous`,
    top: widths[index],
    bottom: index < widths.length - 1 ? widths[index + 1] : widths[index] * 0.82,
    fill: STAGE_STYLE[row.stage as Stage].fill,
  }));
}

/** The trapezium's corners in a 100 by 44 box. */
export function bandPoints(band: Pick<FunnelBand, "top" | "bottom">): string {
  const corner = (x: number) => Number(x.toFixed(2));
  return [
    `${corner(50 - band.top / 2)},0`,
    `${corner(50 + band.top / 2)},0`,
    `${corner(50 + band.bottom / 2)},44`,
    `${corner(50 - band.bottom / 2)},44`,
  ].join(" ");
}

export interface WinRate {
  /** Whole percent, or null when no deal has closed. */
  percent: number | null;
  text: string;
}

export function winRate(funnel: Pick<FunnelData, "win_rate" | "won_count" | "lost_count">): WinRate {
  if (funnel.win_rate === null || funnel.won_count + funnel.lost_count === 0) {
    return { percent: null, text: "No deals have closed yet, so there is no win rate." };
  }
  return {
    percent: Math.round(funnel.win_rate * 100),
    text: `across closed deals: ${funnel.won_count} won and ${funnel.lost_count} lost.`,
  };
}

// ---------- Follow-ups ----------

export type FollowUpGroupKey = "overdue" | "today" | "upcoming";

export interface FollowUpGroup {
  key: FollowUpGroupKey;
  label: string;
  items: Activity[];
}

const GROUP_LABELS: Record<FollowUpGroupKey, string> = { overdue: "Overdue", today: "Today", upcoming: "Upcoming" };

/** The groups that have something in them, in the order Overdue, Today, Upcoming. */
export function followUpGroups(followUps: FollowUpGroups): FollowUpGroup[] {
  return (["overdue", "today", "upcoming"] as const)
    .map((key) => ({ key, label: GROUP_LABELS[key], items: followUps[key] }))
    .filter((group) => group.items.length > 0);
}

/** `9 days overdue`, `Due today`, `Due Jan 3` */
export function dueLabel(activity: Pick<Activity, "follow_up_date" | "follow_up_state" | "follow_up_days">): string {
  if (!activity.follow_up_date || !activity.follow_up_state) return "";
  const text = formatDue(activity.follow_up_date, activity.follow_up_state, activity.follow_up_days);
  return activity.follow_up_state === "overdue" ? text : activity.follow_up_state === "today" ? "Due today" : `Due ${text}`;
}
