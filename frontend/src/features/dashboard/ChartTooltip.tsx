import type { TooltipContentProps } from "recharts";

import type { MonthPoint } from "@/features/dashboard/dashboardData";
import { formatMoney, plural } from "@/lib/format";

/** The charts' tooltip: Midnight with Sea Mist text, the month and what was won in it. */
export function ChartTooltip({ active, payload }: TooltipContentProps) {
  const point = active ? (payload?.[0]?.payload as MonthPoint | undefined) : undefined;
  if (!point) return null;
  return (
    <div className="rounded-[10px] bg-midnight px-3 py-2 text-[13px] leading-snug text-sea-mist shadow-float">
      <strong className="block font-semibold text-white">{point.long}</strong>
      <span className="font-mono">{formatMoney(point.revenue)}</span>, {plural(point.deals, "deal")} won
    </div>
  );
}

export const AXIS_TICK = { fill: "var(--muted)", fontSize: 12, fontFamily: "JetBrains Mono, ui-monospace, monospace" };
export const MONTH_TICK = { fill: "var(--muted)", fontSize: 12.5, fontFamily: "Instrument Sans, system-ui, sans-serif" };
