import { Link } from "react-router";

import type { Deal } from "@/api/types";
import type { DataColumn } from "@/components/DataTable";
import { LateBadge } from "@/features/deals/LateBadge";
import { StageChip } from "@/features/deals/StageChip";
import { stageOrder, type Stage } from "@/features/deals/stages";
import { formatDate, formatDollars, formatPercent } from "@/lib/format";

export const dealColumns: DataColumn<Deal>[] = [
  {
    id: "name",
    header: "Name",
    sortValue: (d) => d.name,
    cell: (d) => (
      <Link to={`/deals/${d.id}`} className="font-semibold hover:underline">
        {d.name}
      </Link>
    ),
  },
  {
    id: "organization",
    header: "Organization",
    sortValue: (d) => d.organization?.name,
    cell: (d) =>
      d.organization ? (
        <Link to={`/organizations/${d.organization.id}`} className="hover:underline">
          {d.organization.name}
        </Link>
      ) : (
        <span className="text-muted italic">No organization</span>
      ),
  },
  {
    id: "main_contact",
    header: "Main contact",
    sortValue: (d) => d.main_contact?.name,
    cell: (d) =>
      d.main_contact ? (
        <Link to={`/contacts/${d.main_contact.id}`} className="hover:underline">
          {d.main_contact.name}
        </Link>
      ) : (
        <span className="text-muted italic">No main contact</span>
      ),
  },
  { id: "stage", header: "Stage", sortValue: (d) => stageOrder(d.stage as Stage), cell: (d) => <StageChip stage={d.stage as Stage} /> },
  { id: "value", header: "Value", align: "right", sortValue: (d) => d.value, cell: (d) => <span className="mono whitespace-nowrap">{formatDollars(d.value)} <small className="font-sans text-muted">USD</small></span> },
  { id: "probability", header: "Probability", align: "right", sortValue: (d) => d.probability, cell: (d) => <span className="mono whitespace-nowrap">{formatPercent(d.probability)}</span> },
  {
    id: "close",
    header: "Close date",
    sortValue: (d) => d.close_date,
    cell: (d) =>
      d.is_late ? (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <span className="mono">{formatDate(d.close_date!)}</span>
          <LateBadge days={d.days_late} />
        </span>
      ) : d.close_date ? (
        <span className="mono whitespace-nowrap">{formatDate(d.close_date)}</span>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
];
