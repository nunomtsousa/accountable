import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Activity } from "@/api/types";
import { ActivityEditDialog } from "@/features/activities/ActivityEditDialog";
import { ActivityForm } from "@/features/activities/ActivityForm";
import { renderWithProviders, stubApi } from "@/test/render";

const meta = { today: "2026-12-29", stages: [], statuses: [], activity_types: [] };
const contacts = [{ id: 3, name: "Daniel Okafor", email: null, phone: null, job_title: null, status: "lead", organization: null, created_at: "", updated_at: "" }];
const deals = [
  {
    id: 7,
    name: "Fleet refit",
    organization: null,
    main_contact: null,
    stage: "new",
    value: 0,
    probability: 10,
    expected_revenue: 0,
    close_date: null,
    position: 0,
    is_late: false,
    days_late: 0,
    created_at: "",
    updated_at: "",
  },
];

const logged: Activity = {
  id: 12,
  type: "call",
  description: "Logged",
  occurred_at: "2026-12-29T14:30:00.000Z",
  contact: { id: 3, name: "Daniel Okafor" },
  deal: { id: 7, name: "Fleet refit" },
  follow_up_date: null,
  follow_up_done: false,
  follow_up_state: null,
  follow_up_days: null,
  source: "user",
  created_at: "",
  updated_at: "",
};

describe("activity links", () => {
  it("A-2: an activity logged from a deal is linked to that deal, and to the contact only if one is picked", async () => {
    const api = stubApi({ "/api/meta": meta, "/api/contacts": contacts, "/api/deals": deals, "POST /api/activities": logged });
    renderWithProviders(<ActivityForm from={{ kind: "deal", id: 7 }} />);
    await userEvent.type(screen.getByLabelText(/What happened/), "Agreed the scope");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toMatchObject({ description: "Agreed the scope", deal_id: 7, contact_id: null, type: "note" });
  });

  it("A-2: an activity logged from a contact is linked to that contact", async () => {
    const api = stubApi({ "/api/meta": meta, "/api/contacts": contacts, "/api/deals": deals, "POST /api/activities": logged });
    renderWithProviders(<ActivityForm from={{ kind: "contact", id: 3 }} />);
    await userEvent.type(screen.getByLabelText(/What happened/), "Called back");
    await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toMatchObject({ contact_id: 3, deal_id: null });
  });

  it("A-2: an edit that would leave an activity with no link is refused, and nothing is sent", async () => {
    const api = stubApi({ "/api/meta": meta, "/api/contacts": contacts, "/api/deals": deals, "PATCH /api/activities/12": logged });
    renderWithProviders(<ActivityEditDialog activity={logged} onClose={() => {}} />);
    await userEvent.click(await screen.findByRole("combobox", { name: /Contact/ }));
    await userEvent.click(await screen.findByRole("option", { name: "No contact" }));
    await userEvent.click(screen.getByRole("combobox", { name: /Deal/ }));
    await userEvent.click(await screen.findByRole("option", { name: "No deal" }));
    await userEvent.click(screen.getByRole("button", { name: "Save activity" }));
    expect(await screen.findByText("An activity needs a contact or a deal. Pick at least one.")).toBeInTheDocument();
    expect(api.writes()).toEqual([]);
  });
});
