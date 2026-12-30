import { Clock } from "lucide-react";

import { formatLate } from "@/lib/format";
import { cn } from "@/lib/cn";

interface LateBadgeProps {
  days: number;
  /** A pill by default; a plain line where the surroundings are already tinted, as on a late card. */
  variant?: "pill" | "line";
  className?: string;
}

/** Marks an open deal past its close date: a clock, the word Late, and how many days. */
export function LateBadge({ days, variant = "pill", className }: LateBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-semibold whitespace-nowrap text-raspberry-text",
        variant === "pill" ? "h-6 rounded-full bg-raspberry-tint px-2.5 text-[12.5px]" : "text-[12.5px]",
        className,
      )}
    >
      <Clock size={14} aria-hidden="true" />
      {formatLate(days)}
    </span>
  );
}
