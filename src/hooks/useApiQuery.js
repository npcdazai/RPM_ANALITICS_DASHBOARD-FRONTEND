import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "@/lib/apiClient";
import { REFRESH } from "@/config/env";
import { pollUnlessLive } from "@/lib/liveStatus";

/** Query key for a GET: the path first, so invalidating [path] hits every param variant. */
export function apiKey(path, params) {
  return params ? [path, params] : [path];
}

/**
 * GET an API path with caching, de-duplication, cancellation and polling.
 *
 *   const { data, isPending, error, refetch, lastUpdated } =
 *     useApiQuery("/fees/summary", { params: { date_from, date_to } });
 *
 * - `params` are serialised by axios (scalars only; null/undefined are dropped).
 *   For list-valued params or a query string the backend parses by hand, put the
 *   query string in `path` instead.
 * - `refresh` is the polling interval (REFRESH.live by default, false to disable).
 * - When params change, the previous data stays on screen until the new response
 *   lands (`isPlaceholderData` is true meanwhile), so charts don't flash empty.
 */
export default function useApiQuery(path, { params, refresh = REFRESH.live, enabled = true, select, ...options } = {}) {
  const query = useQuery({
    queryKey: apiKey(path, params),
    queryFn: ({ signal }) => api.get(path, { params, signal }).then((r) => r.data),
    // `refresh` while server push is down; ≥ 5 min safety poll while it is up
    // (LiveSync refetches on every server-side data change).
    refetchInterval: pollUnlessLive(refresh),
    enabled: enabled && Boolean(path),
    placeholderData: keepPreviousData,
    select,
    ...options,
  });
  return {
    ...query,
    lastUpdated: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null,
    refreshInterval: refresh,
  };
}
