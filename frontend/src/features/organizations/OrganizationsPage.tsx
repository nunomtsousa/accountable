import { Building2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { Organization } from "@/api/types";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { DeleteOrganizationDialog } from "@/features/organizations/DeleteOrganizationDialog";
import { OrganizationFormDialog } from "@/features/organizations/OrganizationFormDialog";
import { organizationSearchText } from "@/features/organizations/search";
import { useOrganizations } from "@/features/organizations/queries";
import { WebsiteLink } from "@/features/organizations/WebsiteLink";

const columns: DataColumn<Organization>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (o) => o.name,
    cell: (o) => (
      <Link to={`/organizations/${o.id}`} className="font-semibold hover:underline">
        {o.name}
      </Link>
    ),
  },
  { id: "industry", header: "Industry", sortValue: (o) => o.industry, cell: (o) => o.industry ?? <span className="text-muted">—</span> },
  { id: "website", header: "Website", sortValue: (o) => o.website, cell: (o) => (o.website ? <WebsiteLink url={o.website} /> : <span className="text-muted">—</span>) },
  { id: "contacts", header: "Contacts", align: "right", sortValue: (o) => o.contact_count, cell: (o) => <span className="mono">{o.contact_count}</span> },
  { id: "deals", header: "Deals", align: "right", sortValue: (o) => o.deal_count, cell: (o) => <span className="mono">{o.deal_count}</span> },
];

export function OrganizationsPage() {
  const query = useOrganizations();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  return (
    <>
      <PageHeader title="Organizations" subtitle="The companies we do business with." />
      {query.isError ? (
        <section className="rounded-panel bg-panel">
          <ErrorState what="organizations" message={query.error.message} onRetry={() => query.refetch()} />
        </section>
      ) : query.isPending ? (
        <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">
          Loading organizations…
        </section>
      ) : (
        <DataTable<Organization>
          label="Organizations"
          data={query.data}
          columns={columns}
          getRowId={(o) => o.id}
          searchText={organizationSearchText}
          noun={{ singular: "organization", plural: "organizations" }}
          defaultSort={[{ id: "name" }]}
          rowLabel={(o) => o.name}
          onAdd={() => setAdding(true)}
          onEdit={setEditing}
          onDelete={setDeleting}
          empty={{ icon: Building2, title: "No organizations yet", message: "Add the first company you do business with." }}
        />
      )}
      {adding && <OrganizationFormDialog onClose={() => setAdding(false)} />}
      {editing && <OrganizationFormDialog organization={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteOrganizationDialog organization={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
