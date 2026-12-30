import { Segmented } from "@/components/ui/Segmented";
import { RANGES, type Range } from "@/features/dashboard/dashboardData";

const options = RANGES.map((months) => ({ value: months, label: `${months} months`, text: `${months} months` }));

export function RangeControl({ value, onChange }: { value: Range; onChange: (range: Range) => void }) {
  return <Segmented<Range> legend="Range for won deals" name="dashboard-range" value={value} onChange={onChange} options={options} className="bg-panel!" />;
}
