import { CircleCheck, Clock, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Link } from "react-router";

import type { Activity } from "@/api/types";
import { IconButton } from "@/components/ui/IconButton";
import { activityLook, activityName } from "@/features/activities/activityTypes";
import { cn } from "@/lib/cn";
import { formatFollowUp, formatWhen } from "@/lib/format";

interface ActivityItemProps {
  activity: Activity;
  today: string;
  /** Which record's page this is on, so the label names the other one. */
  context?: "contact" | "deal" | "dashboard";
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity) => void;
}

const followUpTone = {
  overdue: "font-semibold text-raspberry-text",
  today: "font-semibold text-midnight",
  upcoming: "text-muted",
  done: "text-muted",
} as const;

export function ActivityItem({ activity, today, context = "dashboard", onEdit, onDelete, onToggleDone }: ActivityItemProps) {
  const look = activityLook(activity);
  const Icon = look.icon;
  const isStageChange = activity.source === "stage_change";
  const state = activity.follow_up_state;
  const name = activityName(activity);

  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)_auto] gap-3.5 border-t border-divider py-4 first:border-t-0 first:pt-1">
      <span className={cn("grid size-9 place-items-center rounded-full", look.tone)}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <strong className="font-semibold">{isStageChange ? activity.description : look.label}</strong>
          <time dateTime={activity.occurred_at} className="text-[13px] text-muted">
            {formatWhen(activity.occurred_at, today)}
          </time>
        </p>
        {!isStageChange && <p className="mt-0.5 leading-normal whitespace-pre-wrap">{activity.description}</p>}
        <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted">
          {context !== "deal" && activity.deal && (
            <Link to={`/deals/${activity.deal.id}`} className="font-medium text-cerulean-text hover:underline">
              {activity.deal.name}
            </Link>
          )}
          {context !== "contact" && activity.contact && (
            <Link to={`/contacts/${activity.contact.id}`} className="font-medium text-cerulean-text hover:underline">
              {activity.contact.name}
            </Link>
          )}
        </p>
        {activity.follow_up_date && state && (
          <p className={cn("mt-1.5 flex items-center gap-1.5 text-[13px]", followUpTone[state])}>
            {state === "overdue" ? <Clock size={14} aria-hidden="true" /> : state === "done" ? <CircleCheck size={14} aria-hidden="true" /> : null}
            {formatFollowUp(activity.follow_up_date, state, activity.follow_up_days)}
          </p>
        )}
      </div>
      <div className="flex items-start gap-0.5">
        {activity.follow_up_date && (
          <IconButton
            label={state === "done" ? `Reopen follow-up for ${name}` : `Mark follow-up done for ${name}`}
            icon={state === "done" ? <RotateCcw size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
            onClick={() => onToggleDone(activity)}
          />
        )}
        <IconButton label={`Edit ${name}`} icon={<Pencil size={16} aria-hidden="true" />} onClick={() => onEdit(activity)} />
        <IconButton label={`Delete ${name}`} tone="danger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => onDelete(activity)} />
      </div>
    </li>
  );
}
