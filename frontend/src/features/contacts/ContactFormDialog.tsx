import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import type { Contact } from "@/api/types";
import { EntityPicker } from "@/components/EntityPicker";
import { RecordDialog } from "@/components/RecordDialog";
import { Field } from "@/components/ui/Field";
import { Input, Select } from "@/components/ui/Input";
import { notify } from "@/components/ui/Toaster";
import { useOrganizations } from "@/features/organizations/queries";
import { useCreateContact, useUpdateContact } from "@/features/contacts/queries";
import { changedFields, showApiError, textOrNull } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Enter the contact’s name"),
  email: z.string(),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.number().nullable(),
  status: z.enum(["lead", "qualified", "customer"]),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "email", "phone", "job_title", "organization_id", "status"] as const;

function initialValues(contact: Contact | null | undefined, organizationId?: number): Values {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: contact ? (contact.organization?.id ?? null) : (organizationId ?? null),
    status: contact?.status ?? "lead",
  };
}

interface Props {
  contact?: Contact | null;
  /** Pre-fills the organization when adding from an organization's page. */
  organizationId?: number;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}

/** Mount it to open it, unmount it to close it. */
export function ContactFormDialog({ contact, organizationId, onClose, onSaved }: Props) {
  const initial = initialValues(contact, organizationId);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  const organizations = useOrganizations();
  const create = useCreateContact();
  const update = useUpdateContact();
  const [serverError, setServerError] = useState<string | null>(null);
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      if (contact) {
        const changes = changedFields(initial, values);
        const body: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(changes)) {
          body[key] = key === "name" ? String(value).trim() : key === "organization_id" || key === "status" ? value : textOrNull(String(value));
        }
        const saved = Object.keys(body).length > 0 ? await update.mutateAsync({ id: contact.id, changes: body }) : contact;
        notify.success("Contact saved");
        onSaved?.(saved);
      } else {
        const saved = await create.mutateAsync({
          name: values.name.trim(),
          email: textOrNull(values.email),
          phone: textOrNull(values.phone),
          job_title: textOrNull(values.job_title),
          organization_id: values.organization_id,
          status: values.status,
        });
        notify.success("Contact added");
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
      title={contact ? "Edit contact" : "Add contact"}
      submitLabel="Save contact"
      onSubmit={submit}
      isSubmitting={create.isPending || update.isPending}
      error={serverError}
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name" required error={errors.name?.message}>
          <Input {...form.register("name")} autoComplete="off" />
        </Field>
        <Field label="Status" error={errors.status?.message}>
          <Select {...form.register("status")}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" {...form.register("email")} autoComplete="off" />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <Input type="tel" {...form.register("phone")} autoComplete="off" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Job title" error={errors.job_title?.message}>
          <Input {...form.register("job_title")} autoComplete="off" />
        </Field>
        <Field label="Organization" error={errors.organization_id?.message}>
          {(aria) => (
            <Controller
              control={form.control}
              name="organization_id"
              render={({ field }) => (
                <EntityPicker
                  {...aria}
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No organization"
                  searchPlaceholder="Search organizations"
                  options={(organizations.data ?? []).map((o) => ({ id: o.id, name: o.name, hint: o.industry }))}
                />
              )}
            />
          )}
        </Field>
      </div>
    </RecordDialog>
  );
}
