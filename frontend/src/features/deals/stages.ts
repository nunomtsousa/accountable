/** The stage order and colours. The label, the usual probability and open or closed also come from /api/meta. */

export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"] as const;
export const FUNNEL_STAGES = ["new", "qualified", "proposal", "negotiation", "won"] as const;

interface StageStyle {
  label: string;
  /** Dots, bars and chart marks. */
  fill: string;
  /** Chip text, readable on white and on the tint. */
  text: string;
  tint: string;
}

const style = (key: Stage, label: string): StageStyle => ({
  label,
  fill: `var(--stage-${key})`,
  text: `var(--stage-${key}-text)`,
  tint: `var(--stage-${key}-tint)`,
});

export const STAGE_STYLE: Record<Stage, StageStyle> = {
  new: style("new", "New"),
  qualified: style("qualified", "Qualified"),
  proposal: style("proposal", "Proposal"),
  negotiation: style("negotiation", "Negotiation"),
  won: style("won", "Won"),
  lost: style("lost", "Lost"),
};

/** Position in the pipeline, for sorting by stage. */
export function stageOrder(stage: Stage): number {
  return STAGES.indexOf(stage);
}

export function isOpenStage(stage: Stage): boolean {
  return (OPEN_STAGES as readonly string[]).includes(stage);
}

export function stageLabel(stage: Stage): string {
  return STAGE_STYLE[stage].label;
}
