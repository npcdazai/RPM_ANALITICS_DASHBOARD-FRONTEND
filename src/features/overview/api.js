import useApiQuery from "@/hooks/useApiQuery";
import { REFRESH } from "@/config/env";

/*
 * Overview endpoints. The two hourly series are also used by the Trends and
 * Fees pages — they import these hooks so all three share one cache entry.
 */

export const useHourlySignups = () => useApiQuery("/overview/hourly");
export const useHourlyFees = () => useApiQuery("/overview/hourly-fees");

export const useOverviewKpis = () => useApiQuery("/overview/kpis");
export const useOverviewToday = () => useApiQuery("/overview/today");
export const useOverviewMonthly = () => useApiQuery("/overview/monthly");

/**
 * Platform (Web/App) split for the selected range. Reloads when the date
 * pickers change, not on a timer.
 */
export const usePlatformSummary = (dateFrom, dateTo) =>
  useApiQuery(`/overview/platform-summary?date_from=${dateFrom}&date_to=${dateTo}`, {
    refresh: REFRESH.off,
  });
