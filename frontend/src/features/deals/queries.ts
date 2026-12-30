import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import { useSave } from "@/api/query";
import type { components } from "@/api/schema";
import type { Deal, DealImpact } from "@/api/types";

type Input = components["schemas"]["DealIn"];
type Changes = components["schemas"]["DealUpdate"];

export const dealsKey = ["deals"] as const;

export function useDeals() {
  return useQuery({ queryKey: dealsKey, queryFn: () => api.get<Deal[]>("/deals") });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ["deals", id], queryFn: () => api.get<Deal>(`/deals/${id}`) });
}

/** What deleting would do. Always fresh, because it is shown in the confirmation. */
export function useDealImpact(id: number | null) {
  return useQuery({
    queryKey: ["deals", id, "impact"],
    queryFn: () => api.get<DealImpact>(`/deals/${id}/impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCreateDeal() {
  return useSave((body: Input) => api.post<Deal>("/deals", body));
}

/** Send only the fields that changed: an untouched probability or close date must never look like a choice. */
export function useUpdateDeal() {
  return useSave(({ id, changes }: { id: number; changes: Changes }) => api.patch<Deal>(`/deals/${id}`, changes));
}

export function useDeleteDeal() {
  return useSave((id: number) => api.delete<void>(`/deals/${id}`), { skipRefresh: (id) => ["deals", id] });
}
