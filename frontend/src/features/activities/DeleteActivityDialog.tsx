import { useState } from "react";

import type { Activity } from "@/api/types";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { notify } from "@/components/ui/Toaster";
import { activityLook } from "@/features/activities/activityTypes";
import { useDeleteActivity } from "@/features/activities/queries";
import { formatDate, localDate } from "@/lib/format";

export function activityDeleteText(activity: Pick<Activity, "source" | "type" | "occurred_at" | "follow_up_date">): string {
  if (activity.source === "stage_change") return "This stage change entry will be deleted. The deal stays where it is.";
  const label = activityLook(activity).label.toLowerCase();
  const followUp = activity.follow_up_date ? " Its follow-up goes with it." : "";
  return `This ${label} from ${formatDate(localDate(activity.occurred_at))} will be deleted.${followUp}`;
}

interface Props {
  activity: Activity;
  onClose: () => void;
}

export function DeleteActivityDialog({ activity, onClose }: Props) {
  const remove = useDeleteActivity();
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await remove.mutateAsync(activity.id);
      notify.success("Activity deleted");
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    }
  }

  return (
    <ConfirmDelete
      open
      onOpenChange={(open) => !open && onClose()}
      title="Delete this activity?"
      confirmLabel="Delete activity"
      onConfirm={confirm}
      isPending={remove.isPending}
      error={error}
    >
      {activityDeleteText(activity)}
    </ConfirmDelete>
  );
}
