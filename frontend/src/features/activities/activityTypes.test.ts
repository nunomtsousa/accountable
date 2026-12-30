import { describe, expect, it } from "vitest";

import { activityHeading } from "@/features/activities/activityTypes";

const gabriel = { id: 1, name: "Gabriel Torres" };
const solar = { id: 2, name: "Solar monitoring contract" };
const base = { description: "Went through the terms.", source: "user" as const };

describe("activityHeading", () => {
  it("D-6: names the contact for a call or an email", () => {
    expect(activityHeading({ ...base, type: "call", contact: gabriel, deal: solar })).toBe("Call with Gabriel Torres");
    expect(activityHeading({ ...base, type: "email", contact: gabriel, deal: null })).toBe("Email to Gabriel Torres");
  });

  it("D-6: names the deal when the activity has no contact", () => {
    expect(activityHeading({ ...base, type: "call", contact: null, deal: solar })).toBe("Call about Solar monitoring contract");
    expect(activityHeading({ ...base, type: "email", contact: null, deal: solar })).toBe("Email about Solar monitoring contract");
  });

  it("D-6: a note is on the deal, or on the contact when there is no deal", () => {
    expect(activityHeading({ ...base, type: "note", contact: gabriel, deal: solar })).toBe("Note on Solar monitoring contract");
    expect(activityHeading({ ...base, type: "note", contact: gabriel, deal: null })).toBe("Note on Gabriel Torres");
  });

  it("D-6: a stage change is its own heading", () => {
    const moved = { type: "note" as const, source: "stage_change" as const, description: "Moved from Proposal to Negotiation", contact: null, deal: solar };
    expect(activityHeading(moved)).toBe("Moved from Proposal to Negotiation");
  });
});
