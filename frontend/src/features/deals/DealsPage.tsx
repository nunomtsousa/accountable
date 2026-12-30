import { Handshake } from "lucide-react";
import { useState } from "react";

import type { Deal } from "@/api/types";
import { DataTable } from "@/components/DataTable";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { DealFormDialog } from "@/features/deals/DealFormDialog";
import { DeleteDealDialog } from "@/features/deals/DeleteDealDialog";
import { useDeals } from "@/features/deals/queries";
import { dealSearchText } from "@/features/deals/search";
import { dealColumns } from "@/features/deals/columns";


export function DealsPage() {
  const query = useDeals();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  return (
    <>
      <PageHeader title="Deals" subtitle="Potential sales, from first contact to won or lost." />
      {query.isError ? (
        <section className="rounded-panel bg-panel">
          <ErrorState what="deals" message={query.error.message} onRetry={() => query.refetch()} />
        </section>
      ) : query.isPending ? (
        <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">
          Loading deals…
        </section>
      ) : (
        <DataTable<Deal>
          label="Deals"
          data={query.data}
          columns={dealColumns}
          getRowId={(d) => d.id}
          searchText={dealSearchText}
          noun={{ singular: "deal", plural: "deals" }}
          defaultSort={[{ id: "stage" }, { id: "close" }]}
          rowLabel={(d) => d.name}
          onAdd={() => setAdding(true)}
          onEdit={setEditing}
          onDelete={setDeleting}
          rowClass={(d) => (d.is_late ? "bg-raspberry-tint/60 hover:bg-raspberry-tint" : undefined)}
          empty={{ icon: Handshake, title: "No deals yet", message: "Add your first deal. It starts in a stage, and the pipeline shows it as a card." }}
        />
      )}
      {adding && <DealFormDialog onClose={() => setAdding(false)} />}
      {editing && <DealFormDialog deal={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDealDialog deal={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
