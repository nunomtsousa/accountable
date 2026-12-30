import { Area, AreaChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis, type DotItemDotProps } from "recharts";

import { AXIS_TICK, ChartTooltip, MONTH_TICK } from "@/features/dashboard/ChartTooltip";
import { niceAxis, type MonthPoint } from "@/features/dashboard/dashboardData";
import { useReducedMotion } from "@/features/dashboard/useReducedMotion";
import { formatCompactMoney } from "@/lib/format";

const GREEN = "var(--green)";

/** Round markers, the latest month filled and larger. */
function MonthDot({ cx, cy, payload }: DotItemDotProps) {
  const point = payload as MonthPoint;
  if (cx == null || cy == null) return null;
  return (
    <circle
      data-point={point.month}
      cx={cx}
      cy={cy}
      r={point.latest ? 6 : 4.5}
      fill={point.latest ? GREEN : "#ffffff"}
      stroke={GREEN}
      strokeWidth={3}
    />
  );
}

function revenueLabel(value: unknown) {
  return typeof value === "number" && value > 0 ? formatCompactMoney(value) : "";
}

/** Revenue won by month (D-3): a Sea Green line with round markers and the amount above each. */
export function RevenueChart({ series }: { series: MonthPoint[] }) {
  const reduced = useReducedMotion();
  const axis = niceAxis(Math.max(0, ...series.map((p) => p.revenue)), { headroom: 1.15, minTop: 10_000 });
  return (
    <AreaChart
      data={series}
      responsive
      style={{ width: "100%", height: 300 }}
      margin={{ top: 28, right: 20, bottom: 4, left: 0 }}
      accessibilityLayer={false}
    >
      <CartesianGrid vertical={false} stroke="var(--divider)" />
      <XAxis dataKey="label" axisLine={false} tickLine={false} tick={MONTH_TICK} tickMargin={12} padding={{ left: 28, right: 28 }} interval={0} />
      <YAxis
        domain={[0, axis.top]}
        ticks={axis.ticks}
        tickFormatter={(value: number) => formatCompactMoney(value)}
        axisLine={false}
        tickLine={false}
        tick={AXIS_TICK}
        width={60}
        tickMargin={8}
      />
      <Tooltip content={ChartTooltip} cursor={{ stroke: "var(--sea-mist)", strokeWidth: 1 }} isAnimationActive={!reduced} />
      <Area
        type="linear"
        dataKey="revenue"
        stroke={GREEN}
        strokeWidth={3}
        strokeLinejoin="round"
        fill={GREEN}
        fillOpacity={0.12}
        dot={MonthDot}
        activeDot={{ r: 7, fill: GREEN, stroke: "#ffffff", strokeWidth: 2 }}
        isAnimationActive={!reduced}
        animationDuration={700}
      >
        <LabelList
          dataKey="revenue"
          position="top"
          offset={14}
          formatter={revenueLabel}
          fill="var(--midnight)"
          fontSize={12}
          fontWeight={500}
          fontFamily={AXIS_TICK.fontFamily}
          // A white halo keeps the amount readable where the line passes behind it.
          stroke="#ffffff"
          strokeWidth={4}
          paintOrder="stroke"
          strokeLinejoin="round"
        />
      </Area>
    </AreaChart>
  );
}
