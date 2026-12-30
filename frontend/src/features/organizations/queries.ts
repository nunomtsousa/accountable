import { useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import { useSave } from "@/api/query";
import type { components } from "@/api/schema";
import type { Organization, OrganizationDetail, OrganizationImpact } from "@/api/types";

type Input = components["schemas"]["OrganizationIn"];
type Changes = components["schemas"]["OrganizationUpdate"];

export function useOrganizations() {
  return useQuery({ queryKey: ["organizations"], queryFn: () => api.get<Organization[]>("/organizations") });
}

export function useOrganization(id: number) {
  return useQuery({ queryKey: ["organizations", id], queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`) });
}

/** What deleting would leave behind. Always fresh, because it is shown in the confirmation. */
export function useOrganizationImpact(id: number | null) {
  return useQuery({
    queryKey: ["organizations", id, "impact"],
    queryFn: () => api.get<OrganizationImpact>(`/organizations/${id}/impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useCreateOrganization() {
  return useSave((body: Input) => api.post<Organization>("/organizations", body));
}

export function useUpdateOrganization() {
  return useSave(({ id, changes }: { id: number; changes: Changes }) => api.patch<Organization>(`/organizations/${id}`, changes));
}

export function useDeleteOrganization() {
  return useSave((id: number) => api.delete<void>(`/organizations/${id}`), { skipRefresh: (id) => ["organizations", id] });
}
