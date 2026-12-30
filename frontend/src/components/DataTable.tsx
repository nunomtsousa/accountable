import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";

import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";
import { matchesSearch } from "@/lib/search";
import type { LucideIcon } from "lucide-react";

type SortValue = string | number | null | undefined;

export interface DataColumn<T> {
  id: string;
  header: string;
  /** What this column sorts by. Null sorts last in either direction. */
  sortValue: (row: T) => SortValue;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** A Tailwind width class for the column. */
  width?: string;
}

interface DataTableProps<T> {
  /** The table's name, for screen readers. */
  label: string;
  data: T[];
  columns: DataColumn<T>[];
  getRowId: (row: T) => string | number;
  /** The text the search box looks in. */
  searchText: (row: T) => ReadonlyArray<SortValue>;
  noun: { singular: string; plural: string };
  /** The order on first load. The first entry is the one the heading arrow shows. */
  defaultSort: { id: string; desc?: boolean }[];
  /** Names the row in the Edit and Delete buttons. */
  rowLabel: (row: T) => string;
  onAdd?: () => void;
  addLabel?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  /** An extra class for a row, for example the tint on a late deal. */
  rowClass?: (row: T) => string | undefined;
  /** Hides rows before the search runs, for example a status filter. */
  filter?: (row: T) => boolean;
  /** Controls above the search box, for example the status filter buttons. */
  toolbar?: ReactNode;
  empty: { icon: LucideIcon; title: string; message: string };
  /** What to say when a search or filter leaves nothing. */
  noMatchMessage?: (query: string) => string;
}

function compare(a: SortValue, b: SortValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

export function DataTable<T>({
  label,
  data,
  columns,
  getRowId,
  searchText,
  noun,
  defaultSort,
  rowLabel,
  onAdd,
  addLabel,
  onEdit,
  onDelete,
  filter,
  rowClass,
  toolbar,
  empty,
  noMatchMessage,
}: DataTableProps<T>) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>(() => defaultSort.map((s) => ({ id: s.id, desc: s.desc ?? false })));

  const rows = useMemo(() => (filter ? data.filter(filter) : data), [data, filter]);

  const tableColumns = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row) => column.sortValue(row) ?? undefined,
        sortUndefined: "last",
        sortingFn: (a, b) => compare(a.getValue(column.id) as SortValue, b.getValue(column.id) as SortValue),
        cell: ({ row }) => column.cell(row.original),
      })),
    [columns],
  );

  const table = useReactTable({
    data: rows,
    columns: tableColumns,
    state: { sorting, globalFilter: query },
    onSortingChange: setSorting,
    getRowId: (row) => String(getRowId(row)),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _columnId, value: string) => matchesSearch(searchText(row.original), value),
    enableSortingRemoval: false,
    enableMultiSort: false,
  });

  const shown = table.getRowModel().rows;
  const primary = sorting[0];
  const hasActions = Boolean(onEdit || onDelete);
  const countText =
    shown.length === data.length
      ? `${shown.length} ${shown.length === 1 ? noun.singular : noun.plural}`
      : `${shown.length} of ${data.length} ${data.length === 1 ? noun.singular : noun.plural}`;

  function sortBy(id: string) {
    setSorting([{ id, desc: primary?.id === id ? !primary.desc : false }]);
  }

  return (
    <section className="rounded-panel bg-panel p-6">
      {toolbar && <div className="mb-4">{toolbar}</div>}
      <div className="mb-4 flex items-center justify-between gap-4">
        {data.length > 0 ? (
          <div className="relative w-full max-w-sm">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <label htmlFor={searchId} className="sr-only">
              Search {noun.plural}
            </label>
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Search ${noun.plural}`}
              className="pl-9"
              autoComplete="off"
            />
          </div>
        ) : (
          <span />
        )}
        {onAdd && (
          <Button onClick={onAdd} icon={<Plus size={16} aria-hidden="true" />}>
            {addLabel ?? `Add ${noun.singular}`}
          </Button>
        )}
      </div>

      {data.length === 0 ? (
        <EmptyState
          icon={empty.icon}
          title={empty.title}
          action={
            onAdd ? (
              <Button onClick={onAdd} icon={<Plus size={16} aria-hidden="true" />}>
                {addLabel ?? `Add ${noun.singular}`}
              </Button>
            ) : undefined
          }
        >
          {empty.message}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label={label} className="w-full border-collapse text-left">
            <thead>
              <tr>
                {columns.map((column) => {
                  const active = primary?.id === column.id;
                  const ariaSort = active ? (primary.desc ? "descending" : "ascending") : "none";
                  return (
                    <th
                      key={column.id}
                      scope="col"
                      aria-sort={ariaSort}
                      className={cn("h-11 px-3 text-[13px] font-semibold text-muted", column.align === "right" && "text-right", column.width)}
                    >
                      <button
                        type="button"
                        onClick={() => sortBy(column.id)}
                        className={cn(
                          "-mx-2 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 hover:bg-well hover:text-midnight",
                          column.align === "right" && "flex-row-reverse",
                          active && "text-midnight",
                        )}
                      >
                        {column.header}
                        {active ? (
                          primary.desc ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />
                        ) : (
                          <ChevronsUpDown size={14} aria-hidden="true" className="opacity-50" />
                        )}
                      </button>
                    </th>
                  );
                })}
                {hasActions && (
                  <th scope="col" className="h-11 w-24 px-3">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id} className={cn("h-[52px] border-t border-divider hover:bg-[#F7FAFB]", rowClass?.(row.original))}>
                  {columns.map((column, index) => (
                    <td key={column.id} className={cn("px-3 py-1.5 align-middle", column.align === "right" && "text-right")}>
                      {flexRender(table.getAllColumns()[index].columnDef.cell, row.getAllCells()[index].getContext())}
                    </td>
                  ))}
                  {hasActions && (
                    <td className="px-3 py-1.5">
                      <div className="flex justify-end gap-0.5">
                        {onEdit && <IconButton label={`Edit ${rowLabel(row.original)}`} icon={<Pencil size={16} aria-hidden="true" />} onClick={() => onEdit(row.original)} />}
                        {onDelete && (
                          <IconButton
                            label={`Delete ${rowLabel(row.original)}`}
                            tone="danger"
                            icon={<Trash2 size={16} aria-hidden="true" />}
                            onClick={() => onDelete(row.original)}
                          />
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="border-t border-divider px-3 py-10 text-center text-muted">
              {noMatchMessage ? noMatchMessage(query) : query.trim() ? `No ${noun.plural} match “${query.trim()}”.` : `No ${noun.plural} here.`}
            </p>
          )}
        </div>
      )}

      {data.length > 0 && (
        <p className="mt-3 px-3 text-[13px] text-muted" aria-live="polite">
          {countText}
        </p>
      )}
    </section>
  );
}
