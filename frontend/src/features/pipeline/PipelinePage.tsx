import { useMemo, useState } from "react";

import { useMeta } from "@/api/meta";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { DealFormDialog } from "@/features/deals/DealFormDialog";
import { useDeals } from "@/features/deals/queries";
import type { Stage } from "@/features/deals/stages";
import { Board } from "@/features/pipeline/Board";
import { HeadlineFigures } from "@/features/pipeline/HeadlineFigures";
import { openTotals, type MoveRules } from "@/features/pipeline/move";

/**
 * The pipeline board. It fills the window, so the headline figures and column heads stay put while
 * each column scrolls on its own (P-8). The negative bottom margin takes back the page's bottom padding.
 */
export function PipelinePage() {
  const deals = useDeals();
  const meta = useMeta();
  const [adding, setAdding] = useState<Stage | null>(null);

  const rules = useMemo<MoveRules | null>(() => {
    if (!meta.data) return null;
    const defaultProbability = Object.fromEntries(meta.data.stages.map((s) => [s.key, s.default_probability])) as MoveRules["defaultProbability"];
    return { defaultProbability, today: meta.data.today };
  }, [meta.data]);
  const totals = useMemo(() => (deals.data ? openTotals(deals.data) : null), [deals.data]);

  const failed = deals.isError ? deals : meta.isError ? meta : null;

  return (
    <div data-part="pipeline" className="-mb-6 flex h-[calc(100vh-40px)] min-h-[560px] flex-col">
      <PageHeader title="Pipeline" subtitle="The bar under each card shows its probability of close.">
        {totals && <HeadlineFigures totals={totals} />}
      </PageHeader>
      {failed ? (
        <div className="rounded-panel bg-panel">
          <ErrorState what="the pipeline" message={failed.error?.message ?? ""} onRetry={() => failed.refetch()} />
        </div>
      ) : deals.data && rules ? (
        <Board deals={deals.data} rules={rules} onAdd={setAdding} />
      ) : (
        <div className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">
          Loading the pipeline…
        </div>
      )}
      {adding && <DealFormDialog stage={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}
