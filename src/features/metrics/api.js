import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import useApiQuery, { apiKey } from "@/hooks/useApiQuery";
import api from "@/lib/apiClient";

/*
 * Metrics endpoints: sign-ups, profile (KYC), fees, disbursements, repayments.
 * The Fees page also charts `/overview/hourly-fees` — it imports `useHourlyFees`
 * from features/overview/api so both pages share one cache entry.
 */

export const useSignupsSummary = () => useApiQuery("/signups/summary");

export const useKycSummary = () => useApiQuery("/kyc/summary");

/** IST range params for the summary endpoints (both ends or none). */
export const rangeParams = (dateFrom, dateTo) =>
  dateFrom && dateTo ? { date_from: dateFrom, date_to: dateTo } : undefined;

/**
 * Fee collection summary for the selected IST range (11-Dec-2026): headline
 * totals, daily rows and the lender `range_*` bucket follow the date chips;
 * the lender today / yesterday buckets end on `dateTo`.
 */
export const useFeesSummary = (dateFrom, dateTo) =>
  useApiQuery("/fees/summary", { params: rangeParams(dateFrom, dateTo) });

/** 15-Dec-2026: `lender` narrows every figure. The `lenders` list it returns
 *  stays unfiltered, so it can keep populating the dropdown. */
export const useDisbursementsSummary = (dateFrom, dateTo, lender) =>
  useApiQuery("/disbursements/summary", {
    params: { ...(rangeParams(dateFrom, dateTo) || {}), ...(lender ? { lender } : {}) },
  });

/**
 * Disbursement status breakdown for an IST range (15-Dec-2026): applications
 * AND distinct customers per status. `counted` reconciles with the summary
 * range total_disbursed. Rows with no disbursed_at (today: every pending row)
 * arrive under `backlog` as point-in-time counts, NOT range-filtered.
 */
export const useDisbursementStatusRange = (dateFrom, dateTo, lender) =>
  useApiQuery("/disbursements/status-range", {
    params: { ...(rangeParams(dateFrom, dateTo) || {}), ...(lender ? { lender } : {}) },
  });

/** Per-hour disbursement counts for today vs yesterday. Live rail on the page. */
export const useHourlyDisbursements = (lender) =>
  useApiQuery("/disbursements/hourly", { params: lender ? { lender } : undefined });

/*
 * Rejection Analysis v2 (analytics.journey_facts).
 * Every view comes in two requests: the main payload (renders the page) and
 * an `/extra` payload (bureau-score bands + segments, the slowest part), so
 * the page appears before the heavy part finishes. Param builders are shared
 * so prefetches hit exactly the same cache entries as the hooks.
 *   filters = { dateFrom, dateTo, basis: "cohort"|"event", lender, channel }
 */
const filterParams = ({ dateFrom, dateTo, basis, lender, channel }) => ({
  date_from: dateFrom && dateTo ? dateFrom : undefined,
  date_to: dateFrom && dateTo ? dateTo : undefined,
  basis: basis || undefined,
  lender: lender || undefined,
  channel: channel || undefined,
});
const drillParams = ({ category, reason, subset, ...filters }) => ({
  category: category || undefined, reason: reason || undefined, subset: subset || undefined,
  ...filterParams(filters),
});

/** Overview; `categories` (drill-down chips) go as a comma list. */
export const useRejectionsAnalysis = ({ categories, ...filters }) =>
  useApiQuery("/rejections/analysis", {
    params: { ...filterParams(filters), categories: categories?.length ? categories.join(",") : undefined },
  });

/** Overview, slow half: bureau-score bands and segments (ignores the chips). */
export const useRejectionsAnalysisExtra = (filters) =>
  useApiQuery("/rejections/analysis/extra", { params: filterParams(filters) });

/**
 * Deep analysis behind a KPI card, a category or a reason (click-through).
 * All of category / reason / subset are optional; same filters as the page.
 */
export const useRejectionDrill = (slice) => useApiQuery("/rejections/drill", { params: drillParams(slice) });

/** Deep-dive, slow half: segments and bureau-score bands. */
export const useRejectionDrillExtra = (slice) => useApiQuery("/rejections/drill/extra", { params: drillParams(slice) });

/**
 * Warm the deep-dives a user is most likely to open next (one at a time, so
 * the shared database is not hit by a burst). Prefetched data lands in the
 * same React Query entries the deep-dive hooks read, and in the server cache.
 */
export function usePrefetchRejectionDrills(filters, slices, enabled) {
  const qc = useQueryClient();
  const key = JSON.stringify([filterParams(filters), slices]);
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    (async () => {
      for (const slice of slices) {
        if (cancelled) return;
        const params = drillParams({ ...slice, ...filters });
        await qc.prefetchQuery({
          queryKey: apiKey("/rejections/drill", params),
          queryFn: ({ signal }) => api.get("/rejections/drill", { params, signal }).then((r) => r.data),
          staleTime: 5 * 60 * 1000,
        }).catch(() => {});
      }
    })();
    return () => { cancelled = true; };
    // `key` captures filters + slices; the objects themselves change identity every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
}

export const useRejectionsSummary = (dateFrom, dateTo) =>
  useApiQuery(
    `/rejections/summary${dateFrom && dateTo ? `?date_from=${dateFrom}&date_to=${dateTo}` : ""}`,
  );

/**
 * Gateway collections. The lender-report hooks that used to live here
 * (lender summary, uploaded reports, upload history, upload/delete mutations)
 * were removed with the upload feature — their endpoints no longer exist.
 */
export const useRepaymentsSummary = (dateFrom, dateTo) =>
  useApiQuery("/repayments/summary", { params: rangeParams(dateFrom, dateTo) });
