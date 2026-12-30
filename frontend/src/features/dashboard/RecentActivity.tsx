import { History } from "lucide-react";
import { useState } from "react";

import type { Activity } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { ActivityEditDialog } from "@/features/activities/ActivityEditDialog";
import { ActivityItem } from "@/features/activities/ActivityItem";
import { DeleteActivityDialog } from "@/features/activities/DeleteActivityDialog";
import { useFollowUpDone } from "@/features/activities/useFollowUpDone";
import { Panel } from "@/features/dashboard/Panel";

interface RecentActivityProps {
  activities: Activity[];
  today: string;
  className?: string;
}

/** The ten latest activities, stage changes included, newest first, in two columns (D-6). */
export function RecentActivity({ activities, today, className }: RecentActivityProps) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const followUp = useFollowUpDone();

  return (
    <Panel title="Recent activity" subtitle="The latest ten, including stage changes" className={className}>
      {activities.length === 0 ? (
        <EmptyState icon={History} title="Nothing logged yet">
          Log a call, note or email on a contact or a deal, and the latest ten show here.
        </EmptyState>
      ) : (
        // The entries come without their timeline dividers here: the columns break anywhere.
        <ol className="m-0 list-none columns-2 gap-x-10 p-0 [&>li]:break-inside-avoid [&>li]:border-t-0 [&>li]:pt-2.5 [&>li]:pb-3.5">
          {activities.map((activity) => (
            <ActivityItem
              key={activity.id}
              activity={activity}
              today={today}
              context="dashboard"
              onEdit={setEditing}
              onDelete={setDeleting}
              onToggleDone={followUp.toggle}
            />
          ))}
        </ol>
      )}
      {editing && <ActivityEditDialog activity={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteActivityDialog activity={deleting} onClose={() => setDeleting(null)} />}
    </Panel>
  );
}
