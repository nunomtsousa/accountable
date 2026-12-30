import { useState } from "react";

import type { Deal } from "@/api/types";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { notify } from "@/components/ui/Toaster";
import { dealDeleteText } from "@/features/deals/deleteText";
import { useDealImpact, useDeleteDeal } from "@/features/deals/queries";

export function DeleteDealDialog({ deal, onClose, onDeleted }: { deal: Deal; onClose: () => void; onDeleted?: () => void }) {
  const impact = useDealImpact(deal.id);
  const remove = useDeleteDeal();
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await remove.mutateAsync(deal.id);
      notify.success("Deal deleted");
      onDeleted?.();
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    }
  }

  return (
    <ConfirmDelete
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Delete ${deal.name}?`}
      confirmLabel="Delete deal"
      onConfirm={confirm}
      isPending={remove.isPending || impact.isPending}
      error={error ?? (impact.isError ? impact.error.message : null)}
    >
      {impact.data ? dealDeleteText(impact.data) : "Checking what is linked…"}
    </ConfirmDelete>
  );
}
