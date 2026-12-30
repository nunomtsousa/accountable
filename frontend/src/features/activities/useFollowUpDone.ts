import type { Activity } from "@/api/types";
import { notify } from "@/components/ui/Toaster";
import { useUpdateActivity } from "@/features/activities/queries";

/** Marks a follow-up done, or reopens it. Used by the dashboard, every timeline and the edit dialog. */
export function useFollowUpDone() {
  const update = useUpdateActivity();
  return {
    isPending: update.isPending,
    toggle: async (activity: Activity) => {
      const done = !activity.follow_up_done;
      try {
        await update.mutateAsync({ id: activity.id, changes: { follow_up_done: done } });
        notify.success(done ? "Follow-up marked done" : "Follow-up reopened");
      } catch (error) {
        notify.error(error instanceof Error ? error.message : "Something went wrong. Try again.");
      }
    },
  };
}
