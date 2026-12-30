import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api } from "@/api/client";
import type { DashboardData } from "@/api/types";
import type { Range } from "@/features/dashboard/dashboardData";

/** The dashboard for a range. The last range's figures stay on screen while a new one loads. */
export function useDashboard(months: Range) {
  return useQuery({
    queryKey: ["dashboard", months],
    queryFn: () => api.get<DashboardData>("/dashboard", { months }),
    placeholderData: keepPreviousData,
  });
}
