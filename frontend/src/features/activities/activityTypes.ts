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

/** A short description for button names: `call: Agreed to review the quote`. */
export function activityName(activity: Pick<Activity, "type" | "source" | "description">): string {
  const text = activity.description.length > 48 ? `${activity.description.slice(0, 48)}…` : activity.description;
  return `${activity.source === "stage_change" ? "stage change" : activity.type}: ${text}`;
}
