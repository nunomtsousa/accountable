import { ArrowRight, FileText, Mail, Phone, type LucideIcon } from "lucide-react";

import type { Activity } from "@/api/types";

export const TYPE_LABEL = { note: "Note", call: "Call", email: "Email" } as const;

/** The icon and its colours: a note is grey, a call green, an email blue, a stage change Midnight. */
export function activityLook(activity: Pick<Activity, "type" | "source">): { icon: LucideIcon; label: string; tone: string } {
  if (activity.source === "stage_change") return { icon: ArrowRight, label: "Stage change", tone: "bg-midnight-tint text-midnight" };
  switch (activity.type) {
    case "call":
      return { icon: Phone, label: "Call", tone: "bg-green-tint text-green-text" };
    case "email":
      return { icon: Mail, label: "Email", tone: "bg-cerulean-tint text-cerulean-text" };
    default:
      return { icon: FileText, label: "Note", tone: "bg-well text-muted" };
  }
}

/**
 * The heading of an entry that has no title of its own, as the dashboard shows it: `Call with Gabriel Torres`,
 * `Email about Plant sensor upgrade`, `Note on Cold chain monitoring`. A stage change is already a heading.
 */
export function activityHeading(activity: Pick<Activity, "type" | "source" | "description" | "contact" | "deal">): string {
  if (activity.source === "stage_change") return activity.description;
  const contact = activity.contact?.name;
  const deal = activity.deal?.name ?? "";
  switch (activity.type) {
    case "call":
      return contact ? `Call with ${contact}` : `Call about ${deal}`;
    case "email":
      return contact ? `Email to ${contact}` : `Email about ${deal}`;
    default:
      return `Note on ${deal || contact || ""}`;
  }
}

/** A short description for button names: `call: Agreed to review the quote`. */
export function activityName(activity: Pick<Activity, "type" | "source" | "description">): string {
  const text = activity.description.length > 48 ? `${activity.description.slice(0, 48)}…` : activity.description;
  return `${activity.source === "stage_change" ? "stage change" : activity.type}: ${text}`;
}
