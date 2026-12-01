import useApiQuery from "@/hooks/useApiQuery";

/*
 * Metrics endpoints: sign-ups, profile (KYC), fees, disbursements, repayments.
 * The Fees page also charts `/overview/hourly-fees` — it imports `useHourlyFees`
 * from features/overview/api so both pages share one cache entry.
 */

export const useSignupsSummary = () => useApiQuery("/signups/summary");

export const useKycSummary = () => useApiQuery("/kyc/summary");

/**
 * Fee collection summary. The dated variant
 * (`/fees/summary?date_from=…&date_to=…`) is deliberately not requested: the
 * date chips on the page pick pre-computed buckets out of this one response.
 */
export const useFeesSummary = () => useApiQuery("/fees/summary");

export const useDisbursementsSummary = () => useApiQuery("/disbursements/summary");

/** Per-hour disbursement counts for today vs yesterday. Live rail on the page. */
export const useHourlyDisbursements = () => useApiQuery("/disbursements/hourly");

/**
 * Rejection Analysis v2 (analytics.journey_facts). `filters`:
 *   { dateFrom, dateTo, basis: "cohort"|"event", lender, channel, categories: [] }
 * Empty values are dropped; categories go as a comma list.
 */
export const useRejectionsAnalysis = ({ dateFrom, dateTo, basis, lender, channel, categories }) =>
  useApiQuery("/rejections/analysis", {
    params: {
      date_from: dateFrom && dateTo ? dateFrom : undefined,
      date_to: dateFrom && dateTo ? dateTo : undefined,
      basis: basis || undefined,
      lender: lender || undefined,
      channel: channel || undefined,
      categories: categories?.length ? categories.join(",") : undefined,
    },
  });

export const useRejectionsSummary = (dateFrom, dateTo) =>
  useApiQuery(
    `/rejections/summary${dateFrom && dateTo ? `?date_from=${dateFrom}&date_to=${dateTo}` : ""}`,
  );

/**
 * Gateway collections. The lender-report hooks that used to live here
 * (lender summary, uploaded reports, upload history, upload/delete mutations)
 * were removed with the upload feature — their endpoints no longer exist.
 */
export const useRepaymentsSummary = () => useApiQuery("/repayments/summary");
