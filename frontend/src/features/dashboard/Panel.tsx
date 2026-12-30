import { useId, type ReactNode } from "react";

import { cn } from "@/lib/cn";

interface PanelProps {
  title: string;
  subtitle?: ReactNode;
  /** Beside the title, on the right: a count chip. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A white dashboard panel, named by its title so screen readers can jump to it. */
export function Panel({ title, subtitle, aside, className, children }: PanelProps) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("min-w-0 rounded-panel bg-panel p-6", className)}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id} className="text-xl leading-tight font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-[13.5px] text-muted">{subtitle}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
