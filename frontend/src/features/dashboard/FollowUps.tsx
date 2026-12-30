import { CalendarCheck, Check, Clock } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { Activity, DashboardData } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { Chip } from "@/components/ui/Chip";
import { Tooltip } from "@/components/ui/Tooltip";
import { activityName } from "@/features/activities/activityTypes";
import { useFollowUpDone } from "@/features/activities/useFollowUpDone";
import { dueLabel, followUpGroups, type FollowUpGroupKey } from "@/features/dashboard/dashboardData";
import { Panel } from "@/features/dashboard/Panel";
import { useReducedMotion } from "@/features/dashboard/useReducedMotion";
import { cn } from "@/lib/cn";

const FADE_MS = 180;

const whenTone: Record<FollowUpGroupKey, string> = {
  overdue: "font-semibold text-raspberry-text",
  today: "font-semibold text-midnight",
  upcoming: "text-muted",
};

interface FollowUpRowProps {
  activity: Activity;
  group: FollowUpGroupKey;
  leaving: boolean;
  onDone: (activity: Activity) => void;
}

function FollowUpRow({ activity, group, leaving, onDone }: FollowUpRowProps) {
  return (
    <li
      className={cn(
        "-mx-2 grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-2 py-[9px] transition-[opacity,transform] duration-200 ease-out hover:bg-page",
        leaving && "translate-x-2 opacity-0",
      )}
    >
      <Tooltip label="Mark done">
        <button
          type="button"
          aria-label={`Mark follow-up done for ${activityName(activity)}`}
          disabled={leaving}
          onClick={() => onDone(activity)}
          className="grid size-6 place-items-center rounded-full border-2 border-[var(--stage-lost)] text-transparent transition-colors hover:border-green hover:bg-green hover:text-midnight focus-visible:border-green focus-visible:bg-green focus-visible:text-midnight"
        >
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </button>
      </Tooltip>
      <div className="min-w-0">
        <p className="m-0 truncate font-medium" title={activity.description}>
          {activity.description}
        </p>
        <p className="m-0 flex gap-3.5 overflow-hidden text-[13px] whitespace-nowrap text-muted">
          {activity.deal && (
            <Link to={`/deals/${activity.deal.id}`} className="truncate hover:text-midnight hover:underline">
              {activity.deal.name}
            </Link>
          )}
          {activity.contact && (
            <Link to={`/contacts/${activity.contact.id}`} className="truncate hover:text-midnight hover:underline">
              {activity.contact.name}
            </Link>
          )}
        </p>
      </div>
      <span className={cn("inline-flex items-center gap-[5px] text-[13px] font-medium whitespace-nowrap", whenTone[group])}>
        {group === "overdue" && <Clock size={14} aria-hidden="true" />}
        {dueLabel(activity)}
      </span>
    </li>
  );
}

interface FollowUpsProps {
  followUps: DashboardData["follow_ups"];
  className?: string;
}

/** Every follow-up not yet done, grouped Overdue, Today and Upcoming, each with Mark done (D-5). */
export function FollowUps({ followUps, className }: FollowUpsProps) {
  const groups = followUpGroups(followUps);
  const overdue = followUps.overdue.length;
  const reduced = useReducedMotion();
  const followUp = useFollowUpDone();
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set());

  // The row fades out first, then the save runs; the refreshed list no longer has it.
  async function markDone(activity: Activity) {
    setLeaving((current) => new Set(current).add(activity.id));
    if (!reduced) await new Promise((resolve) => setTimeout(resolve, FADE_MS));
    await followUp.toggle(activity);
    setLeaving((current) => {
      const next = new Set(current);
      next.delete(activity.id);
      return next;
    });
  }

  return (
    <Panel
      title="Follow-ups"
      subtitle="Not yet done, soonest first"
      className={cn("flex flex-col", className)}
      aside={
        overdue > 0 && (
          <Chip color="var(--raspberry-text)" background="var(--raspberry-tint)" className="gap-[5px]">
            <Clock size={14} aria-hidden="true" />
            {overdue} overdue
          </Chip>
        )
      }
    >
      {groups.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No follow-ups due">
          Log a call or email with a follow-up date to see it here.
        </EmptyState>
      ) : (
        <div className="-mx-2 max-h-[712px] min-h-0 flex-1 overflow-y-auto px-2">
          {groups.map((group, index) => (
            <div key={group.key} data-group={group.key}>
              <h3
                className={cn(
                  "m-0 flex items-center gap-1.5 pb-1.5 text-[13px] font-semibold",
                  index === 0 ? "pt-0" : "pt-3",
                  group.key === "overdue" && "text-raspberry-text",
                )}
              >
                {group.key === "overdue" && <Clock size={15} aria-hidden="true" />}
                {group.label}
                <span className="mono font-medium text-muted">{group.items.length}</span>
              </h3>
              <ul aria-label={group.label} className="m-0 list-none p-0">
                {group.items.map((activity) => (
                  <FollowUpRow key={activity.id} activity={activity} group={group.key} leaving={leaving.has(activity.id)} onDone={markDone} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
