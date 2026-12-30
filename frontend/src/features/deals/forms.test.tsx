import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Deal } from "@/api/types";
import { DealFormDialog } from "@/features/deals/DealFormDialog";
import { renderWithProviders, stubApi } from "@/test/render";

const meta = {
  today: "2026-12-29",
  stages: [
    { key: "new", label: "New", default_probability: 10, is_open: true },
    { key: "qualified", label: "Qualified", default_probability: 25, is_open: true },
    { key: "proposal", label: "Proposal", default_probability: 50, is_open: true },
    { key: "negotiation", label: "Negotiation", default_probability: 75, is_open: true },
    { key: "won", label: "Won", default_probability: 100, is_open: false },
    { key: "lost", label: "Lost", default_probability: 0, is_open: false },
  ],
  statuses: [],
  activity_types: [],
};

const existing: Deal = {
  id: 7,
  name: "Fleet refit",
  organization: { id: 1, name: "Harbor & Pine Logistics" },
  main_contact: null,
  stage: "new",
  value: 48000,
  probability: 10,
  expected_revenue: 4800,
  close_date: "2027-01-12",
  position: 0,
  is_late: false,
  days_late: 0,
  created_at: "2026-12-01T09:00:00Z",
  updated_at: "2026-12-01T09:00:00Z",
};

function answers(extra: Record<string, unknown> = {}) {
  return { "/api/meta": meta, "/api/organizations": [], "/api/contacts": [], "/api/deals": [], ...extra };
}

describe("deal form", () => {
  it("DL-1: the name is required, and nothing is sent without it", async () => {
    const api = stubApi(answers());
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    await userEvent.click(await screen.findByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Enter the deal’s name")).toBeInTheDocument();
    expect(api.writes()).toEqual([]);
  });

  it("DL-1: picking a stage fills in its usual probability", async () => {
    stubApi(answers());
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    const stage = await screen.findByLabelText(/^Stage/);
    await userEvent.selectOptions(stage, "proposal");
    expect(screen.getByLabelText("Probability")).toHaveValue("50");
  });

  it("DL-1: picking Won or Lost fills in today as the close date, and the person can change it", async () => {
    stubApi(answers());
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    const stage = await screen.findByLabelText(/^Stage/);
    await userEvent.selectOptions(stage, "won");
    expect(screen.getByLabelText("Probability")).toHaveValue("100");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-29");
    await userEvent.clear(screen.getByLabelText("Close date"));
    await userEvent.type(screen.getByLabelText("Close date"), "2026-12-31");
    expect(screen.getByLabelText("Close date")).toHaveValue("2026-12-31");
  });

  it("DL-1: the probability the person types is the one sent", async () => {
    const api = stubApi(answers({ "POST /api/deals": { ...existing, id: 9 } }));
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    await userEvent.type(await screen.findByLabelText(/Name/), "Pilot");
    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), "proposal");
    await userEvent.clear(screen.getByLabelText("Probability"));
    await userEvent.type(screen.getByLabelText("Probability"), "60");
    await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toMatchObject({ name: "Pilot", stage: "proposal", probability: 60 });
  });

  it("G-3: Enter saves the form", async () => {
    const api = stubApi(answers({ "POST /api/deals": { ...existing, id: 9, name: "Quick" } }));
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    await userEvent.type(await screen.findByLabelText(/Name/), "Quick{Enter}");
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].path).toBe("/api/deals");
  });

  it("DL-1: an edit sends only what changed, so an untouched probability is never sent", async () => {
    const api = stubApi(answers({ "PATCH /api/deals/7": { ...existing, name: "Fleet refit 2" } }));
    renderWithProviders(<DealFormDialog deal={existing} onClose={() => {}} />);
    const name = await screen.findByLabelText(/Name/);
    await userEvent.clear(name);
    await userEvent.type(name, "Fleet refit 2");
    await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toEqual({ name: "Fleet refit 2" });
  });

  it("DL-1: changing the stage sends the stage with the probability it filled in, and nothing else", async () => {
    const api = stubApi(answers({ "PATCH /api/deals/7": { ...existing, stage: "lost" } }));
    renderWithProviders(<DealFormDialog deal={existing} onClose={() => {}} />);
    await userEvent.selectOptions(await screen.findByLabelText(/^Stage/), "lost");
    await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toEqual({ stage: "lost", probability: 0, close_date: "2026-12-29" });
  });

  it("G-3: a 422 from the server appears next to its field and keeps the dialog open", async () => {
    stubApi(
      answers({
        "POST /api/deals": () =>
          new Response(JSON.stringify({ detail: [{ loc: ["body", "value"], msg: "Input should be greater than or equal to 0", type: "x" }] }), {
            status: 422,
            headers: { "Content-Type": "application/json" },
          }),
      }),
    );
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    await userEvent.type(await screen.findByLabelText(/Name/), "Pilot");
    await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
    const alert = await screen.findByText("Input should be greater than or equal to 0");
    expect(alert).toHaveAttribute("role", "alert");
    expect(screen.getByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("G-7: a failure that isn't about one field shows its reason at the foot of the dialog", async () => {
    stubApi(
      answers({
        "POST /api/deals": () => new Response(JSON.stringify({ detail: "Deal 9 not found" }), { status: 404, headers: { "Content-Type": "application/json" } }),
      }),
    );
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    await userEvent.type(await screen.findByLabelText(/Name/), "Pilot");
    await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
    expect(await screen.findByText("Deal 9 not found")).toBeInTheDocument();
  });

  it("DL-1: the stage list has all six stages in pipeline order", async () => {
    stubApi(answers());
    renderWithProviders(<DealFormDialog onClose={() => {}} />);
    const options = within(await screen.findByLabelText(/^Stage/)).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
  });
});
