import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";

interface ChipProps {
  children: ReactNode;
  /** Text colour and background, as CSS values or variables. */
  color: string;
  background: string;
  /** A coloured dot before the label. */
  dot?: string;
  shape?: "pill" | "tag";
  className?: string;
}

export function Chip({ children, color, background, dot, shape = "pill", className }: ChipProps) {
  const style: CSSProperties = { color, background };
  return (
    <span
      style={style}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 px-2.5 text-[12.5px] font-semibold whitespace-nowrap",
        shape === "pill" ? "rounded-full" : "rounded-[5px]",
        className,
      )}
    >
      {dot && <i className="block size-2 rounded-full" style={{ background: dot }} aria-hidden="true" />}
      {children}
    </span>
  );
}
