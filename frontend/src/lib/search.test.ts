import { describe, expect, it } from "vitest";

import { contactSearchText } from "@/features/contacts/search";
import { dealSearchText } from "@/features/deals/search";
import { organizationSearchText } from "@/features/organizations/search";
import { matchesSearch } from "@/lib/search";

describe("matchesSearch", () => {
  const fields = ["Harbor & Pine Logistics", "Logistics", null, undefined, 42];

  it("ignores case and finds text inside any field", () => {
    expect(matchesSearch(fields, "HARBOR")).toBe(true);
    expect(matchesSearch(fields, "logist")).toBe(true);
    expect(matchesSearch(fields, "42")).toBe(true);
  });

  it("needs every word to be found, in any order and in any field", () => {
    expect(matchesSearch(["Maria Santos", "Harbor & Pine"], "pine maria")).toBe(true);
    expect(matchesSearch(["Maria Santos", "Harbor & Pine"], "pine daniel")).toBe(false);
  });

  it("matches everything when the box is empty or blank", () => {
    expect(matchesSearch(fields, "")).toBe(true);
    expect(matchesSearch(fields, "   ")).toBe(true);
  });

  it("does not match text that isn't there", () => {
    expect(matchesSearch(fields, "null")).toBe(false);
    expect(matchesSearch(fields, "undefined")).toBe(false);
  });
});

describe("each table's search fields", () => {
  const organization = {
    id: 1,
    name: "Harbor & Pine Logistics",
    website: "https://www.harborpine.example",
    industry: "Logistics",
    notes: "Buys through the procurement team",
    contact_count: 2,
    deal_count: 4,
    created_at: "",
    updated_at: "",
  };

  it("O-2: the organization search matches name, industry, website and notes, and nothing else", () => {
    const text = organizationSearchText(organization);
    expect(matchesSearch(text, "pine")).toBe(true);
    expect(matchesSearch(text, "logistics")).toBe(true);
    expect(matchesSearch(text, "harborpine.example")).toBe(true);
    expect(matchesSearch(text, "procurement")).toBe(true);
    expect(matchesSearch(text, "4")).toBe(false);
  });

  it("C-3: the contact search matches name, email, phone, job title, organization and status", () => {
    const text = contactSearchText({
      id: 3,
      name: "Daniel Okafor",
      email: "daniel@harborpine.example",
      phone: "+1 555 0142",
      job_title: "Head of procurement",
      status: "qualified",
      organization: { id: 1, name: "Harbor & Pine Logistics" },
      created_at: "",
      updated_at: "",
    });
    expect(matchesSearch(text, "okafor")).toBe(true);
    expect(matchesSearch(text, "daniel@harbor")).toBe(true);
    expect(matchesSearch(text, "555 0142")).toBe(true);
    expect(matchesSearch(text, "procurement")).toBe(true);
    expect(matchesSearch(text, "pine qualified")).toBe(true);
    expect(matchesSearch(text, "customer")).toBe(false);
  });

  it("DL-3: the deal search matches name, organization, main contact and stage", () => {
    const text = dealSearchText({
      id: 7,
      name: "Fleet refit",
      organization: { id: 1, name: "Harbor & Pine Logistics" },
      main_contact: { id: 3, name: "Daniel Okafor" },
      stage: "negotiation",
      value: 72000,
      probability: 75,
      expected_revenue: 54000,
      close_date: null,
      position: 0,
      is_late: false,
      days_late: 0,
      created_at: "",
      updated_at: "",
    });
    expect(matchesSearch(text, "fleet")).toBe(true);
    expect(matchesSearch(text, "harbor")).toBe(true);
    expect(matchesSearch(text, "okafor")).toBe(true);
    expect(matchesSearch(text, "negotiation")).toBe(true);
    expect(matchesSearch(text, "72000")).toBe(false);
  });
});
