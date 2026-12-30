import { plural } from "@/lib/format";

/** What the confirmation says will happen to the records linked to an organization. */
export function organizationDeleteText(impact: { contacts: number; deals: number }): string {
  const parts = [impact.contacts > 0 && plural(impact.contacts, "contact"), impact.deals > 0 && plural(impact.deals, "deal")].filter(Boolean);
  if (parts.length === 0) return "It has no contacts or deals.";
  const single = parts.length === 1 && (impact.contacts === 1 || impact.deals === 1);
  return `Its ${parts.join(" and ")} ${single ? "stays" : "stay"}, but will show “No organization”.`;
}
