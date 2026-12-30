import { Mail, Pencil, Phone, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import type { Deal } from "@/api/types";
import { DetailList } from "@/components/DetailList";
import { RecordHeader } from "@/components/RecordHeader";
import { RecordLoadFailure } from "@/components/RecordNotFound";
import { Button } from "@/components/ui/Button";
import { ActivityForm } from "@/features/activities/ActivityForm";
import { Timeline } from "@/features/activities/Timeline";
import { useContactTimeline } from "@/features/activities/queries";
import { ContactFormDialog } from "@/features/contacts/ContactFormDialog";
import { DeleteContactDialog } from "@/features/contacts/DeleteContactDialog";
import { useContact } from "@/features/contacts/queries";
import { STATUS_LABEL, StatusChip } from "@/features/contacts/StatusChip";
import { LateBadge } from "@/features/deals/LateBadge";
import { StageChip } from "@/features/deals/StageChip";
import { type Stage } from "@/features/deals/stages";
import { useIdParam } from "@/lib/useIdParam";
import { formatDate, formatMoney, formatPercent } from "@/lib/format";
import { useMeta } from "@/api/meta";
import { cn } from "@/lib/cn";

export function ContactPage() {
  const id = useIdParam();
  const navigate = useNavigate();
  const query = useContact(id);
  const timeline = useContactTimeline(id);
  const meta = useMeta();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.isError) return <RecordLoadFailure what="contact" error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending) return <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">Loading the contact…</section>;

  const contact = query.data;
  const today = meta.data?.today ?? new Date().toISOString().slice(0, 10);

  return (
    <div className="grid gap-4">
      <RecordHeader
        title={contact.name}
        meta={
          <>
            <StatusChip status={contact.status} />
            {contact.job_title && <span>{contact.job_title}</span>}
            {contact.organization ? (
              <Link to={`/organizations/${contact.organization.id}`} className="font-medium text-cerulean-text hover:underline">
                {contact.organization.name}
              </Link>
            ) : (
              <span className="italic">No organization</span>
            )}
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
          <ActivityForm from={{ kind: "contact", id: contact.id }} />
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
              <Timeline activities={timeline.data} today={today} context="contact" />
            )}
          </section>
        </div>

        <div className="col-span-5 grid gap-4">
          <DetailList
            title="Details"
            items={[
              { label: "Status", value: STATUS_LABEL[contact.status] },
              {
                label: "Email",
                value: contact.email ? (
                  <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 text-cerulean-text hover:underline">
                    <Mail size={14} aria-hidden="true" />
                    {contact.email}
                  </a>
                ) : (
                  <span className="text-muted">—</span>
                ),
              },
              {
                label: "Phone",
                value: contact.phone ? (
                  <span className="mono inline-flex items-center gap-1.5">
                    <Phone size={14} aria-hidden="true" />
                    {contact.phone}
                  </span>
                ) : (
                  <span className="text-muted">—</span>
                ),
              },
              { label: "Job title", value: contact.job_title ?? <span className="text-muted">—</span> },
              {
                label: "Organization",
                value: contact.organization ? (
                  <Link to={`/organizations/${contact.organization.id}`} className="text-cerulean-text hover:underline">
                    {contact.organization.name}
                  </Link>
                ) : (
                  <span className="text-muted italic">No organization</span>
                ),
              },
            ]}
          />
          <section aria-labelledby="contact-deals" className="rounded-panel bg-panel p-6">
            <h2 id="contact-deals" className="mb-4 text-xl leading-tight font-semibold tracking-tight">
              Deals as main contact
            </h2>
            {contact.deals.length === 0 ? (
              <p className="text-muted">No deals list this person as the main contact.</p>
            ) : (
              <ul className="grid gap-3">
                {contact.deals.map((deal: Deal) => (
                  <li key={deal.id} className="grid gap-1 rounded-card bg-page p-4">
                    <div className="flex items-center justify-between gap-3">
                      <Link to={`/deals/${deal.id}`} className="font-semibold hover:underline">
                        {deal.name}
                      </Link>
                      <span className="mono font-semibold">{formatMoney(deal.value)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                      <StageChip stage={deal.stage as Stage} />
                      <span className={cn("mono", deal.is_late && "text-raspberry-text")}>{formatPercent(deal.probability)}</span>
                      {deal.close_date && <span className="mono">Close {formatDate(deal.close_date)}</span>}
                      {deal.is_late && <LateBadge days={deal.days_late} variant="line" />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {editing && <ContactFormDialog contact={contact} onClose={() => setEditing(false)} />}
      {deleting && <DeleteContactDialog contact={contact} onClose={() => setDeleting(false)} onDeleted={() => navigate("/contacts")} />}
    </div>
  );
}
