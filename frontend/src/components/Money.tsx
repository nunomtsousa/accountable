import { cn } from "@/lib/cn";
import { formatDollars } from "@/lib/format";

interface MoneyProps {
  value: number;
  className?: string;
  /** Classes for the small "USD", for example a lighter colour on a dark panel. */
  unitClassName?: string;
}

/** `$25,000 USD`: the amount in mono type, the currency small beside it. */
export function Money({ value, className, unitClassName }: MoneyProps) {
  return (
    <span className={cn("mono whitespace-nowrap", className)}>
      {formatDollars(value)} <small className={cn("font-sans text-[0.72em] font-medium tracking-normal text-muted", unitClassName)}>USD</small>
    </span>
  );
}
