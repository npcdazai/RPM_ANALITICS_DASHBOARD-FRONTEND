import useApiQuery from "@/hooks/useApiQuery";
import { REFRESH } from "@/config/env";

/*
 * KPI explorer endpoints (backend app/routers/kpis.py). The heavy ones are
 * cached server-side (stale-while-revalidate); here they refresh on the
 * normal live cadence only for the overview cards.
 */
export const useKpiSummary = (params) => useApiQuery("/kpis/summary", { params });

export const useKpiOptions = (params) =>
  useApiQuery("/kpis/options", {
    params: { date_from: params.date_from, date_to: params.date_to },
    refresh: REFRESH.off,
    staleTime: 10 * 60 * 1000,
  });

export const useKpiDetail = (kpi, params) =>
  useApiQuery(kpi ? `/kpis/${encodeURIComponent(kpi)}` : null, { params, refresh: REFRESH.off });

export const useKpiDrill = (kpi, dim, value, params) =>
  useApiQuery(kpi ? `/kpis/${encodeURIComponent(kpi)}/drill` : null, {
    params: { ...params, dim, value },
    refresh: REFRESH.off,
    enabled: Boolean(dim && value),
  });
