/** What screen readers hear while a card is lifted, moved and dropped with the keyboard or the mouse (P-7). */
import type { DragStart, DragUpdate, DropResult } from "@hello-pangea/dnd";

import { STAGE_STYLE, type Stage } from "@/features/deals/stages";
import type { Board } from "@/features/pipeline/move";

export const USAGE_INSTRUCTIONS =
  "To move this card, press Space to lift it, use the arrow keys to move it within its column or to the next one, press Space again to drop it, or Escape to cancel.";

type Names = (id: number) => string;

function where(board: Board, stage: Stage, index: number, id: number): string {
  const size = board[stage].filter((other) => other !== id).length + 1;
  return `${STAGE_STYLE[stage].label}, position ${index + 1} of ${size}`;
}

export function liftMessage(start: DragStart, board: Board, name: Names): string {
  const id = Number(start.draggableId);
  return `Lifted ${name(id)}, in ${where(board, start.source.droppableId as Stage, start.source.index, id)}. Use the arrow keys to move it, Space to drop it, or Escape to cancel.`;
}

export function overMessage(update: DragUpdate, board: Board, name: Names): string {
  const id = Number(update.draggableId);
  if (!update.destination) return `${name(id)} is not over a column. Dropping it now leaves it where it was.`;
  return `${name(id)} is over ${where(board, update.destination.droppableId as Stage, update.destination.index, id)}.`;
}

export function dropMessage(result: DropResult, board: Board, name: Names): string {
  const id = Number(result.draggableId);
  const home = where(board, result.source.droppableId as Stage, result.source.index, id);
  if (result.reason === "CANCEL") return `Move cancelled. ${name(id)} is back in ${home}.`;
  const { destination, source } = result;
  if (!destination) return `${name(id)} was dropped outside a column, so it stays in ${home}.`;
  if (destination.droppableId === source.droppableId && destination.index === source.index) {
    return `${name(id)} was dropped where it started, in ${home}.`;
  }
  return `Moved ${name(id)} to ${where(board, destination.droppableId as Stage, destination.index, id)}.`;
}
