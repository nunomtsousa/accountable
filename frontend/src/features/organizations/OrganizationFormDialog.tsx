import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import type { Organization } from "@/api/types";
import { RecordDialog } from "@/components/RecordDialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { notify } from "@/components/ui/Toaster";
import { useCreateOrganization, useUpdateOrganization } from "@/features/organizations/queries";
import { changedFields, showApiError, textOrNull } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Enter the organization’s name"),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "website", "industry", "notes"] as const;

function initialValues(organization?: Organization | null): Values {
  return {
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  };
}

interface Props {
  /** The organization being edited, or none to add one. */
  organization?: Organization | null;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
}

/** Mount it to open it, unmount it to close it: the form starts fresh each time. */
export function OrganizationFormDialog({ organization, onClose, onSaved }: Props) {
  const initial = initialValues(organization);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  const create = useCreateOrganization();
  const update = useUpdateOrganization();
  const [serverError, setServerError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      if (organization) {
        const changes = changedFields(initial, values);
        const body = Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, key === "name" ? String(value).trim() : textOrNull(String(value))]));
        const saved = await update.mutateAsync({ id: organization.id, changes: body });
        notify.success("Organization saved");
        onSaved?.(saved);
      } else {
        const saved = await create.mutateAsync({
          name: values.name.trim(),
          website: textOrNull(values.website),
          industry: textOrNull(values.industry),
          notes: textOrNull(values.notes),
        });
        notify.success("Organization added");
        onSaved?.(saved);
      }
      onClose();
    } catch (error) {
      setServerError(showApiError(error, form.setError, FIELDS));
    }
  });

  return (
    <RecordDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={organization ? "Edit organization" : "Add organization"}
      submitLabel="Save organization"
      onSubmit={submit}
      isSubmitting={saving}
      error={serverError}
    >
      <Field label="Name" required error={errors.name?.message}>
        <Input {...form.register("name")} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Industry" error={errors.industry?.message}>
          <Input {...form.register("industry")} autoComplete="off" />
        </Field>
        <Field label="Website" error={errors.website?.message}>
          <Input {...form.register("website")} autoComplete="off" placeholder="www.example.com" />
        </Field>
      </div>
      <Field label="Notes" error={errors.notes?.message}>
        <Textarea {...form.register("notes")} />
      </Field>
    </RecordDialog>
  );
}
