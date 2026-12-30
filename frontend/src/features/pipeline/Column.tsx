import { Draggable, Droppable } from "@hello-pangea/dnd";
import { Plus } from "lucide-react";
import { memo } from "react";

import type { Deal } from "@/api/types";
import { STAGE_STYLE, type Stage } from "@/features/deals/stages";
import { formatMoney } from "@/lib/format";
import { Amount } from "@/features/pipeline/Amount";
import { DealCard } from "@/features/pipeline/DealCard";
import { DropSlot, type SlotPlace } from "@/features/pipeline/DropSlot";
import type { Share, Totals } from "@/features/pipeline/move";
import { ShareBar } from "@/features/pipeline/ShareBar";

interface ColumnProps {
  stage: Stage;
  deals: Deal[];
  totals: Totals;
  /** Open columns only. */
  share?: Share;
  /** Where the lifted card will land, when it is over this column. */
  slot: SlotPlace | null;
  onAdd: (stage: Stage) => void;
}

/** One stage: its head with the figures, an Add deal button, and the cards, which scroll on their own. */
export function Column({ stage, deals, totals, share, slot, onAdd }: ColumnProps) {
  const style = STAGE_STYLE[stage];
  const titleId = `lane-${stage}`;
  return (
    <section aria-labelledby={titleId} data-stage={stage} className="flex min-h-0 min-w-0 flex-col">
      <div className="flex-none">
        <div className="flex items-center gap-[9px] text-[15px] font-semibold">
          <i className="block size-[11px] shrink-0 rounded-full" style={{ background: style.fill }} aria-hidden="true" />
          <h2 id={titleId} className="truncate">
            {style.label}
          </h2>
          <span className="mono ml-auto text-[12.5px] font-medium text-muted" data-part="count">
            {totals.count}
            <span className="sr-only">{totals.count === 1 ? " deal" : " deals"}</span>
          </span>
        </div>
        <Amount value={totals.value} className="mt-3 block text-lg leading-[normal]" unitClassName="text-[11px]" data-part="value" />
        <p className="mt-0.5 truncate text-[12.5px] text-muted" data-part="expected">
          Expected {formatMoney(totals.expected)}
        </p>
        {share ? <ShareBar share={share.share} percent={share.percent} fill={style.fill} /> : <div className="mt-3 h-[5px]" aria-hidden="true" />}
        <button
          type="button"
          onClick={() => onAdd(stage)}
          className="mt-4 mb-3 flex h-[38px] w-full flex-none items-center justify-center gap-1.5 rounded-xl bg-well text-[13.5px] font-semibold transition-colors hover:bg-midnight-tint"
        >
          <Plus size={16} aria-hidden="true" />
          Add deal
        </button>
      </div>
      <Droppable droppableId={stage}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            data-part="cards"
            className="relative min-h-0 flex-1 overflow-y-auto px-px pt-0.5 pb-1.5 [scrollbar-color:#B9C8CD_transparent] [scrollbar-width:thin]"
          >
            <Cards deals={deals} />
            {provided.placeholder}
            {slot && <DropSlot top={slot.top} height={slot.height} />}
            {deals.length === 0 && !snapshot.isDraggingOver && (
              <p className="pointer-events-none absolute inset-x-1 top-2 text-center text-[13px] text-muted">No deals in {style.label} yet.</p>
            )}
          </div>
        )}
      </Droppable>
    </section>
  );
}

/** The cards, kept apart so a drag that only moves the slot doesn't redraw them. */
const Cards = memo(function Cards({ deals }: { deals: Deal[] }) {
  return deals.map((deal, index) => (
    <Draggable key={deal.id} draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => {
        // The library calls a handle a button; a card holds a link, and a button can't, so it stays an article.
        const { role: _role, ...handle } = provided.dragHandleProps ?? {};
        return (
          <DealCard
            deal={deal}
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...handle}
            dragging={snapshot.isDragging && !snapshot.isDropAnimating}
            data-dropping={snapshot.isDropAnimating || undefined}
          />
        );
      }}
    </Draggable>
  ));
});
