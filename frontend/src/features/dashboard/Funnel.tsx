import { Filter } from "lucide-react";

import type { DashboardData } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { bandPoints, funnelBands, winRate } from "@/features/dashboard/dashboardData";
import { Panel } from "@/features/dashboard/Panel";
import { StageChip } from "@/features/deals/StageChip";
import { cn } from "@/lib/cn";
import { formatMoney, plural } from "@/lib/format";

interface FunnelProps {
  funnel: DashboardData["funnel"];
  lost: DashboardData["lost"];
  className?: string;
}

/**
 * The value that reached each stage, every deal ever created (D-4), then the lost note and the win rate.
 * The bands grow to fill the panel, so it matches the follow-ups beside it with no gap above the win rate.
 */
export function Funnel({ funnel, lost, className }: FunnelProps) {
  const bands = funnelBands(funnel.steps);
  const rate = winRate(funnel);
  const empty = bands[0].count === 0;

  return (
    <Panel title="Sales funnel" subtitle="Value that reached each stage, all deals, in USD" className={cn("flex flex-col", className)}>
      {empty ? (
        <EmptyState icon={Filter} title="No deals yet">
          Add a deal and the funnel fills in as it moves through the stages.
        </EmptyState>
      ) : (
        <>
          <ol aria-label="Funnel steps" className="m-0 flex flex-1 list-none flex-col gap-1 p-0">
            {bands.map((band) => (
              <li
                key={band.stage}
                data-stage={band.stage}
                className="grid min-h-[68px] max-h-[116px] flex-1 grid-cols-[112px_minmax(0,1fr)_150px] items-center gap-3.5"
              >
                <p className="m-0 text-sm leading-tight font-semibold">
                  {band.label}
                  <span className="mono mt-0.5 block text-[13px] font-normal text-muted">{plural(band.count, "deal")}</span>
                </p>
                {/* Out of the flow, so the band's own shape doesn't set the panel's height; the row grows to fit the follow-ups beside it. */}
                <div className="relative self-stretch">
                  <svg viewBox="0 0 100 44" preserveAspectRatio="none" className="absolute inset-0 block size-full" aria-hidden="true">
                    <polygon points={bandPoints(band)} fill={band.fill} />
                  </svg>
                </div>
                <p className="m-0 text-right">
                  <span className="mono block text-[13.5px] font-semibold tracking-[-0.02em]">{formatMoney(band.value)}</span>
                  <span className="block text-xs text-muted">{band.shareText}</span>
                </p>
              </li>
            ))}
          </ol>
          <p className="m-0 mt-4 flex items-center gap-2.5 text-[13.5px] text-muted">
            <StageChip stage="lost" />
            <span>
              {lost.count === 0 ? (
                "No deals lost"
              ) : (
                <>
                  {plural(lost.count, "deal")} lost, <span className="mono">{formatMoney(lost.value)}</span>
                </>
              )}
            </span>
          </p>
        </>
      )}
      <div
        aria-label="Win rate"
        role="group"
        className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[18px] rounded-card bg-page px-[18px] py-4"
      >
        {rate.percent === null ? (
          <p className="col-span-2 m-0 text-[13.5px] text-muted">{rate.text}</p>
        ) : (
          <>
            <span className="mono text-[30px] leading-none font-semibold tracking-[-0.03em]">{rate.percent}%</span>
            <p className="m-0 text-[13.5px] leading-snug text-muted">
              <b className="font-semibold text-midnight">Win rate</b> {rate.text}
            </p>
          </>
        )}
      </div>
    </Panel>
  );
}
