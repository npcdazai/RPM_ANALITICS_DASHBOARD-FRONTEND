import { useQuery } from "@tanstack/react-query";
import useApiQuery, { apiKey } from "@/hooks/useApiQuery";
import api from "@/lib/apiClient";
import { REFRESH } from "@/config/env";
import { pollUnlessLive } from "@/lib/liveStatus";

/*
 * Analytics endpoints. Everything here is read-only.
 *
 * The hourly series live in features/overview/api.js — pages import those hooks
 * directly so Overview and Fees share one cache entry and one request.
 */

/* ---------------------------------------------------------------- Funnel -- */

/**
 * Funnel stages for a date range.
 *
 * The query string is built into the path by hand rather than serialised from
 * an object: the backend pre-warms its cache for exactly
 * `?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` ("last 30 days" and "month to
 * date"), so the parameter names, order and format must not drift or the warm
 * cache stops being hit. An empty range means all time and sends no params.
 *
 * `mode` is "activity" (events in the range, ties to the KPI cards; ~2s) or
 * "cohort" (users who signed up in the range, ties to the ops report; ~7s).
 * `timeout: 0` and a stale time as long as the poll interval — refetching
 * faster than the query runs is pure waste. Data is not carried across a
 * date or mode change, so the previous range's numbers are never shown under
 * the new label.
 */
export function useFunnelStages(dateFrom, dateTo, mode = "activity") {
  const params = new URLSearchParams({ mode });
  if (dateFrom && dateTo) {
    params.set("date_from", dateFrom);
    params.set("date_to", dateTo);
  }
  const path = `/funnel/stages?${params}`;
  const query = useQuery({
    queryKey: apiKey(path),
    queryFn: ({ signal }) => api.get(path, { timeout: 0, signal }).then((r) => r.data),
    refetchInterval: pollUnlessLive(REFRESH.slow),
    staleTime: REFRESH.slow,
  });
  return {
    ...query,
    lastUpdated: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : null,
    refreshInterval: REFRESH.slow,
  };
}

/** Monthly funnel breakdown. Loaded alongside the stages, so the same cadence. */
export const useFunnelMonthly = () => useApiQuery("/funnel/monthly", { refresh: REFRESH.slow });

/**
 * Current standing of applications that paid an assessment fee in the range:
 * where each one sits right now, counted once. Built by hand for the same
 * reason as `useFunnelStages` — the parameter names, order and format are part
 * of the backend's cache key and must not drift. An empty range means all time
 * and sends no params.
 */
export function useFunnelStanding(dateFrom, dateTo) {
  const qs = dateFrom && dateTo ? `?date_from=${dateFrom}&date_to=${dateTo}` : "";
  return useApiQuery(`/funnel/standing${qs}`, { refresh: REFRESH.slow });
}

/* ------------------------------------------------------------------- UTM -- */

export const useUtmSources = () => useApiQuery("/utm/sources");
export const useUtmMediums = () => useApiQuery("/utm/mediums");
export const useUtmCampaigns = () => useApiQuery("/utm/campaigns");

/* -------------------------------------------------------------- Campaign -- */

/** Quick.Money WhatsApp campaign KPIs (LeadOps). Empty filters are omitted. */
export function useCampaignSummary({ dateFrom, dateTo, entity, segment }) {
  const params = new URLSearchParams();
  if (dateFrom && dateTo) {
    params.set("date_from", dateFrom);
    params.set("date_to", dateTo);
  }
  if (entity) params.set("entity", entity);
  if (segment) params.set("segment", segment);
  // the campaign list is paged from /campaign/list (PagedDataTable), not shipped here
  params.set("campaigns", "false");
  const qs = params.toString();
  return useApiQuery(`/campaign/summary${qs ? `?${qs}` : ""}`);
}

/** Filters for the paged campaign list (same filters as the summary). */
export function campaignListParams({ dateFrom, dateTo, entity, segment }) {
  return {
    ...(dateFrom && dateTo ? { date_from: dateFrom, date_to: dateTo } : {}),
    ...(entity ? { entity } : {}),
    ...(segment ? { segment } : {}),
  };
}

/* -------------------------------------------------------------- Products -- */

export const useDropoffSummary = () => useApiQuery("/dropoff/summary");
export const useCreditSummary = () => useApiQuery("/credit/summary");
export const useBreSummary = () => useApiQuery("/bre/summary");
