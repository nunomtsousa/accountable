import type { Contact } from "@/api/types";
import { STATUS_LABEL } from "@/features/contacts/StatusChip";

/** C-3: the box matches name, email, phone, job title, organization and status. */
export function contactSearchText(c: Contact) {
  return [c.name, c.email, c.phone, c.job_title, c.organization?.name, STATUS_LABEL[c.status]];
}
