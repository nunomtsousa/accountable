import { useState } from "react";

import type { Contact } from "@/api/types";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { notify } from "@/components/ui/Toaster";
import { contactDeleteText } from "@/features/contacts/deleteText";
import { useContactImpact, useDeleteContact } from "@/features/contacts/queries";

export function DeleteContactDialog({ contact, onClose, onDeleted }: { contact: Contact; onClose: () => void; onDeleted?: () => void }) {
  const impact = useContactImpact(contact.id);
  const remove = useDeleteContact();
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await remove.mutateAsync(contact.id);
      notify.success("Contact deleted");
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
      title={`Delete ${contact.name}?`}
      confirmLabel="Delete contact"
      onConfirm={confirm}
      isPending={remove.isPending || impact.isPending}
      error={error ?? (impact.isError ? impact.error.message : null)}
    >
      {impact.data ? contactDeleteText(impact.data) : "Checking what is linked…"}
    </ConfirmDelete>
  );
}
