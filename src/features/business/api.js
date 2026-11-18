import useApiQuery from "@/hooks/useApiQuery";

/**
 * Executive overview payload. Response shape mirrors the Manish MIS portal's
 * `intel.metrics.page_overview`:
 *
 *   {
 *     filters: { d0, d1, channel, lender, basis },
 *     kpis: [{ label, value, fmt, note, group?, pending? }],
 *     sections: [{ type, title, columns, rows, note? }],
 *   }
 *
 * `group` opens a new KPI group when present; the page renders KPIs in order
 * and starts a new section header each time `group` changes.
 */
export function useExecutiveOverview({ dateFrom, dateTo, channel, lender, basis = "cohort" }) {
  return useApiQuery("/business/executive-overview", {
    params: {
      date_from: dateFrom,
      date_to: dateTo,
      channel,
      lender,
      basis,
    },
  });
}
