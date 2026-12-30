import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import type { Activity } from "@/api/types";
import { RecordDialog } from "@/components/RecordDialog";
import { EntityPicker } from "@/components/EntityPicker";
import { Field } from "@/components/ui/Field";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { notify } from "@/components/ui/Toaster";
import { fromLocalInput, toLocalInput } from "@/features/activities/dates";
import { useUpdateActivity } from "@/features/activities/queries";
import { useContacts } from "@/features/contacts/queries";
import { useDeals } from "@/features/deals/queries";
import { changedFields, showApiError, textOrNull } from "@/lib/forms";

interface Values {
  type: "note" | "call" | "email";
  description: string;
  occurred_at: string;
  contact_id: number | null;
  deal_id: number | null;
  follow_up_date: string;
  follow_up_done: boolean;
}

const FIELDS = ["type", "description", "occurred_at", "contact_id", "deal_id", "follow_up_date", "follow_up_done"] as const;

function initialValues(activity: Activity): Values {
  return {
    type: activity.type,
    description: activity.description,
    occurred_at: toLocalInput(activity.occurred_at),
    contact_id: activity.contact?.id ?? null,
    deal_id: activity.deal?.id ?? null,
    follow_up_date: activity.follow_up_date ?? "",
    follow_up_done: activity.follow_up_done,
  };
}

export function ActivityEditDialog({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const initial = initialValues(activity);
  const form = useForm<Values>({ defaultValues: initial });
  const update = useUpdateActivity();
  const contacts = useContacts();
  const deals = useDeals();
  const [serverError, setServerError] = useState<string | null>(null);
  const { errors } = form.formState;
  const followUpDate = form.watch("follow_up_date");
  const isStageChange = activity.source === "stage_change";

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    if (!values.description.trim()) {
      form.setError("description", { message: "Enter what happened" });
      return;
    }
    if (values.contact_id === null && values.deal_id === null) {
      setServerError("An activity needs a contact or a deal. Pick at least one.");
      return;
    }
    const changes = changedFields(initial, { ...values, follow_up_done: values.follow_up_date ? values.follow_up_done : false });
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(changes)) {
      if (key === "description") body[key] = String(value).trim();
      else if (key === "occurred_at") body[key] = fromLocalInput(String(value));
      else if (key === "follow_up_date") body[key] = textOrNull(String(value));
      else body[key] = value;
    }
    try {
      if (Object.keys(body).length > 0) await update.mutateAsync({ id: activity.id, changes: body });
      notify.success("Activity saved");
      onClose();
    } catch (error) {
      setServerError(showApiError(error, form.setError, FIELDS));
    }
  });

  return (
    <RecordDialog open onOpenChange={(open) => !open && onClose()} title="Edit activity" submitLabel="Save activity" onSubmit={submit} isSubmitting={update.isPending} error={serverError}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Type" error={errors.type?.message}>
          <Select {...form.register("type")}>
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </Select>
        </Field>
        <Field label="When it happened" required error={errors.occurred_at?.message}>
          <Input type="datetime-local" {...form.register("occurred_at", { required: true })} />
        </Field>
      </div>
      <Field label={isStageChange ? "Entry" : "Description"} required error={errors.description?.message}>
        <Textarea {...form.register("description")} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Contact">
          {(aria) => (
            <Controller
              control={form.control}
              name="contact_id"
              render={({ field }) => (
                <EntityPicker
                  {...aria}
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No contact"
                  searchPlaceholder="Search contacts"
                  options={(contacts.data ?? []).map((c) => ({ id: c.id, name: c.name, hint: c.organization?.name }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Deal">
          {(aria) => (
            <Controller
              control={form.control}
              name="deal_id"
              render={({ field }) => (
                <EntityPicker
                  {...aria}
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No deal"
                  searchPlaceholder="Search deals"
                  options={(deals.data ?? []).map((d) => ({ id: d.id, name: d.name, hint: d.organization?.name }))}
                />
              )}
            />
          )}
        </Field>
      </div>
      <div className="grid grid-cols-2 items-end gap-4">
        <Field label="Follow-up date" hint="Leave empty for no follow-up.">
          <Input type="date" {...form.register("follow_up_date")} />
        </Field>
        <label className="flex h-10 items-center gap-2.5 font-medium">
          <input type="checkbox" className="size-4 accent-[var(--green-text)]" disabled={!followUpDate} {...form.register("follow_up_done")} />
          Done
        </label>
      </div>
    </RecordDialog>
  );
}
