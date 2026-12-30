import { FileText, Mail, Phone } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { EntityPicker } from "@/components/EntityPicker";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Segmented } from "@/components/ui/Segmented";
import { notify } from "@/components/ui/Toaster";
import { fromLocalInput, nowLocalInput } from "@/features/activities/dates";
import { useCreateActivity } from "@/features/activities/queries";
import { useContacts } from "@/features/contacts/queries";
import { useDeals } from "@/features/deals/queries";
import { showApiError, textOrNull } from "@/lib/forms";

type Kind = "note" | "call" | "email";

interface Values {
  type: Kind;
  description: string;
  occurred_at: string;
  follow_up_date: string;
  other_id: number | null;
}

const FIELDS = ["type", "description", "occurred_at", "follow_up_date"] as const;

interface ActivityFormProps {
  /** Logged from a contact it belongs to that contact; from a deal, to that deal. */
  from: { kind: "contact" | "deal"; id: number };
}

/** The "Log an activity" panel on a contact's or deal's page. */
export function ActivityForm({ from }: ActivityFormProps) {
  const create = useCreateActivity();
  const contacts = useContacts();
  const deals = useDeals();
  const [startedAt, setStartedAt] = useState(nowLocalInput);
  const form = useForm<Values>({ defaultValues: { type: "note", description: "", occurred_at: startedAt, follow_up_date: "", other_id: null } });
  const [serverError, setServerError] = useState<string | null>(null);
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    if (!values.description.trim()) {
      form.setError("description", { message: "Enter what happened" });
      return;
    }
    try {
      await create.mutateAsync({
        type: values.type,
        description: values.description.trim(),
        // An untouched "when" means now, which the server fills in.
        ...(values.occurred_at !== startedAt ? { occurred_at: fromLocalInput(values.occurred_at) } : {}),
        contact_id: from.kind === "contact" ? from.id : values.other_id,
        deal_id: from.kind === "deal" ? from.id : values.other_id,
        follow_up_date: textOrNull(values.follow_up_date),
      });
      notify.success("Activity logged");
      const next = nowLocalInput();
      setStartedAt(next);
      form.reset({ type: values.type, description: "", occurred_at: next, follow_up_date: "", other_id: null });
    } catch (error) {
      setServerError(showApiError(error, form.setError, FIELDS));
    }
  });

  const otherIsDeal = from.kind === "contact";

  return (
    <section className="rounded-panel bg-panel p-6" aria-labelledby="log-activity">
      <h2 id="log-activity" className="text-xl leading-tight font-semibold tracking-tight">
        Log an activity
      </h2>
      <form onSubmit={submit} noValidate className="mt-4 grid gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <Segmented<Kind>
                legend="Type"
                name={`activity-type-${from.kind}`}
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: "note", text: "Note", label: <><FileText size={16} aria-hidden="true" />Note</> },
                  { value: "call", text: "Call", label: <><Phone size={16} aria-hidden="true" />Call</> },
                  { value: "email", text: "Email", label: <><Mail size={16} aria-hidden="true" />Email</> },
                ]}
              />
            )}
          />
        </div>
        <Field label="What happened" required error={errors.description?.message}>
          <Textarea rows={3} {...form.register("description")} />
        </Field>
        <div className="grid grid-cols-3 gap-4">
          <Field label="When" error={errors.occurred_at?.message}>
            <Input type="datetime-local" {...form.register("occurred_at")} />
          </Field>
          <Field label="Follow-up date" error={errors.follow_up_date?.message}>
            <Input type="date" {...form.register("follow_up_date")} />
          </Field>
          <Field label={otherIsDeal ? "Deal (optional)" : "Contact (optional)"}>
            {(aria) => (
              <Controller
                control={form.control}
                name="other_id"
                render={({ field }) => (
                  <EntityPicker
                    {...aria}
                    value={field.value}
                    onChange={field.onChange}
                    noneLabel={otherIsDeal ? "No deal" : "No contact"}
                    searchPlaceholder={otherIsDeal ? "Search deals" : "Search contacts"}
                    options={
                      otherIsDeal
                        ? (deals.data ?? []).map((d) => ({ id: d.id, name: d.name, hint: d.organization?.name }))
                        : (contacts.data ?? []).map((c) => ({ id: c.id, name: c.name, hint: c.organization?.name }))
                    }
                  />
                )}
              />
            )}
          </Field>
        </div>
        {serverError && (
          <p role="alert" className="rounded-control bg-raspberry-tint px-3 py-2.5 text-sm font-medium text-raspberry-text">
            {serverError}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Logging…" : "Log activity"}
          </Button>
        </div>
      </form>
    </section>
  );
}
