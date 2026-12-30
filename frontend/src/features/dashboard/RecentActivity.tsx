import { History } from "lucide-react";
import { Link } from "react-router";

import type { Activity } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { activityHeading, activityLook } from "@/features/activities/activityTypes";
import { Panel } from "@/features/dashboard/Panel";
import { cn } from "@/lib/cn";
import { formatWhen } from "@/lib/format";

interface RecentActivityProps {
  activities: Activity[];
  today: string;
  className?: string;
}

/** The ten latest activities, stage changes included, newest first, in two columns (D-6). Read only: changes are made on a record's timeline. */
export function RecentActivity({ activities, today, className }: RecentActivityProps) {
  return (
    <Panel title="Recent activity" subtitle="The latest ten, including stage changes" className={className}>
      {activities.length === 0 ? (
        <EmptyState icon={History} title="Nothing logged yet">
          Log a call, note or email on a contact or a deal, and the latest ten show here.
        </EmptyState>
      ) : (
        <ol className="m-0 list-none columns-2 gap-x-10 p-0">
          {activities.map((activity) => (
            <RecentRow key={activity.id} activity={activity} today={today} />
          ))}
        </ol>
      )}
    </Panel>
  );
}

function RecentRow({ activity, today }: { activity: Activity; today: string }) {
  const look = activityLook(activity);
  const Icon = look.icon;
  // The deal is the link. An activity logged on a contact alone links the contact instead.
  const link = activity.deal
    ? { to: `/deals/${activity.deal.id}`, name: activity.deal.name }
    : activity.contact
      ? { to: `/contacts/${activity.contact.id}`, name: activity.contact.name }
      : null;

  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-start gap-3.5 py-2.5 break-inside-avoid">
      <span className={cn("grid size-9 place-items-center rounded-full", look.tone)}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="m-0 font-semibold">{activityHeading(activity)}</p>
        {activity.source !== "stage_change" && (
          <p className="mt-px mb-0 text-[13.5px] leading-[1.4] whitespace-pre-wrap text-muted">{activity.description}</p>
        )}
        {link && (
          <Link to={link.to} className="mt-0.5 inline-block text-[13px] font-medium text-cerulean-text hover:underline">
            {link.name}
          </Link>
        )}
      </div>
      <time dateTime={activity.occurred_at} className="pt-0.5 text-[13px] whitespace-nowrap text-muted">
        {formatWhen(activity.occurred_at, today)}
      </time>
    </li>
  );
}
