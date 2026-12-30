import type { ReactNode } from "react";

interface RecordHeaderProps {
  title: ReactNode;
  /** Chips and short facts under the name. */
  meta?: ReactNode;
  /** Edit and Delete. */
  actions?: ReactNode;
}

/** The panel across the top of a record's page: its name, a line of facts, and its actions. */
export function RecordHeader({ title, meta, actions }: RecordHeaderProps) {
  return (
    <section className="flex flex-wrap items-start justify-between gap-4 rounded-panel bg-panel p-6">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{title}</h1>
        {meta && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </section>
  );
}
