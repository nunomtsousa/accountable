import { Link } from "react-router";

import type { Contact } from "@/api/types";
import type { DataColumn } from "@/components/DataTable";
import { STATUS_LABEL, StatusChip } from "@/features/contacts/StatusChip";

export const contactColumns: DataColumn<Contact>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (c) => c.name,
    cell: (c) => (
      <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline">
        {c.name}
      </Link>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    sortValue: (c) => c.organization?.name,
    cell: (c) =>
      c.organization ? (
        <Link to={`/organizations/${c.organization.id}`} className="hover:underline">
          {c.organization.name}
        </Link>
      ) : (
        <span className="text-muted italic">No organization</span>
      ),
  },
  { id: "job_title", header: "Job title", sortValue: (c) => c.job_title, cell: (c) => c.job_title ?? <span className="text-muted">—</span> },
  { id: "email", header: "Email", sortValue: (c) => c.email, cell: (c) => c.email ?? <span className="text-muted">—</span> },
  { id: "phone", header: "Phone", sortValue: (c) => c.phone, cell: (c) => <span className="mono">{c.phone ?? "—"}</span> },
  { id: "status", header: "Status", sortValue: (c) => STATUS_LABEL[c.status], cell: (c) => <StatusChip status={c.status} /> },
];
