import { plural } from "@/lib/format";

/** The confirmation for a deal: its activities go, stage changes included. */
export function dealDeleteText(impact: { activities: number }): string {
  if (impact.activities === 0) return "It has no activities or stage changes to delete.";
  return `Its ${plural(impact.activities, "activity", "activities")}, including stage changes, will be deleted.`;
}
