/**
 * The pure part of a drag (spec 3.1): moving a card in the board and what a stage change does to it,
 * repeated from the backend so the board answers at once. The server's reply always wins.
 * `fixtures/move-cases.json` runs through both, so the two can't drift apart.
 */
import type { Deal } from "@/api/types";
import { STAGES, isOpenStage, type Stage } from "@/features/deals/stages";
import { daysBetween } from "@/lib/format";

/** Deal ids in each column, top first. A deal's position is its index in its column. */
export type Board = Record<Stage, number[]>;

/** Put deal `id` into column `stage` at `index`, counted with the card itself taken out. Past the end means the end. */
export interface Move {
  id: number;
  stage: Stage;
  index: number;
}

/** What R-3 needs to know: each stage's usual probability, and today's date from the server. */
export interface MoveRules {
  defaultProbability: Record<Stage, number>;
  today: string;
}

type Placed = Pick<Deal, "id" | "stage" | "position">;

function emptyBoard(): Board {
  return { new: [], qualified: [], proposal: [], negotiation: [], won: [], lost: [] };
}

/** Deals grouped into their columns, in the server's order: position, then id. */
export function columnsOf<T extends Placed>(deals: readonly T[]): Record<Stage, T[]> {
  const columns: Record<Stage, T[]> = { new: [], qualified: [], proposal: [], negotiation: [], won: [], lost: [] };
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return columns;
}

export function boardOf(deals: readonly Placed[]): Board {
  const columns = columnsOf(deals);
  const board = emptyBoard();
  for (const stage of STAGES) board[stage] = columns[stage].map((d) => d.id);
  return board;
}

export function stageOf(board: Board, id: number): Stage | undefined {
  return STAGES.find((stage) => board[stage].includes(id));
}

/** The card leaves its column and goes into the target at the clamped index; both columns close up. */
export function moveCard(board: Board, move: Move): { board: Board; stageChanged: boolean } {
  const from = stageOf(board, move.id);
  if (!from) return { board, stageChanged: false };
  const next: Board = { ...board, [from]: board[from].filter((id) => id !== move.id) };
  const target = [...next[move.stage]];
  target.splice(Math.max(0, Math.min(move.index, target.length)), 0, move.id);
  next[move.stage] = target;
  return { board: next, stageChanged: from !== move.stage };
}

/** Ids whose stage or position differs between two boards: what the server's reply holds. */
export function changedIds(before: Board, after: Board): number[] {
  const place = (board: Board) => {
    const map = new Map<number, string>();
    for (const stage of STAGES) board[stage].forEach((id, index) => map.set(id, `${stage}:${index}`));
    return map;
  };
  const was = place(before);
  return [...place(after)].filter(([id, where]) => was.get(id) !== where).map(([id]) => id);
}

/** R-2 for one deal: value times probability, rounded half up. */
export function dealExpected(value: number, probability: number): number {
  return Math.floor((value * probability + 50) / 100);
}

/**
 * The board after a drop, as the server will return it: positions renumbered from 0 in both columns
 * and, when the stage changed, R-3: the stage's usual probability, and today as the close date for
 * Won or Lost (a drop never sets one itself). Returns the same array when nothing moves.
 */
export function applyMove<T extends Deal>(deals: readonly T[], move: Move, rules: MoveRules): T[] {
  const before = boardOf(deals);
  const { board, stageChanged } = moveCard(before, move);
  const changed = new Set(changedIds(before, board));
  if (changed.size === 0) return deals as T[];

  const byId = new Map(deals.map((d) => [d.id, d]));
  const result: T[] = [];
  for (const stage of STAGES) {
    board[stage].forEach((id, position) => {
      const deal = byId.get(id)!;
      if (!changed.has(id)) return result.push(deal);
      let next: T = { ...deal, stage, position };
      if (id === move.id && stageChanged) next = arrive(next, stage, rules);
      result.push(next);
    });
  }
  return result;
}

function arrive<T extends Deal>(deal: T, stage: Stage, rules: MoveRules): T {
  const probability = rules.defaultProbability[stage];
  const close_date = isOpenStage(stage) ? deal.close_date : rules.today;
  const late = isOpenStage(stage) && close_date !== null && close_date < rules.today;
  return {
    ...deal,
    probability,
    close_date,
    expected_revenue: dealExpected(deal.value, probability),
    is_late: late,
    days_late: late ? daysBetween(close_date!, rules.today) : 0,
  };
}

/** Replaces deals with the server's copies, keeping pipeline order. */
export function mergeDeals<T extends Deal>(deals: readonly T[], replies: readonly T[]): T[] {
  if (replies.length === 0) return deals as T[];
  const fresh = new Map(replies.map((d) => [d.id, d]));
  const merged = deals.map((d) => fresh.get(d.id) ?? d);
  const columns = columnsOf(merged);
  return STAGES.flatMap((stage) => columns[stage]);
}

// ---------- Totals ----------

type Counted = Pick<Deal, "stage" | "value" | "probability" | "is_late">;

export interface Totals {
  count: number;
  value: number;
  /** R-2: the sum of value times probability, rounded once. */
  expected: number;
}

export interface OpenTotals extends Totals {
  late: number;
}

function sum(deals: readonly Counted[]): Totals {
  let value = 0;
  let weighted = 0;
  for (const deal of deals) {
    value += deal.value;
    weighted += deal.value * deal.probability;
  }
  return { count: deals.length, value, expected: Math.floor((weighted + 50) / 100) };
}

export function columnTotals(deals: readonly Counted[]): Record<Stage, Totals> {
  return Object.fromEntries(STAGES.map((stage) => [stage, sum(deals.filter((d) => d.stage === stage))])) as Record<Stage, Totals>;
}

/** The board's headline figures: open deals only, so Won and Lost are left out (R-7). */
export function openTotals(deals: readonly Counted[]): OpenTotals {
  const open = deals.filter((d) => isOpenStage(d.stage));
  return { ...sum(open), late: open.filter((d) => d.is_late).length };
}

export interface Share {
  /** Exact, from 0 to 1, for the bar's width. */
  share: number;
  /** Whole percent. The open columns add up to exactly 100, or are all 0 when nothing is open. */
  percent: number;
}

/** Each open column's share of the open pipeline value, rounded by largest remainder. */
export function shareOfOpen(totals: Record<Stage, Totals>): Partial<Record<Stage, Share>> {
  const stages = STAGES.filter(isOpenStage);
  const total = stages.reduce((all, stage) => all + totals[stage].value, 0);
  const exact = stages.map((stage) => (total ? (totals[stage].value / total) * 100 : 0));
  const percents = exact.map(Math.floor);
  if (total) {
    let left = 100 - percents.reduce((all, p) => all + p, 0);
    const order = exact.map((value, index) => ({ index, rest: value - Math.floor(value) })).sort((a, b) => b.rest - a.rest || a.index - b.index);
    for (const { index } of order) {
      if (left === 0) break;
      percents[index] += 1;
      left -= 1;
    }
  }
  return Object.fromEntries(stages.map((stage, i) => [stage, { share: total ? totals[stage].value / total : 0, percent: percents[i] }]));
}
