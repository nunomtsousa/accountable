export interface SlotPlace {
  /** From the top of the column's scrolling list, in px. */
  top: number;
  height: number;
}

/** Where a lifted card will land (P-9): a dashed Sea Green slot in the gap the other cards open for it. */
export function DropSlot({ top, height }: SlotPlace) {
  return (
    <div
      aria-hidden="true"
      data-drop-slot=""
      className="pointer-events-none absolute right-1 left-1 grid place-items-center rounded-[14px] border-2 border-dashed border-green-text bg-green-tint text-[13.5px] font-semibold text-green-text"
      style={{ top, height }}
    >
      Drop here
    </div>
  );
}
