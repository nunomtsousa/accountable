import { History } from "lucide-react";
import { useState } from "react";

import type { Activity } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { ActivityEditDialog } from "@/features/activities/ActivityEditDialog";
import { ActivityItem } from "@/features/activities/ActivityItem";
import { DeleteActivityDialog } from "@/features/activities/DeleteActivityDialog";
import { useFollowUpDone } from "@/features/activities/useFollowUpDone";

interface TimelineProps {
  activities: Activity[];
  today: string;
  /** Which record's page this is on. A contact's timeline labels entries with their deal; a deal's, with their contact. */
  context: "contact" | "deal";
}

/** Activities newest first, each with Mark done, Edit and Delete, stage changes included. */
export function Timeline({ activities, today, context }: TimelineProps) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const followUp = useFollowUpDone();

  const newestFirst = [...activities].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id);

  return (
    <>
      {newestFirst.length === 0 ? (
        <EmptyState icon={History} title="Nothing logged yet">
          Log a call, note or email above.
        </EmptyState>
      ) : (
        <ol className="m-0 list-none p-0">
          {newestFirst.map((activity) => (
            <ActivityItem
              key={activity.id}
              activity={activity}
              today={today}
              context={context}
              onEdit={setEditing}
              onDelete={setDeleting}
              onToggleDone={followUp.toggle}
            />
          ))}
        </ol>
      )}
      {editing && <ActivityEditDialog activity={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteActivityDialog activity={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
