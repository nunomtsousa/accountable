import { useId, type ReactNode } from "react";

import type { DashboardData } from "@/api/types";
import { heroFigures, stageBar, stageBarLabel } from "@/features/dashboard/dashboardData";
import { cn } from "@/lib/cn";
import { formatDollars, plural } from "@/lib/format";

/** `$755,000 USD` on the Midnight panel: the amount in mono, the currency small and in Sea Mist. */
function Amount({ value, small = false }: { value: number; small?: boolean }) {
  return (
    <>
      <span className="font-mono tabular-nums">{formatDollars(value)}</span>
      <small className={cn("ml-0.5 font-sans font-medium tracking-normal text-sea-mist", small ? "text-[11px]" : "text-[13px]")}>{" USD"}</small>
    </>
  );
}

function Figure({ label, size, children, note }: { label: string; size: "big" | "mid"; children: ReactNode; note?: string }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <dt id={id} className="text-[13.5px] font-medium text-sea-mist">
        {label}
      </dt>
      <dd
        aria-labelledby={id}
        className={cn(
          "m-0 mt-3.5 leading-none font-semibold whitespace-nowrap",
          size === "big" ? "text-[clamp(46px,4vw,62px)] tracking-[-0.045em]" : "text-[30px] tracking-[-0.03em]",
        )}
      >
        {children}
      </dd>
      {note && <dd className="m-0 mt-2.5 text-[13px] text-sea-mist">{note}</dd>}
    </div>
  );
}

interface StageHeroProps {
  kpis: DashboardData["kpis"];
  openByStage: DashboardData["open_by_stage"];
  months: number;
}

/** The one Midnight panel: the open pipeline, what was won in the range, and the open pipeline by stage (D-2, D-9). */
export function StageHero({ kpis, openByStage, months }: StageHeroProps) {
  const figures = heroFigures(kpis, months);
  const segments = stageBar(openByStage);
  const filled = segments.filter((segment) => segment.value > 0);

  return (
    <section aria-label="Headline figures" className="rounded-panel bg-midnight px-[30px] pt-7 pb-[26px] text-white">
      <dl className="m-0 grid grid-cols-[1.6fr_1fr_1fr_0.8fr] items-end gap-7">
        <Figure label="Open pipeline" size="big" note={figures.openLine}>
          <Amount value={figures.openValue} />
        </Figure>
        <Figure label="Expected revenue" size="mid">
          <Amount value={figures.expected} />
        </Figure>
        <Figure label={figures.revenueLabel} size="mid">
          <Amount value={figures.revenueWon} />
        </Figure>
        <Figure label={figures.dealsLabel} size="mid">
          <span className="font-mono tabular-nums">{figures.dealsWon}</span>
        </Figure>
      </dl>

      <div role="img" aria-label={stageBarLabel(segments)} className="mt-[30px] flex h-[18px] gap-[3px]">
        {filled.length === 0 ? (
          <i className="block flex-1 rounded-[5px] bg-white/10" />
        ) : (
          filled.map((segment) => (
            <i
              key={segment.stage}
              data-stage={segment.stage}
              className="block min-w-1.5 rounded-[5px]"
              style={{ flex: `${segment.share} 1 0`, background: segment.fill }}
            />
          ))
        )}
      </div>

      <ul aria-label="Open pipeline by stage" className="m-0 mt-3.5 grid list-none grid-cols-4 gap-4 p-0">
        {segments.map((segment) => (
          <li key={segment.stage} className="text-[13px] text-sea-mist">
            <span className="flex items-center">
              <i className="mr-[7px] inline-block size-[9px] rounded-full" style={{ background: segment.fill }} aria-hidden="true" />
              {segment.label}
            </span>
            <b className="mt-[3px] block text-base leading-[normal] font-semibold tracking-[-0.02em] whitespace-nowrap text-white">
              <Amount value={segment.value} small />
            </b>
            <span>{plural(segment.count, "deal")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
