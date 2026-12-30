import { Bar, BarChart, CartesianGrid, LabelList, Rectangle, Tooltip, XAxis, YAxis, type BarShapeProps } from "recharts";

import { AXIS_TICK, ChartTooltip, MONTH_TICK } from "@/features/dashboard/ChartTooltip";
import { niceAxis, type MonthPoint } from "@/features/dashboard/dashboardData";
import { useReducedMotion } from "@/features/dashboard/useReducedMotion";

/** One bar per month, marked so tests can count them; a month with nothing won draws no rectangle. */
function MonthBar(props: BarShapeProps) {
  const point = props.payload as MonthPoint;
  return (
    <g data-bar={point.month}>
      <Rectangle {...props} />
    </g>
  );
}

/** Deals won by month (D-3): Marigold bars with rounded tops and the count above each. */
export function DealsWonChart({ series }: { series: MonthPoint[] }) {
  const reduced = useReducedMotion();
  const axis = niceAxis(Math.max(0, ...series.map((p) => p.deals)), { headroom: 1.15, minTop: 4, integer: true });
  return (
    <BarChart
      data={series}
      responsive
      style={{ width: "100%", height: 300 }}
      margin={{ top: 28, right: 8, bottom: 4, left: 0 }}
      accessibilityLayer={false}
    >
      <CartesianGrid vertical={false} stroke="var(--divider)" />
      <XAxis dataKey="label" axisLine={false} tickLine={false} tick={MONTH_TICK} tickMargin={12} interval={0} />
      <YAxis domain={[0, axis.top]} ticks={axis.ticks} allowDecimals={false} axisLine={false} tickLine={false} tick={AXIS_TICK} width={36} tickMargin={8} />
      <Tooltip content={ChartTooltip} cursor={{ fill: "var(--page)" }} isAnimationActive={!reduced} />
      <Bar
        dataKey="deals"
        fill="var(--marigold)"
        radius={[7, 7, 0, 0]}
        maxBarSize={34}
        shape={MonthBar}
        isAnimationActive={!reduced}
        animationDuration={600}
      >
        <LabelList dataKey="deals" position="top" offset={8} fill="var(--midnight)" fontSize={12} fontWeight={500} fontFamily={AXIS_TICK.fontFamily} />
      </Bar>
    </BarChart>
  );
}
