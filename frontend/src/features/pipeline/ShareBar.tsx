interface ShareBarProps {
  /** Exact share from 0 to 1, for the width. */
  share: number;
  /** Whole percent, for the label. */
  percent: number;
  fill: string;
}

/** A column's share of the open pipeline value. */
export function ShareBar({ share, percent, fill }: ShareBarProps) {
  return (
    <div role="img" aria-label={`${percent}% of open pipeline value`} className="mt-3 h-[5px] overflow-hidden rounded bg-well">
      <i className="block h-full rounded" style={{ width: `${share * 100}%`, background: fill }} />
    </div>
  );
}
