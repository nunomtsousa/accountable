import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import { useSave } from "@/api/query";
import type { components } from "@/api/schema";
import type { Activity } from "@/api/types";

type Input = components["schemas"]["ActivityIn"];
type Changes = components["schemas"]["ActivityUpdate"];

export function useContactTimeline(contactId: number) {
  return useQuery({ queryKey: ["contacts", contactId, "timeline"], queryFn: () => api.get<Activity[]>(`/contacts/${contactId}/timeline`) });
}

export function useDealTimeline(dealId: number) {
  return useQuery({ queryKey: ["deals", dealId, "timeline"], queryFn: () => api.get<Activity[]>(`/deals/${dealId}/timeline`) });
}

export function useCreateActivity() {
  return useSave((body: Input) => api.post<Activity>("/activities", body));
}

export function useUpdateActivity() {
  return useSave(({ id, changes }: { id: number; changes: Changes }) => api.patch<Activity>(`/activities/${id}`, changes));
}

export function useDeleteActivity() {
  return useSave((id: number) => api.delete<void>(`/activities/${id}`));
}
