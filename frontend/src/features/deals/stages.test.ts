import { describe, expect, it } from "vitest";

import { FUNNEL_STAGES, isOpenStage, OPEN_STAGES, STAGE_STYLE, STAGES, stageLabel, stageOrder, type Stage } from "@/features/deals/stages";

describe("stages", () => {
  it("DL-2: sorting by stage uses the pipeline order, not the alphabet", () => {
    const shuffled: Stage[] = ["won", "new", "lost", "proposal", "negotiation", "qualified"];
    const sorted = [...shuffled].sort((a, b) => stageOrder(a) - stageOrder(b));
    expect(sorted).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
    const alphabetical = [...shuffled].sort();
    expect(alphabetical).not.toEqual(sorted);
  });

  it("DL-2: every stage has a label, a fill and chip colours", () => {
    for (const stage of STAGES) {
      const style = STAGE_STYLE[stage];
      expect(style.label.toLowerCase()).toBe(stage);
      expect(style.fill).toBe(`var(--stage-${stage})`);
      expect(style.text).toBe(`var(--stage-${stage}-text)`);
      expect(style.tint).toBe(`var(--stage-${stage}-tint)`);
    }
    expect(stageLabel("negotiation")).toBe("Negotiation");
  });

  it("R-7: the open stages are New, Qualified, Proposal and Negotiation", () => {
    expect([...OPEN_STAGES]).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(STAGES.filter(isOpenStage)).toEqual([...OPEN_STAGES]);
    expect([...FUNNEL_STAGES]).toEqual([...OPEN_STAGES, "won"]);
  });
});
