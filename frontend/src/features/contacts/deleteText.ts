import { plural } from "@/lib/format";

/** The confirmation for a contact: their activities go, and the deals where they are main contact stay. */
export function contactDeleteText(impact: { activities: number; deals: number }): string {
  const activities = impact.activities === 0 ? "They have no activities" : `Their ${plural(impact.activities, "activity", "activities")} will be deleted`;
  if (impact.deals === 0) return `${activities}. No deals list them as main contact.`;
  const stay = impact.deals === 1 ? "stays" : "stay";
  return `${activities}. The ${plural(impact.deals, "deal")} where they are the main contact ${stay}, with no main contact.`;
}
