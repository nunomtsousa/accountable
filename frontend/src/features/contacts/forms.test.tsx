import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { Contact } from "@/api/types";
import { ContactFormDialog } from "@/features/contacts/ContactFormDialog";
import { renderWithProviders, stubApi } from "@/test/render";

const created: Contact = {
  id: 30,
  name: "Ada Lovelace",
  email: null,
  phone: null,
  job_title: null,
  status: "lead",
  organization: null,
  created_at: "2026-12-29T09:00:00Z",
  updated_at: "2026-12-29T09:00:00Z",
};

describe("contact form", () => {
  it("C-1: a new contact starts as a lead, and the name is required", async () => {
    const api = stubApi({ "/api/organizations": [], "POST /api/contacts": created });
    renderWithProviders(<ContactFormDialog onClose={() => {}} />);
    expect(screen.getByLabelText("Status")).toHaveValue("lead");
    await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
    expect(await screen.findByText("Enter the contact’s name")).toBeInTheDocument();
    expect(api.writes()).toEqual([]);
  });

  it("G-3: Enter saves, and empty optional fields are sent as nothing, not as blank text", async () => {
    const api = stubApi({ "/api/organizations": [], "POST /api/contacts": created, "/api/contacts": [] });
    renderWithProviders(<ContactFormDialog onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Name/), "Ada Lovelace{Enter}");
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toEqual({
      name: "Ada Lovelace",
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: "lead",
    });
  });

  it("C-1: an edit sends only the fields that changed", async () => {
    const contact: Contact = { ...created, email: "ada@example.net", organization: null };
    const api = stubApi({ "/api/organizations": [], "PATCH /api/contacts/30": { ...contact, job_title: "Analyst" } });
    renderWithProviders(<ContactFormDialog contact={contact} onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Job title"), "Analyst");
    await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0].body).toEqual({ job_title: "Analyst" });
  });

  it("C-1: a 422 on a field appears next to that field", async () => {
    stubApi({
      "/api/organizations": [],
      "POST /api/contacts": () =>
        new Response(JSON.stringify({ detail: [{ loc: ["body", "status"], msg: "Input should be 'lead', 'qualified' or 'customer'", type: "x" }] }), {
          status: 422,
          headers: { "Content-Type": "application/json" },
        }),
    });
    renderWithProviders(<ContactFormDialog onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Name/), "Ada");
    await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
    expect(await screen.findByText("Input should be 'lead', 'qualified' or 'customer'")).toBeInTheDocument();
  });
});
