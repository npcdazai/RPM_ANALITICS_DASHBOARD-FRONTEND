import { keepPreviousData, useQueries, useQueryClient } from "@tanstack/react-query";
import useApiQuery, { apiKey } from "@/hooks/useApiQuery";
import api from "@/lib/apiClient";
import { REFRESH } from "@/config/env";
import { pollUnlessLive } from "@/lib/liveStatus";

/*
 * Collections MIS endpoints (/api/collections-mis/*). The backend keeps the
 * QuickMoney loan book + repayments in memory (refreshed every 15 min) and
 * computes every figure as of the date asked for; amounts are in rupees.
 */

export const BASE = "/collections-mis";
const path = (p) => `${BASE}/${p}`;
const isMine = (q) => typeof q.queryKey?.[0] === "string" && q.queryKey[0].startsWith(BASE);

/** One GET; `params` null/undefined values are dropped by axios. */
export const useColl = (p, params, opts = {}) =>
  useApiQuery(path(p), { params, refresh: REFRESH.slow, ...opts });

export const useCollMeta = () => useApiQuery(path("meta"), { refresh: REFRESH.slow });

/**
 * Several GETs at once: specs = [[endpoint, params], ...]. Returns {data: [...],
 * isPending, isFetching, error, refetch} — data entries are undefined until loaded.
 */
export function useCollMany(specs, { enabled = true } = {}) {
  const results = useQueries({
    queries: specs.map(([p, params]) => ({
      queryKey: apiKey(path(p), params),
      queryFn: ({ signal }) => api.get(path(p), { params, signal }).then((r) => r.data),
      refetchInterval: pollUnlessLive(REFRESH.slow),
      placeholderData: keepPreviousData,
      enabled,
    })),
  });
  const error = results.find((r) => r.error)?.error || null;
  return {
    data: results.map((r) => r.data),
    isPending: results.some((r) => r.isPending),
    isFetching: results.some((r) => r.isFetching),
    error,
    refetch: () => Promise.all(results.map((r) => r.refetch())),
  };
}

/** "Refresh now": the backend re-pulls the loan book, then every Collections MIS query refetches. */
export function useCollRefresh() {
  const qc = useQueryClient();
  return async () => {
    const r = await api.post(path("refresh"));
    await qc.invalidateQueries({ predicate: isMine });
    return r.data;
  };
}

/** Save "NPA already paid" (rupees) for a settlement month and lender. */
export function useLedgerAdd() {
  const qc = useQueryClient();
  return async (body) => {
    const r = await api.post(path("ledger"), body);
    await qc.invalidateQueries({ predicate: isMine });
    return r.data;
  };
}
