import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Handshake } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { DataTable, type DataColumn } from "@/components/DataTable";
import { stageOrder, type Stage } from "@/features/deals/stages";

interface Row {
  id: number;
  name: string;
  org: string | null;
  stage: Stage;
  value: number;
}

const rows: Row[] = [
  { id: 1, name: "Fleet refit", org: "Harbor & Pine", stage: "negotiation", value: 72000 },
  { id: 2, name: "Annual plan", org: "Larkspur", stage: "proposal", value: 48000 },
  { id: 3, name: "Cold store", org: null, stage: "won", value: 84000 },
  { id: 4, name: "Pop-up fit-out", org: "Brightside", stage: "new", value: 37000 },
];

const columns: DataColumn<Row>[] = [
  { id: "name", header: "Name", sortValue: (r) => r.name, cell: (r) => r.name },
  { id: "org", header: "Organization", sortValue: (r) => r.org, cell: (r) => r.org ?? "No organization" },
  { id: "stage", header: "Stage", sortValue: (r) => stageOrder(r.stage), cell: (r) => r.stage },
  { id: "value", header: "Value", sortValue: (r) => r.value, cell: (r) => `$${r.value}`, align: "right" },
];

function setup(props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  const onAdd = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <DataTable<Row>
      label="Deals"
      data={rows}
      columns={columns}
      getRowId={(r) => r.id}
      searchText={(r) => [r.name, r.org, r.stage]}
      noun={{ singular: "deal", plural: "deals" }}
      defaultSort={[{ id: "name" }]}
      rowLabel={(r) => r.name}
      onAdd={onAdd}
      onEdit={onEdit}
      onDelete={onDelete}
      empty={{ icon: Handshake, title: "No deals yet", message: "Add your first deal." }}
      {...props}
    />,
  );
  return { onAdd, onEdit, onDelete };
}

const names = () =>
  within(screen.getByRole("table", { name: "Deals" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

describe("DataTable", () => {
  it("G-2: starts in the default order and shows how many rows there are", () => {
    setup();
    expect(names()).toEqual(["Annual plan", "Cold store", "Fleet refit", "Pop-up fit-out"]);
    expect(screen.getByText("4 deals")).toBeInTheDocument();
  });

  it("G-2: filters instantly as you type, and counts the rows shown", async () => {
    setup();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search deals" }), "harbor");
    expect(names()).toEqual(["Fleet refit"]);
    expect(screen.getByText("1 of 4 deals")).toBeInTheDocument();
  });

  it("G-2: searches the fields the page names, and only those", async () => {
    setup();
    const box = screen.getByRole("searchbox", { name: "Search deals" });
    await userEvent.type(box, "proposal");
    expect(names()).toEqual(["Annual plan"]);
    await userEvent.clear(box);
    await userEvent.type(box, "72000");
    expect(screen.getByText("No deals match “72000”.")).toBeInTheDocument();
  });

  it("G-2: clicking a heading sorts, and clicking again reverses", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Value" }));
    expect(names()).toEqual(["Pop-up fit-out", "Annual plan", "Fleet refit", "Cold store"]);
    await userEvent.click(screen.getByRole("button", { name: "Value" }));
    expect(names()).toEqual(["Cold store", "Fleet refit", "Annual plan", "Pop-up fit-out"]);
  });

  it("N-4: headings announce the sort order", async () => {
    setup();
    const heading = (name: string) => screen.getByRole("columnheader", { name });
    expect(heading("Name")).toHaveAttribute("aria-sort", "ascending");
    expect(heading("Stage")).toHaveAttribute("aria-sort", "none");
    await userEvent.click(screen.getByRole("button", { name: "Name" }));
    expect(heading("Name")).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(screen.getByRole("button", { name: "Stage" }));
    expect(heading("Stage")).toHaveAttribute("aria-sort", "ascending");
    expect(heading("Name")).toHaveAttribute("aria-sort", "none");
  });

  it("DL-2: sorting by stage follows the pipeline order, not the alphabet", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Stage" }));
    expect(names()).toEqual(["Pop-up fit-out", "Annual plan", "Fleet refit", "Cold store"]);
  });

  it("G-2: a missing value sorts last whichever way the column goes", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Organization" }));
    expect(names().at(-1)).toBe("Cold store");
    await userEvent.click(screen.getByRole("button", { name: "Organization" }));
    expect(names().at(-1)).toBe("Cold store");
  });

  it("G-2: has an Add button, and Edit and Delete on every row, named for the row", async () => {
    const { onAdd, onEdit, onDelete } = setup();
    await userEvent.click(screen.getAllByRole("button", { name: "Add deal" })[0]);
    expect(onAdd).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Edit Fleet refit" }));
    expect(onEdit).toHaveBeenCalledWith(rows[0]);
    await userEvent.click(screen.getByRole("button", { name: "Delete Cold store" }));
    expect(onDelete).toHaveBeenCalledWith(rows[2]);
    expect(screen.getAllByRole("button", { name: /^Edit / })).toHaveLength(4);
  });

  it("G-2: a filter given by the page works together with the search box", async () => {
    setup({ filter: (r) => r.value > 40000 });
    expect(names()).toEqual(["Annual plan", "Cold store", "Fleet refit"]);
    expect(screen.getByText("3 of 4 deals")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox"), "fleet");
    expect(names()).toEqual(["Fleet refit"]);
  });

  it("G-8: an empty table says what to do next, and a search with no matches says so differently", async () => {
    const { unmount } = render(
      <DataTable<Row>
        label="Deals"
        data={[]}
        columns={columns}
        getRowId={(r) => r.id}
        searchText={() => []}
        noun={{ singular: "deal", plural: "deals" }}
        defaultSort={[{ id: "name" }]}
        rowLabel={(r) => r.name}
        onAdd={() => {}}
        empty={{ icon: Handshake, title: "No deals yet", message: "Add your first deal." }}
      />,
    );
    expect(screen.getByText("No deals yet")).toBeInTheDocument();
    expect(screen.getByText("Add your first deal.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    unmount();

    setup();
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("No deals match “zzz”.")).toBeInTheDocument();
    expect(screen.queryByText("No deals yet")).not.toBeInTheDocument();
  });
});
