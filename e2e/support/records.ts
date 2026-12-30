/** Shapes of API records the specs read. Only the fields the specs use. */
import type { APIRequestContext } from "@playwright/test";

import { get } from "./api";

export interface Org {
  id: number;
  name: string;
  industry: string | null;
  website: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
}

export interface Ref {
  id: number;
  name: string;
}

export interface Contact {
  id: number;
  name: string;
  status: "lead" | "qualified" | "customer";
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization: Ref | null;
}

export interface Deal {
  id: number;
  name: string;
  stage: "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  days_late: number;
  organization: Ref | null;
  main_contact: Ref | null;
}

export interface Activity {
  id: number;
  type: "note" | "call" | "email";
  description: string;
  occurred_at: string;
  contact: Ref | null;
  deal: Ref | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  follow_up_state: "overdue" | "today" | "upcoming" | "done" | null;
  source: "user" | "stage_change";
}

export const organizations = (request: APIRequestContext) => get<Org[]>(request, "/organizations");
export const contacts = (request: APIRequestContext) => get<Contact[]>(request, "/contacts");
export const deals = (request: APIRequestContext) => get<Deal[]>(request, "/deals");

/** Sort the way the tables do: by text, ignoring case, numbers in order. */
export function byName<T extends { name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }));
}
