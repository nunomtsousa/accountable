import { Users } from "lucide-react";
import { useMemo, useState } from "react";

import type { Contact } from "@/api/types";
import { DataTable } from "@/components/DataTable";
import { ErrorState } from "@/components/ErrorState";
import { PageHeader } from "@/components/PageHeader";
import { ContactFormDialog } from "@/features/contacts/ContactFormDialog";
import { contactSearchText } from "@/features/contacts/search";
import { DeleteContactDialog } from "@/features/contacts/DeleteContactDialog";
import { useContacts } from "@/features/contacts/queries";
import { contactColumns } from "@/features/contacts/columns";
import { STATUS_LABEL, type ContactStatus } from "@/features/contacts/StatusChip";
import { cn } from "@/lib/cn";

type Filter = "all" | ContactStatus;
const FILTERS: Filter[] = ["all", "lead", "qualified", "customer"];


export function ContactsPage() {
  const query = useContacts();
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const counts = useMemo(() => {
    const all = query.data ?? [];
    return { all: all.length, lead: all.filter((c) => c.status === "lead").length, qualified: all.filter((c) => c.status === "qualified").length, customer: all.filter((c) => c.status === "customer").length };
  }, [query.data]);

  const toolbar = (
    <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
      {FILTERS.map((value) => {
        const on = filter === value;
        const label = value === "all" ? "All" : STATUS_LABEL[value];
        return (
          <button
            key={value}
            type="button"
            aria-pressed={on}
            onClick={() => setFilter(value)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors",
              on ? "bg-midnight text-white" : "bg-well text-midnight hover:bg-midnight-tint",
            )}
          >
            {label}
            <span className={cn("mono text-[12.5px]", on ? "text-sea-mist" : "text-muted")}>{counts[value]}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader title="Contacts" subtitle="The people we deal with, leads and customers alike." />
      {query.isError ? (
        <section className="rounded-panel bg-panel">
          <ErrorState what="contacts" message={query.error.message} onRetry={() => query.refetch()} />
        </section>
      ) : query.isPending ? (
        <section className="rounded-panel bg-panel p-6 text-muted" aria-busy="true">
          Loading contacts…
        </section>
      ) : (
        <DataTable<Contact>
          label="Contacts"
          data={query.data}
          columns={contactColumns}
          getRowId={(c) => c.id}
          searchText={contactSearchText}
          noun={{ singular: "contact", plural: "contacts" }}
          defaultSort={[{ id: "name" }]}
          rowLabel={(c) => c.name}
          onAdd={() => setAdding(true)}
          onEdit={setEditing}
          onDelete={setDeleting}
          filter={filter === "all" ? undefined : (c) => c.status === filter}
          toolbar={toolbar}
          empty={{ icon: Users, title: "No contacts yet", message: "Add the first person you deal with. A lead is simply a contact with the lead status." }}
          noMatchMessage={(query) => (query.trim() ? `No contacts match “${query.trim()}”.` : `No ${filter === "all" ? "" : `${STATUS_LABEL[filter as ContactStatus].toLowerCase()} `}contacts here.`)}
        />
      )}
      {adding && <ContactFormDialog onClose={() => setAdding(false)} />}
      {editing && <ContactFormDialog contact={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteContactDialog contact={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}
