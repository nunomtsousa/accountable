import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { Deal } from "@/api/types";
import { dealColumns } from "@/features/deals/columns";

const deal: Deal = {
  id: 7,
  name: "Fleet refit",
  organization: null,
  main_contact: null,
  stage: "negotiation",
  value: 72000,
  probability: 75,
  expected_revenue: 54000,
  close_date: "2026-12-18",
  position: 0,
  is_late: true,
  days_late: 11,
  created_at: "2026-11-01T09:00:00Z",
  updated_at: "2026-11-01T09:00:00Z",
};

function cell(id: string, row: Deal) {
  const column = dealColumns.find((c) => c.id === id)!;
  return render(<MemoryRouter>{column.cell(row)}</MemoryRouter>);
}

describe("deal table cells", () => {
  it("C-4, O-3: a deal with no organization or main contact says so in muted italics", () => {
    cell("organization", deal);
    expect(screen.getByText("No organization")).toHaveClass("italic");
  });

  it("G-5: a deal's main contact opens the contact's page", () => {
    cell("main_contact", { ...deal, main_contact: { id: 4, name: "Maria Santos" } });
    expect(screen.getByRole("link", { name: "Maria Santos" })).toHaveAttribute("href", "/contacts/4");
  });

  it("DL-4: a late close date shows the date, the Late label and the days", () => {
    cell("close", deal);
    expect(screen.getByText("Dec 18, 2026")).toBeInTheDocument();
    expect(screen.getByText("Late by 11 days")).toBeInTheDocument();
  });
});
