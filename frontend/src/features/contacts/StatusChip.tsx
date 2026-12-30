import { Chip } from "@/components/ui/Chip";

export type ContactStatus = "lead" | "qualified" | "customer";

const STATUS_STYLE: Record<ContactStatus, { label: string; text: string; tint: string }> = {
  lead: { label: "Lead", text: "var(--cerulean-text)", tint: "var(--cerulean-tint)" },
  qualified: { label: "Qualified", text: "var(--marigold-text)", tint: "var(--marigold-tint)" },
  customer: { label: "Customer", text: "var(--green-text)", tint: "var(--green-tint)" },
};

export const STATUS_LABEL: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

/** Square-cornered, so it isn't mistaken for a stage chip. */
export function StatusChip({ status }: { status: ContactStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <Chip color={style.text} background={style.tint} shape="tag">
      {style.label}
    </Chip>
  );
}
