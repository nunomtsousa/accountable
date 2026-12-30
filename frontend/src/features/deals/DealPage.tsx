import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { useMeta } from "@/api/meta";
import { DetailList } from "@/components/DetailList";
import { Money } from "@/components/Money";
import { RecordHeader } from "@/components/RecordHeader";
import { RecordLoadFailure } from "@/components/RecordNotFound";
import { Button } from "@/components/ui/Button";
import { ActivityForm } from "@/features/activities/ActivityForm";
import { useDealTimeline } from "@/features/activities/queries";
import { Timeline } from "@/features/activities/Timeline";
import { DealFormDialog } from "@/features/deals/DealFormDialog";
import { DeleteDealDialog } from "@/features/deals/DeleteDealDialog";
import { LateBadge } from "@/features/deals/LateBadge";
import { useDeal } from "@/features/deals/queries";
import { StageChip } from "@/features/deals/StageChip";
import { type Stage } from "@/features/deals/stages";
import { formatDate, formatPercent } from "@/lib/format";
import { useIdParam } from "@/lib/useIdParam";

export function DealPage() {
  const id = useIdParam();
  const navigate = useNavigate();
  const query = useDeal(id);
  const timeline = useDealTimeline(id);
  const meta = useMeta();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.isError) return <RecordLoadFailure what="deal" error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending) return <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">Loading the deal…</section>;

  const deal = query.data;
  const today = meta.data?.today ?? new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-4">
      <RecordHeader
        title={deal.name}
        meta={
          <>
            <StageChip stage={deal.stage as Stage} />
            {deal.is_late && <LateBadge days={deal.days_late} />}
            <Money value={deal.value} className="font-semibold text-midnight" />
            <span className="mono">{formatPercent(deal.probability)}</span>
          </>
        }
        actions={
          <>
            <Button variant="secondary" icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondary" className="text-raspberry-text" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => setDeleting(true)}>
              Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-12 items-start gap-4">
        <div className="col-span-7 grid min-w-0 gap-4">
          <ActivityForm from={{ kind: "deal", id: deal.id }} />
          <section aria-labelledby="timeline" className="rounded-panel bg-panel p-6">
            <h2 id="timeline" className="mb-2 text-xl leading-tight font-semibold tracking-tight">
              Timeline
            </h2>
            {timeline.isPending ? (
              <p className="text-muted" aria-busy="true">Loading the timeline…</p>
            ) : timeline.isError ? (
              <p role="alert" className="text-raspberry-text">
                {timeline.error.message}
              </p>
            ) : (
              <Timeline activities={timeline.data} today={today} context="deal" />
            )}
          </section>
        </div>

        <div className="col-span-5 grid gap-4">
          <DetailList
            title="Details"
            items={[
              { label: "Stage", value: <StageChip stage={deal.stage as Stage} /> },
              { label: "Value", value: <Money value={deal.value} /> },
              { label: "Probability", value: <span className="mono">{formatPercent(deal.probability)}</span> },
              { label: "Expected revenue", value: <Money value={deal.expected_revenue} /> },
              {
                label: "Close date",
                value: deal.close_date ? (
                  <span className="mono inline-flex flex-wrap items-center gap-3">
                    {formatDate(deal.close_date)}
                    {deal.is_late && <LateBadge days={deal.days_late} variant="line" />}
                  </span>
                ) : (
                  <span className="text-muted">—</span>
                ),
              },
              {
                label: "Organization",
                value: deal.organization ? (
                  <Link to={`/organizations/${deal.organization.id}`} className="text-cerulean-text hover:underline">
                    {deal.organization.name}
                  </Link>
                ) : (
                  <span className="text-muted italic">No organization</span>
                ),
              },
              {
                label: "Main contact",
                value: deal.main_contact ? (
                  <Link to={`/contacts/${deal.main_contact.id}`} className="text-cerulean-text hover:underline">
                    {deal.main_contact.name}
                  </Link>
                ) : (
                  <span className="text-muted italic">No main contact</span>
                ),
              },
            ]}
          />
        </div>
      </div>

      {editing && <DealFormDialog deal={deal} onClose={() => setEditing(false)} />}
      {deleting && <DeleteDealDialog deal={deal} onClose={() => setDeleting(false)} onDeleted={() => navigate("/deals")} />}
    </div>
  );
}
