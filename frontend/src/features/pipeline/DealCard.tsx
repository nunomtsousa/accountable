import { CircleCheck } from "lucide-react";
import type { HTMLAttributes, Ref } from "react";
import { Link } from "react-router";

import type { Deal } from "@/api/types";
import { LateBadge } from "@/features/deals/LateBadge";
import { STAGE_STYLE } from "@/features/deals/stages";
import { cn } from "@/lib/cn";
import { formatDateShort, formatMoney } from "@/lib/format";
import { Amount } from "@/features/pipeline/Amount";
import { ProbabilityBar } from "@/features/pipeline/ProbabilityBar";

export interface DealCardProps extends HTMLAttributes<HTMLElement> {
  deal: Deal;
  /** Lifted and following the pointer or the arrow keys. */
  dragging?: boolean;
  ref?: Ref<HTMLElement>;
}

/** The accessible name of a card: what a screen reader says when it gets focus. */
export function cardLabel(deal: Deal): string {
  return `${deal.name}, ${formatMoney(deal.value)}, ${STAGE_STYLE[deal.stage].label}`;
}

/**
 * A deal on the board: value first, the name (linking to the deal), organization and main contact,
 * the probability bar with the probability and close date beneath, and the late line. A late card is
 * tinted, with darker secondary text so it stays readable on the tint.
 */
export function DealCard({ deal, dragging = false, className, ref, ...rest }: DealCardProps) {
  const late = deal.is_late;
  const won = deal.stage === "won";
  const lost = deal.stage === "lost";
  return (
    <article
      ref={ref}
      aria-label={cardLabel(deal)}
      data-late={late || undefined}
      className={cn(
        "mb-2.5 grid gap-[3px] rounded-[14px] px-3.5 pt-3.5 pb-3 outline-offset-2",
        late ? "bg-raspberry-tint [--muted:var(--late-muted)]" : "bg-panel",
        dragging && "rotate-[1.5deg] shadow-lift",
        className,
      )}
      {...rest}
    >
      <Amount value={deal.value} className={cn("text-[17px] leading-[normal]", lost && "text-muted")} unitClassName="text-[11px]" />
      <Link
        to={`/deals/${deal.id}`}
        className={cn("mt-1 line-clamp-2 text-[14.5px] leading-[1.3] font-semibold underline-offset-2 hover:underline", lost && "text-muted")}
      >
        {won && <CircleCheck size={15} aria-hidden="true" className="mr-[5px] inline-block align-[-2px] text-green-text" />}
        {deal.name}
      </Link>
      <Line value={deal.organization?.name} missing="No organization" />
      <Line value={deal.main_contact?.name} missing="No main contact" />
      <ProbabilityBar
        probability={deal.probability}
        fill={STAGE_STYLE[deal.stage].fill}
        track={late ? "bg-white/70" : undefined}
        className="mt-2.5"
      />
      <div className={cn("mono mt-1.5 flex justify-between text-xs font-medium", late ? "text-raspberry-text" : "text-muted")}>
        <b className="font-semibold text-midnight" title="Probability of close" aria-hidden="true">
          {deal.probability}%
        </b>
        <span>{deal.close_date ? formatDateShort(deal.close_date) : "No close date"}</span>
      </div>
      {late && <LateBadge days={deal.days_late} variant="line" className="mt-1.5" />}
    </article>
  );
}

function Line({ value, missing }: { value: string | undefined; missing: string }) {
  return <div className="truncate text-[12.5px] text-muted">{value ?? <i>{missing}</i>}</div>;
}
