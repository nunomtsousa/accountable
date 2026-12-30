import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

interface SegmentedProps<T extends string | number> {
  /** Names the group for screen readers. */
  legend: string;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; /** Plain text for the accessible name, when the label has extra parts. */ text?: string }[];
  size?: "md" | "sm";
  className?: string;
}

/** A row of choices where one is on, built from real radio buttons so the arrow keys work. */
export function Segmented<T extends string | number>({ legend, name, value, onChange, options, size = "md", className }: SegmentedProps<T>) {
  return (
    <fieldset className={cn("m-0 inline-flex min-w-0 gap-0.5 rounded-xl bg-well p-1 border-0", className)}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="relative">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            aria-label={option.text}
            className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[9px] opacity-0"
          />
          <span
            className={cn(
              "pointer-events-none inline-flex items-center gap-2 rounded-[9px] px-4 font-medium text-muted transition-colors peer-hover:text-midnight peer-checked:bg-green peer-checked:font-semibold peer-checked:text-midnight peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cerulean-solid",
              size === "md" ? "h-[34px]" : "h-8 px-3 text-[13px]",
            )}
          >
            {option.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
