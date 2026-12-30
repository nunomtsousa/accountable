import type { ReactNode } from "react";

import { Panel } from "@/features/dashboard/Panel";

interface ChartPanelProps {
  title: string;
  subtitle: string;
  /** What the chart shows, month by month, for screen readers. */
  summary: string;
  className?: string;
  children: ReactNode;
}

export function ChartPanel({ title, subtitle, summary, className, children }: ChartPanelProps) {
  return (
    <Panel title={title} subtitle={subtitle} className={className}>
      <div className="h-[300px]" aria-hidden="true">
        {children}
      </div>
      <p className="sr-only">{summary}</p>
    </Panel>
  );
}
