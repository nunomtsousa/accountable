import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useMeta } from "@/api/meta";
import type { Deal } from "@/api/types";
import { EntityPicker } from "@/components/EntityPicker";
import { RecordDialog } from "@/components/RecordDialog";
import { Field } from "@/components/ui/Field";
import { Input, Select } from "@/components/ui/Input";
import { notify } from "@/components/ui/Toaster";
import { useContacts } from "@/features/contacts/queries";
import { useCreateDeal, useUpdateDeal } from "@/features/deals/queries";
import { useOrganizations } from "@/features/organizations/queries";
import { STAGE_STYLE } from "@/features/deals/stages";
import { changedFields, showApiError, textOrNull } from "@/lib/forms";

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
type StageKey = (typeof STAGES)[number];

const schema = z.object({
  name: z.string().trim().min(1, "Enter the deal’s name"),
  organization_id: z.number().nullable(),
  main_contact_id: z.number().nullable(),
  stage: z.enum(STAGES),
  value: z.string().refine((v) => /^\d+$/.test(v.trim()), "Enter whole dollars, 0 or more"),
  probability: z
    .string()
    .refine((v) => v.trim() === "" || (/^\d+$/.test(v.trim()) && Number(v) >= 0 && Number(v) <= 100), "Enter a whole number from 0 to 100"),
  close_date: z.string(),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "organization_id", "main_contact_id", "stage", "value", "probability", "close_date"] as const;

interface Props {
  deal?: Deal | null;
  /** Pre-fills the stage when adding from a pipeline column. */
  stage?: StageKey;
  organizationId?: number;
  mainContactId?: number;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}

function initialValues(
  deal: Deal | null | undefined,
  stage: StageKey | undefined,
  organizationId: number | undefined,
  mainContactId: number | undefined,
  defaults: Record<string, number>,
): Values {
  if (deal) {
    return {
      name: deal.name,
      organization_id: deal.organization?.id ?? null,
      main_contact_id: deal.main_contact?.id ?? null,
      stage: deal.stage as StageKey,
      value: String(deal.value),
      probability: String(deal.probability),
      close_date: deal.close_date ?? "",
    };
  }
  const chosen = stage ?? "new";
  return {
    name: "",
    organization_id: organizationId ?? null,
    main_contact_id: mainContactId ?? null,
    stage: chosen,
    value: "0",
    probability: String(defaults[chosen] ?? 10),
    close_date: "",
  };
}

/** Picking a stage fills in its usual probability, and for Won or Lost today as the close date. The person may change either. */
export function DealFormDialog({ deal, stage, organizationId, mainContactId, onClose, onSaved }: Props) {
  const meta = useMeta();
  const defaults = Object.fromEntries((meta.data?.stages ?? []).map((s) => [s.key, s.default_probability]));
  const todayIso = meta.data?.today ?? new Date().toISOString().slice(0, 10);
  const initial = initialValues(deal, stage, organizationId, mainContactId, defaults);
  if (!deal && (initial.stage === "won" || initial.stage === "lost")) initial.close_date = todayIso;

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  const organizations = useOrganizations();
  const contacts = useContacts();
  const create = useCreateDeal();
  const update = useUpdateDeal();
  const [serverError, setServerError] = useState<string | null>(null);
  const { errors } = form.formState;

  function pickStage(next: StageKey, setValue: (name: "probability" | "close_date", value: string) => void) {
    setValue("probability", String(defaults[next] ?? 0));
    if (next === "won" || next === "lost") setValue("close_date", todayIso);
  }

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    const value = Number(values.value);
    const probability = values.probability.trim() === "" ? null : Number(values.probability);
    const close = textOrNull(values.close_date);
    try {
      if (deal) {
        // Only what changed is sent. A probability or close date that the stage change filled in is changed too, so it is what is saved.
        const current = { ...values, value: values.value.trim(), probability: values.probability.trim() };
        const changes = changedFields(initial, current);
        const body: Record<string, unknown> = {};
        for (const [key, raw] of Object.entries(changes)) {
          if (key === "name") body[key] = String(raw).trim();
          else if (key === "value") body[key] = Number(raw);
          else if (key === "probability") body[key] = raw === "" ? null : Number(raw);
          else if (key === "close_date") body[key] = textOrNull(String(raw));
          else body[key] = raw;
        }
        const saved = Object.keys(body).length > 0 ? await update.mutateAsync({ id: deal.id, changes: body }) : deal;
        notify.success("Deal saved");
        onSaved?.(saved);
      } else {
        const saved = await create.mutateAsync({
          name: values.name.trim(),
          organization_id: values.organization_id,
          main_contact_id: values.main_contact_id,
          stage: values.stage,
          value,
          probability,
          close_date: close,
        });
        notify.success("Deal added");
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
      title={deal ? "Edit deal" : "Add deal"}
      submitLabel="Save deal"
      onSubmit={submit}
      isSubmitting={create.isPending || update.isPending}
      error={serverError}
      width="lg"
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name" required error={errors.name?.message} className="col-span-2">
          <Input {...form.register("name")} autoComplete="off" />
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
        <Field label="Main contact" error={errors.main_contact_id?.message}>
          {(aria) => (
            <Controller
              control={form.control}
              name="main_contact_id"
              render={({ field }) => (
                <EntityPicker
                  {...aria}
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No main contact"
                  searchPlaceholder="Search contacts"
                  options={(contacts.data ?? []).map((c) => ({ id: c.id, name: c.name, hint: c.organization?.name }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Stage" required error={errors.stage?.message}>
          {(aria) => (
            <Controller
              control={form.control}
              name="stage"
              render={({ field }) => (
                <Select
                  {...aria}
                  name={field.name}
                  value={field.value}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onChange={(event) => {
                    const next = event.target.value as StageKey;
                    field.onChange(next);
                    pickStage(next, (name, value) => form.setValue(name, value, { shouldDirty: true }));
                  }}
                >
                  {STAGES.map((key) => (
                    <option key={key} value={key}>
                      {STAGE_STYLE[key].label}
                    </option>
                  ))}
                </Select>
              )}
            />
          )}
        </Field>
        <Field label="Value" required error={errors.value?.message} hint="Whole US dollars.">
          {(aria) => (
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true">
                $
              </span>
              <Input {...aria} inputMode="numeric" className="pr-14 pl-7 mono" {...form.register("value")} />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-muted" aria-hidden="true">
                USD
              </span>
            </div>
          )}
        </Field>
        <Field label="Probability" error={errors.probability?.message} hint="Filled in from the stage. Change it if you know better.">
          {(aria) => (
            <div className="relative">
              <Input {...aria} inputMode="numeric" className="pr-9 mono" {...form.register("probability")} />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden="true">
                %
              </span>
            </div>
          )}
        </Field>
        <Field label="Close date" error={errors.close_date?.message} hint="Expected while open. Set to today when won or lost.">
          <Input type="date" {...form.register("close_date")} />
        </Field>
      </div>
    </RecordDialog>
  );
}
