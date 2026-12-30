import type { ReactNode } from "react";

export interface DetailItem {
  label: string;
  value: ReactNode;
}

/** A panel of label and value pairs, for the Details side of a record's page. */
export function DetailList({ title, items }: { title: string; items: DetailItem[] }) {
  return (
    <section className="rounded-panel bg-panel p-6" aria-label={title}>
      <h2 className="mb-4 text-xl leading-tight font-semibold tracking-tight">{title}</h2>
      <dl className="grid gap-4">
        {items.map((item) => (
          <div key={item.label} className="grid grid-cols-[124px_minmax(0,1fr)] items-baseline gap-3">
            <dt className="text-[13px] text-muted">{item.label}</dt>
            <dd className="min-w-0 break-words">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
