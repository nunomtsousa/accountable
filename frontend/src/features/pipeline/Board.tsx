import { DragDropContext, type DragStart, type DragUpdate, type DraggableLocation, type DropResult, type ResponderProvided } from "@hello-pangea/dnd";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { Deal } from "@/api/types";
import { STAGES, type Stage } from "@/features/deals/stages";
import { cn } from "@/lib/cn";
import { USAGE_INSTRUCTIONS, dropMessage, liftMessage, overMessage } from "@/features/pipeline/announcements";
import { Column } from "@/features/pipeline/Column";
import type { SlotPlace } from "@/features/pipeline/DropSlot";
import { boardOf, columnTotals, columnsOf, shareOfOpen, type Board as BoardIds, type MoveRules } from "@/features/pipeline/move";
import { useMoveDeal } from "@/features/pipeline/useMoveDeal";
import "@/features/pipeline/pipeline.css";

/** Four open columns at 208 px, Won and Lost at 176 px, and the gaps: below this the board scrolls sideways. */
const NARROWEST = 4 * 208 + 2 * 176 + 5 * 16;

interface BoardProps {
  deals: Deal[];
  rules: MoveRules;
  onAdd: (stage: Stage) => void;
}

/** The six columns, with drag and drop by mouse or keyboard (P-3, P-7, P-9). */
export function Board({ deals, rules, onAdd }: BoardProps) {
  const move = useMoveDeal(rules);
  const columns = useMemo(() => columnsOf(deals), [deals]);
  const totals = useMemo(() => columnTotals(deals), [deals]);
  const shares = useMemo(() => shareOfOpen(totals), [totals]);
  const [slot, setSlot] = useState<(SlotPlace & { stage: Stage }) | null>(null);
  const lifted = useRef<{ board: BoardIds; names: Map<number, string> } | null>(null);

  // The slot sits in the gap the library opens: below the cards before it, at the lifted card's height.
  const measure = useCallback((place: DraggableLocation | null, draggableId: string) => {
    const stage = place?.droppableId as Stage | undefined;
    const list = stage ? document.querySelector<HTMLElement>(`[data-rfd-droppable-id="${stage}"]`) : null;
    const card = document.querySelector<HTMLElement>(`[data-rfd-draggable-id="${draggableId}"]`);
    if (!place || !stage || !list || !card) return setSlot(null);
    const others = [...list.children].filter(
      (child): child is HTMLElement => child instanceof HTMLElement && child.dataset.rfdDraggableId !== undefined && child.dataset.rfdDraggableId !== draggableId,
    );
    let top = parseFloat(getComputedStyle(list).paddingTop) || 0;
    for (const other of others.slice(0, place.index)) top += other.offsetHeight + (parseFloat(getComputedStyle(other).marginBottom) || 0);
    setSlot({ stage, top, height: card.offsetHeight });
  }, []);

  const name = (id: number) => lifted.current?.names.get(id) ?? "The card";

  const onDragStart = (start: DragStart, provided: ResponderProvided) => {
    lifted.current = { board: boardOf(deals), names: new Map(deals.map((d) => [d.id, d.name])) };
    provided.announce(liftMessage(start, lifted.current.board, name));
    measure(start.source, start.draggableId);
  };

  const onDragUpdate = (update: DragUpdate, provided: ResponderProvided) => {
    if (lifted.current) provided.announce(overMessage(update, lifted.current.board, name));
    measure(update.destination, update.draggableId);
  };

  const onDragEnd = (result: DropResult, provided: ResponderProvided) => {
    if (lifted.current) provided.announce(dropMessage(result, lifted.current.board, name));
    lifted.current = null;
    setSlot(null);
    if (result.reason !== "DROP" || !result.destination) return;
    move({ id: Number(result.draggableId), stage: result.destination.droppableId as Stage, index: result.destination.index });
  };

  // Sideways scrolling only when the columns can't fit: a second scroll container upsets the drag library.
  const lanes = useRef<HTMLDivElement>(null);
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const element = lanes.current;
    if (!element) return;
    const check = () => setTight(element.clientWidth < NARROWEST);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <DragDropContext onDragStart={onDragStart} onDragUpdate={onDragUpdate} onDragEnd={onDragEnd} dragHandleUsageInstructions={USAGE_INSTRUCTIONS}>
      <div
        ref={lanes}
        data-part="lanes"
        className={cn(
          "relative grid min-h-0 flex-1 grid-cols-[repeat(4,minmax(208px,1fr))_repeat(2,minmax(176px,0.82fr))] grid-rows-[minmax(0,1fr)] gap-4",
          tight && "overflow-x-auto",
        )}
      >
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            deals={columns[stage]}
            totals={totals[stage]}
            share={shares[stage]}
            slot={slot?.stage === stage ? slot : null}
            onAdd={onAdd}
          />
        ))}
      </div>
    </DragDropContext>
  );
}
