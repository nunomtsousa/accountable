import { cn } from "@/lib/cn";

interface ProbabilityBarProps {
  probability: number;
  /** The stage colour. */
  fill: string;
  className?: string;
  /** The track behind the fill. A late card's track is lighter. */
  track?: string;
}

/** A thin bar showing a deal's probability of close, in its stage colour. */
export function ProbabilityBar({ probability, fill, className, track = "bg-well" }: ProbabilityBarProps) {
  const width = Math.max(0, Math.min(100, probability));
  return (
    <div role="img" aria-label={`${Math.round(width)}% probability of close`} className={cn("h-[5px] overflow-hidden rounded", track, className)}>
      <i className="block h-full rounded" style={{ width: `${width}%`, background: fill }} />
    </div>
  );
}
