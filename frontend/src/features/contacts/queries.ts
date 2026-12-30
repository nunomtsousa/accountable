import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import { useSave } from "@/api/query";
import type { components } from "@/api/schema";
import type { Contact, ContactDetail, ContactImpact } from "@/api/types";

type Input = components["schemas"]["ContactIn"];
type Changes = components["schemas"]["ContactUpdate"];

export function useContacts() {
  return useQuery({ queryKey: ["contacts"], queryFn: () => api.get<Contact[]>("/contacts") });
}

export function useContact(id: number) {
  return useQuery({ queryKey: ["contacts", id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
}

/** What deleting would do. Always fresh, because it is shown in the confirmation. */
export function useContactImpact(id: number | null) {
  return useQuery({
    queryKey: ["contacts", id, "impact"],
    queryFn: () => api.get<ContactImpact>(`/contacts/${id}/impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCreateContact() {
  return useSave((body: Input) => api.post<Contact>("/contacts", body));
}

export function useUpdateContact() {
  return useSave(({ id, changes }: { id: number; changes: Changes }) => api.patch<Contact>(`/contacts/${id}`, changes));
}

export function useDeleteContact() {
  return useSave((id: number) => api.delete<void>(`/contacts/${id}`), { skipRefresh: (id) => ["contacts", id] });
}
