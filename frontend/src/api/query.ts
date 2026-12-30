import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/api/client";

/**
 * After any save or delete, every query is refreshed except:
 * - `meta`, which never changes;
 * - the "impact" counts shown in a delete dialog, which are fetched fresh each time it opens;
 * - anything under `skip`: a deleted record's own queries, which would only come back as a 404.
 */
export function refreshData(queryClient: QueryClient, skip?: readonly unknown[]) {
  return queryClient.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] !== "meta" &&
      !queryKey.includes("impact") &&
      !(skip && skip.every((part, index) => queryKey[index] === part)),
  });
}

/** A mutation that refreshes the data when it succeeds. */
export function useSave<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: {
    /** Query keys to leave alone when refreshing, for example the deleted record's own. */
    skipRefresh?: (variables: TVariables) => readonly unknown[];
    onSuccess?: (data: TData, variables: TVariables) => void;
  },
) {
  const queryClient = useQueryClient();
  return useMutation<TData, ApiError, TVariables>({
    mutationFn,
    onSuccess: async (data, variables) => {
      await refreshData(queryClient, options?.skipRefresh?.(variables));
      options?.onSuccess?.(data, variables);
    },
  });
}
