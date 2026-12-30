import type { HTMLAttributes } from "react";

import { cn } from "@/lib/cn";
import { formatDollars } from "@/lib/format";

interface AmountProps extends HTMLAttributes<HTMLSpanElement> {
  value: number;
  /** The small "USD": its size and spacing differ between the headline, the column head and a card. */
  unitClassName?: string;
}

/** `$72,500 USD` with the pipeline's own sizes: the figure in mono, a small sans "USD" beside it. */
export function Amount({ value, className, unitClassName, ...rest }: AmountProps) {
  return (
    <span className={cn("font-mono font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums", className)} {...rest}>
      {formatDollars(value)}
      <small className={cn("font-sans font-medium tracking-normal text-muted", unitClassName)}> USD</small>
    </span>
  );
}
