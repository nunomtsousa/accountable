import { useState } from "react";

import type { Organization } from "@/api/types";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { notify } from "@/components/ui/Toaster";
import { organizationDeleteText } from "@/features/organizations/deleteText";
import { useDeleteOrganization, useOrganizationImpact } from "@/features/organizations/queries";

interface Props {
  organization: Organization;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteOrganizationDialog({ organization, onClose, onDeleted }: Props) {
  const impact = useOrganizationImpact(organization.id);
  const remove = useDeleteOrganization();
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await remove.mutateAsync(organization.id);
      notify.success("Organization deleted");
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
      title={`Delete ${organization.name}?`}
      confirmLabel="Delete organization"
      onConfirm={confirm}
      isPending={remove.isPending || impact.isPending}
      error={error ?? (impact.isError ? impact.error.message : null)}
    >
      {impact.data ? organizationDeleteText(impact.data) : "Checking what is linked…"}
    </ConfirmDelete>
  );
}
