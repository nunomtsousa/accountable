import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/cn";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** The accessible name, also shown as a tooltip. */
  label: string;
  icon: ReactNode;
  tone?: "neutral" | "danger";
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, icon, tone = "neutral", className, type = "button", ref, ...rest }: IconButtonProps) {
  return (
    <Tooltip label={label}>
      <button
        ref={ref}
        type={type}
        aria-label={label}
        className={cn(
          "inline-grid size-9 place-items-center rounded-control text-muted transition-colors hover:bg-well disabled:opacity-50",
          tone === "danger" ? "hover:text-raspberry-text" : "hover:text-midnight",
          className,
        )}
        {...rest}
      >
        {icon}
      </button>
    </Tooltip>
  );
}
