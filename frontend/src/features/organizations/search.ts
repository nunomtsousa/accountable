import type { Organization } from "@/api/types";

/** O-2: the box matches name, industry, website and notes. */
export function organizationSearchText(o: Organization) {
  return [o.name, o.industry, o.website, o.notes];
}
