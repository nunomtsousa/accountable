import { useMeta } from "@/api/meta";
import type { DashboardData } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { ChartPanel } from "@/features/dashboard/ChartPanel";
import { dealsSummary, monthlySeries, rangeText, revenueSummary } from "@/features/dashboard/dashboardData";
import { DealsWonChart } from "@/features/dashboard/DealsWonChart";
import { FollowUps } from "@/features/dashboard/FollowUps";
import { Funnel } from "@/features/dashboard/Funnel";
import { useDashboard } from "@/features/dashboard/queries";
import { RangeControl } from "@/features/dashboard/RangeControl";
import { RecentActivity } from "@/features/dashboard/RecentActivity";
import { RevenueChart } from "@/features/dashboard/RevenueChart";
import { StageHero } from "@/features/dashboard/StageHero";
import { useDashboardRange } from "@/features/dashboard/useDashboardRange";

export function DashboardPage() {
  const [range, setRange] = useDashboardRange();
  const dashboard = useDashboard(range);
  const meta = useMeta();

  let body;
  if (dashboard.isError || meta.isError) {
    const failed = dashboard.isError ? dashboard : meta;
    body = (
      <section className="rounded-panel bg-panel">
        <ErrorState what="the dashboard" message={failed.error?.message ?? ""} onRetry={() => failed.refetch()} />
      </section>
    );
  } else if (dashboard.isPending || meta.isPending) {
    body = (
      <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">
        Loading the dashboard…
      </section>
    );
  } else {
    body = <DashboardContent data={dashboard.data} today={meta.data.today} />;
  }

  return (
    <>
      <PageHeader title="Dashboard">
        <RangeControl value={range} onChange={setRange} />
      </PageHeader>
      {body}
    </>
  );
}

function DashboardContent({ data, today }: { data: DashboardData; today: string }) {
  const series = monthlySeries(data.monthly, today, data.months);
  const range = rangeText(data.months);

  return (
    <div className="grid gap-4">
      <StageHero kpis={data.kpis} openByStage={data.open_by_stage} months={data.months} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <ChartPanel title="Revenue won" subtitle={`Each month, in USD, ${range}`} summary={revenueSummary(series)} className="xl:col-span-7">
          <RevenueChart series={series} />
        </ChartPanel>
        <ChartPanel title="Deals won" subtitle={`Each month, ${range}`} summary={dealsSummary(series)} className="xl:col-span-5">
          <DealsWonChart series={series} />
        </ChartPanel>
        <Funnel funnel={data.funnel} lost={data.lost} className="xl:col-span-6" />
        <FollowUps followUps={data.follow_ups} className="xl:col-span-6" />
        <RecentActivity activities={data.recent_activity} today={today} className="xl:col-span-12" />
      </div>
    </div>
  );
}
