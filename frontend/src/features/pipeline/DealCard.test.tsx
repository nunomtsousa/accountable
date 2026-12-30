import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Deal } from "@/api/types";
import { DealCard } from "@/features/pipeline/DealCard";
import { renderWithProviders } from "@/test/render";

const open: Deal = {
  id: 12,
  name: "Store analytics subscription",
  organization: { id: 3, name: "Brightside Retail Group" },
  main_contact: { id: 9, name: "Rachel Adams" },
  stage: "proposal",
  value: 41_000,
  probability: 50,
  expected_revenue: 20_500,
  close_date: "2027-03-04",
  position: 2,
  is_late: false,
  days_late: 0,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function renderCard(deal: Partial<Deal> = {}) {
  renderWithProviders(<DealCard deal={{ ...open, ...deal }} />);
  return screen.getByRole("article");
}

describe("DealCard", () => {
  it("P-6: shows the value first, then the name as a link to the deal", () => {
    const card = renderCard();
    expect(card.firstElementChild).toHaveTextContent("$41,000 USD");
    const link = within(card).getByRole("link", { name: "Store analytics subscription" });
    expect(link).toHaveAttribute("href", "/deals/12");
    expect(card.firstElementChild!.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("P-6: shows the organization and the main contact", () => {
    const card = renderCard();
    expect(within(card).getByText("Brightside Retail Group")).toBeInTheDocument();
    expect(within(card).getByText("Rachel Adams")).toBeInTheDocument();
    expect(within(card).queryByText("No organization")).not.toBeInTheDocument();
    expect(within(card).queryByText("No main contact")).not.toBeInTheDocument();
  });

  it("P-6: says No organization and No main contact in italics when there are none", () => {
    const card = renderCard({ organization: null, main_contact: null });
    expect(within(card).getByText("No organization").tagName).toBe("I");
    expect(within(card).getByText("No main contact").tagName).toBe("I");
  });

  it("P-6: shows the probability bar with the percentage and the close date beneath", () => {
    const card = renderCard();
    expect(within(card).getByRole("img", { name: "50% probability of close" })).toBeInTheDocument();
    expect(within(card).getByText("50%")).toBeInTheDocument();
    expect(within(card).getByText("Mar 4")).toBeInTheDocument();
  });

  it("P-6: says No close date when there isn't one", () => {
    const card = renderCard({ close_date: null });
    expect(within(card).getByText("No close date")).toBeInTheDocument();
  });

  it("P-6: has no late line on a deal that is not late", () => {
    const card = renderCard();
    expect(within(card).queryByText(/Late by/)).not.toBeInTheDocument();
    expect(card).not.toHaveClass("bg-raspberry-tint");
  });

  it("P-6, DL-4: a late card says how late it is and is tinted Raspberry", () => {
    const card = renderCard({ is_late: true, days_late: 11, close_date: "2026-12-18" });
    expect(within(card).getByText("Late by 11 days")).toBeInTheDocument();
    expect(card).toHaveClass("bg-raspberry-tint");
    expect(card).toHaveAttribute("data-late");
  });

  it("P-6, DL-4: one day late reads Late by 1 day", () => {
    const card = renderCard({ is_late: true, days_late: 1, close_date: "2026-12-28" });
    expect(within(card).getByText("Late by 1 day")).toBeInTheDocument();
  });

  it("P-6: a won card shows a check beside its name", () => {
    const card = renderCard({ stage: "won", probability: 100, close_date: "2026-12-27" });
    const link = within(card).getByRole("link", { name: "Store analytics subscription" });
    expect(link.querySelector("svg")).not.toBeNull();
    expect(within(card).getByText("100%")).toBeInTheDocument();
  });

  it("P-6: other cards have no check", () => {
    const card = renderCard();
    expect(within(card).getByRole("link").querySelector("svg")).toBeNull();
  });

  it("P-6: a lost card's value and name are muted", () => {
    const card = renderCard({ stage: "lost", probability: 0 });
    expect(within(card).getByRole("link")).toHaveClass("text-muted");
    expect(card.firstElementChild).toHaveClass("text-muted");
  });
});
