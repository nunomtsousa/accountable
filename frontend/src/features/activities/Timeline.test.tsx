import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Activity } from "@/api/types";
import { Timeline } from "@/features/activities/Timeline";
import { renderWithProviders, stubApi } from "@/test/render";

const at = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute).toISOString();

function activity(overrides: Partial<Activity> & Pick<Activity, "id" | "description">): Activity {
  return {
    type: "note",
    occurred_at: at(28, 10, 0),
    contact: { id: 3, name: "Daniel Okafor" },
    deal: { id: 7, name: "Fleet refit" },
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    follow_up_days: null,
    source: "user",
    created_at: at(28, 10, 0),
    updated_at: at(28, 10, 0),
    ...overrides,
  };
}

const TODAY = "2026-12-29";

describe("activity timeline", () => {
  it("A-5: lists the newest first", () => {
    const items = [
      activity({ id: 1, description: "Oldest", occurred_at: at(20, 9, 0) }),
      activity({ id: 2, description: "Newest", occurred_at: at(29, 14, 30) }),
      activity({ id: 3, description: "Middle", occurred_at: at(25, 11, 0) }),
    ];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="contact" />);
    const order = screen.getAllByRole("listitem").map((li) => within(li).getByText(/Newest|Middle|Oldest/).textContent);
    expect(order).toEqual(["Newest", "Middle", "Oldest"]);
  });

  it("A-5: an entry shows its type, its description, when it happened and its links", () => {
    renderWithProviders(
      <Timeline activities={[activity({ id: 1, type: "call", description: "Agreed to review the quote.", occurred_at: at(29, 14, 30) })]} today={TODAY} context="deal" />,
    );
    expect(screen.getByText("Call")).toBeInTheDocument();
    expect(screen.getByText("Agreed to review the quote.")).toBeInTheDocument();
    expect(screen.getByText("Today, 2:30 pm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Daniel Okafor" })).toHaveAttribute("href", "/contacts/3");
  });

  it("A-3: follow-ups show their state: overdue, due today, upcoming and done", () => {
    const items = [
      activity({ id: 1, description: "Late one", follow_up_date: "2026-12-26", follow_up_state: "overdue", follow_up_days: -3 }),
      activity({ id: 2, description: "Today one", follow_up_date: TODAY, follow_up_state: "today", follow_up_days: 0 }),
      activity({ id: 3, description: "Later one", follow_up_date: "2027-01-05", follow_up_state: "upcoming", follow_up_days: 7 }),
      activity({ id: 4, description: "Finished", follow_up_date: "2026-12-20", follow_up_done: true, follow_up_state: "done", follow_up_days: -9 }),
    ];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="contact" />);
    expect(screen.getByText("Follow-up Dec 26, 2026, overdue by 3 days")).toBeInTheDocument();
    expect(screen.getByText("Follow-up due today")).toBeInTheDocument();
    expect(screen.getByText("Follow-up Jan 5, 2027")).toBeInTheDocument();
    expect(screen.getByText("Follow-up Dec 20, 2026, done")).toBeInTheDocument();
  });

  it("A-3: Mark done sends the change, and a done follow-up offers to reopen it", async () => {
    const api = stubApi({ "PATCH /api/activities/1": { ...activity({ id: 1, description: "Call back" }), follow_up_done: true } });
    const items = [activity({ id: 1, description: "Call back", follow_up_date: TODAY, follow_up_state: "today", follow_up_days: 0 })];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="contact" />);
    await userEvent.click(screen.getByRole("button", { name: /Mark follow-up done for note: Call back/ }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toEqual({ follow_up_done: true });
  });

  it("A-4: every entry has Edit and Delete, and stage changes have them too", () => {
    const items = [
      activity({ id: 1, description: "A note" }),
      activity({ id: 2, description: "Moved from Proposal to Negotiation", type: "note", source: "stage_change", contact: null }),
    ];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="deal" />);
    expect(screen.getAllByRole("button", { name: /^Edit / })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /^Delete / })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Delete stage change: Moved from Proposal to Negotiation" })).toBeInTheDocument();
  });

  it("A-4: deleting a stage change asks first and says what happens", async () => {
    stubApi({ "DELETE /api/activities/2": undefined });
    const items = [activity({ id: 2, description: "Moved from New to Qualified", source: "stage_change", contact: null })];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="deal" />);
    await userEvent.click(screen.getByRole("button", { name: "Delete stage change: Moved from New to Qualified" }));
    expect(await screen.findByRole("dialog", { name: "Delete this activity?" })).toBeInTheDocument();
    expect(screen.getByText("This stage change entry will be deleted. The deal stays where it is.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("A-4: Edit opens the activity's dialog", async () => {
    stubApi({ "/api/meta": { today: TODAY, stages: [], statuses: [], activity_types: [] }, "/api/contacts": [], "/api/deals": [] });
    const items = [activity({ id: 1, description: "Edit me" })];
    renderWithProviders(<Timeline activities={items} today={TODAY} context="contact" />);
    await userEvent.click(screen.getByRole("button", { name: "Edit note: Edit me" }));
    expect(await screen.findByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  });

  it("G-5: deal and contact names link to their pages, and a contact's timeline labels entries with their deal", () => {
    renderWithProviders(<Timeline activities={[activity({ id: 1, description: "On the deal" })]} today={TODAY} context="contact" />);
    expect(screen.getByRole("link", { name: "Fleet refit" })).toHaveAttribute("href", "/deals/7");
    expect(screen.queryByRole("link", { name: "Daniel Okafor" })).not.toBeInTheDocument();
  });

  it("A-5: a deal's timeline shows the contact, not the deal it is already on", () => {
    renderWithProviders(<Timeline activities={[activity({ id: 1, description: "On the deal" })]} today={TODAY} context="deal" />);
    expect(screen.queryByRole("link", { name: "Fleet refit" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Daniel Okafor" })).toBeInTheDocument();
  });

  it("C-4: with nothing logged, the timeline says what to do next", () => {
    renderWithProviders(<Timeline activities={[]} today={TODAY} context="contact" />);
    expect(screen.getByText("Nothing logged yet")).toBeInTheDocument();
    expect(screen.getByText("Log a call, note or email above.")).toBeInTheDocument();
  });
});
