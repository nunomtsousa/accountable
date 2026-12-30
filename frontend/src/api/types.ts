import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export type Organization = Schemas["OrganizationOut"];
export type OrganizationDetail = Schemas["OrganizationDetail"];
export type OrganizationImpact = Schemas["OrganizationImpact"];
export type Contact = Schemas["ContactOut"];
export type ContactDetail = Schemas["ContactDetail"];
export type ContactImpact = Schemas["ContactImpact"];
export type Deal = Schemas["DealOut"];
export type DealImpact = Schemas["DealImpact"];
export type Activity = Schemas["ActivityOut"];
export type Ref = Schemas["Ref"];
export type DashboardData = Schemas["Dashboard"];
