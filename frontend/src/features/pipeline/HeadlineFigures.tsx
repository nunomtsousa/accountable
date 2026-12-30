import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { Amount } from "@/features/pipeline/Amount";
import type { OpenTotals } from "@/features/pipeline/move";

/** The board's headline figures beside the title (P-2): open deals only. */
export function HeadlineFigures({ totals }: { totals: OpenTotals }) {
  return (
    <dl aria-label="Open pipeline figures" className="flex min-w-0 flex-wrap justify-end gap-x-11 gap-y-4">
      <Figure label="Open pipeline">
        <Amount value={totals.value} unitClassName="text-[12.5px]" />
      </Figure>
      <Figure label="Expected revenue">
        <Amount value={totals.expected} unitClassName="text-[12.5px]" />
      </Figure>
      <Figure label="Open deals">{totals.count}</Figure>
      <Figure label="Late" className="text-raspberry-text">
        {totals.late}
      </Figure>
    </dl>
  );
}

function Figure({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={cn("mt-1.5 font-mono text-[30px] leading-[1.1] font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums", className)}>
        {children}
      </dd>
    </div>
  );
}
