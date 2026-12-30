import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import type { Contact, Deal } from "@/api/types";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { DetailList } from "@/components/DetailList";
import { RecordHeader } from "@/components/RecordHeader";
import { RecordLoadFailure } from "@/components/RecordNotFound";
import { Button } from "@/components/ui/Button";
import { ContactFormDialog } from "@/features/contacts/ContactFormDialog";
import { contactColumns } from "@/features/contacts/columns";
import { contactSearchText } from "@/features/contacts/search";
import { DealFormDialog } from "@/features/deals/DealFormDialog";
import { DeleteDealDialog } from "@/features/deals/DeleteDealDialog";
import { dealColumns } from "@/features/deals/columns";
import { dealSearchText } from "@/features/deals/search";
import { DeleteOrganizationDialog } from "@/features/organizations/DeleteOrganizationDialog";
import { OrganizationFormDialog } from "@/features/organizations/OrganizationFormDialog";
import { useOrganization } from "@/features/organizations/queries";
import { WebsiteLink } from "@/features/organizations/WebsiteLink";
import { useIdParam } from "@/lib/useIdParam";

const dropOrganization = <T,>(columns: DataColumn<T>[]) => columns.filter((column) => column.id !== "organization");

export function OrganizationPage() {
  const id = useIdParam();
  const navigate = useNavigate();
  const query = useOrganization(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [addingDeal, setAddingDeal] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [deletingDeal, setDeletingDeal] = useState<Deal | null>(null);

  if (query.isError) return <RecordLoadFailure what="organization" error={query.error} onRetry={() => query.refetch()} />;
  if (query.isPending) return <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">Loading the organization…</section>;

  const organization = query.data;
  const { contacts, deals } = organization;

  return (
    <div className="grid gap-4">
      <RecordHeader
        title={organization.name}
        meta={
          <>
            {organization.industry && <span>{organization.industry}</span>}
            {organization.website && <WebsiteLink url={organization.website} />}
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
        <div className="col-span-8 grid min-w-0 gap-4">
          <section aria-labelledby="org-contacts" className="rounded-panel bg-panel p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 id="org-contacts" className="text-xl leading-tight font-semibold tracking-tight">
                Contacts
              </h2>
              <Button variant="secondary" size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setAddingContact(true)}>
                Add contact
              </Button>
            </div>
            <DataTable<Contact>
              label={`Contacts at ${organization.name}`}
              data={contacts}
              columns={dropOrganization(contactColumns)}
              getRowId={(c) => c.id}
              searchText={contactSearchText}
              noun={{ singular: "contact", plural: "contacts" }}
              defaultSort={[{ id: "name" }]}
              rowLabel={(c) => c.name}
              empty={{ icon: Plus, title: "No contacts here yet", message: "Add the people we deal with at this company." }}
            />
          </section>

          <section aria-labelledby="org-deals" className="rounded-panel bg-panel p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 id="org-deals" className="text-xl leading-tight font-semibold tracking-tight">
                Deals
              </h2>
              <Button variant="secondary" size="sm" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setAddingDeal(true)}>
                Add deal
              </Button>
            </div>
            <DataTable<Deal>
              label={`Deals with ${organization.name}`}
              data={deals}
              columns={dropOrganization(dealColumns)}
              getRowId={(d) => d.id}
              searchText={dealSearchText}
              noun={{ singular: "deal", plural: "deals" }}
              defaultSort={[{ id: "stage" }, { id: "close" }]}
              rowLabel={(d) => d.name}
              onEdit={setEditingDeal}
              onDelete={setDeletingDeal}
              empty={{ icon: Plus, title: "No deals here yet", message: "Add the first deal with this company." }}
            />
          </section>
        </div>

        <div className="col-span-4 grid gap-4">
          <DetailList
            title="Details"
            items={[
              { label: "Industry", value: organization.industry ?? <span className="text-muted">—</span> },
              { label: "Website", value: organization.website ? <WebsiteLink url={organization.website} /> : <span className="text-muted">—</span> },
              { label: "Contacts", value: <span className="mono">{organization.contact_count}</span> },
              { label: "Deals", value: <span className="mono">{organization.deal_count}</span> },
              { label: "Notes", value: organization.notes ? <span className="whitespace-pre-wrap">{organization.notes}</span> : <span className="text-muted">—</span> },
            ]}
          />
        </div>
      </div>

      {editing && <OrganizationFormDialog organization={organization} onClose={() => setEditing(false)} />}
      {deleting && (
        <DeleteOrganizationDialog organization={organization} onClose={() => setDeleting(false)} onDeleted={() => navigate("/organizations")} />
      )}
      {addingContact && <ContactFormDialog organizationId={organization.id} onClose={() => setAddingContact(false)} />}
      {addingDeal && <DealFormDialog organizationId={organization.id} onClose={() => setAddingDeal(false)} />}
      {editingDeal && <DealFormDialog deal={editingDeal} onClose={() => setEditingDeal(null)} />}
      {deletingDeal && <DeleteDealDialog deal={deletingDeal} onClose={() => setDeletingDeal(null)} />}
    </div>
  );
}
