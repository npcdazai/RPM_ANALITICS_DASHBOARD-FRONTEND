import { useMemo } from "react";
import { formatNumber, fmtCompact } from "@/lib/format";
import { useKpiDetail } from "@/features/kpis/api";

/*
 * Region (state) split of the selected date range for the Dashboard's
 * "By Region" tab. Reads the KPI detail endpoints (journey records, region
 * captured at KYC; cached server-side and shared with the KPI pages).
 */
export const REGION_COLS = [
  { kpi: "signups", label: "Sign Ups", fmt: formatNumber },
  { kpi: "fees", label: "Fees Paid", fmt: formatNumber },
  { kpi: "disbursals", label: "Disbursals", fmt: formatNumber },
  { kpi: "disbursed_amount", label: "Amount Disbursed", fmt: (v) => fmtCompact(Math.round(v)), money: true },
  { kpi: "repayments", label: "Repayments", fmt: formatNumber },
];
export const NOT_CAPTURED = "Not captured";

export default function useRegionData(dateFrom, dateTo) {
  const params = { date_from: dateFrom, date_to: dateTo };
  // One hook per column, always in the same order.
  const q0 = useKpiDetail(REGION_COLS[0].kpi, params);
  const q1 = useKpiDetail(REGION_COLS[1].kpi, params);
  const q2 = useKpiDetail(REGION_COLS[2].kpi, params);
  const q3 = useKpiDetail(REGION_COLS[3].kpi, params);
  const q4 = useKpiDetail(REGION_COLS[4].kpi, params);
  const queries = [q0, q1, q2, q3, q4];
  const datas = queries.map((q) => q.data);

  const derived = useMemo(() => {
    const byRegion = new Map();
    const totals = {};
    REGION_COLS.forEach((c, i) => {
      for (const it of datas[i]?.breakdowns?.region ?? []) {
        const row = byRegion.get(it.value) ?? { region: it.value };
        row[c.kpi] = it.v ?? 0;
        row[`${c.kpi}_prev`] = it.prev ?? 0;
        byRegion.set(it.value, row);
        totals[c.kpi] = (totals[c.kpi] ?? 0) + (it.v ?? 0);
      }
    });
    const all = [...byRegion.values()];
    const unknown = all.find((r) => r.region === NOT_CAPTURED) ?? null;
    const rows = all.filter((r) => r.region !== NOT_CAPTURED);
    const coverage = Object.fromEntries(REGION_COLS.map((c) => {
      const t = totals[c.kpi] ?? 0;
      return [c.kpi, t ? Math.round((1 - (unknown?.[c.kpi] ?? 0) / t) * 100) : null];
    }));
    return { rows, unknown, totals, coverage };
  }, datas); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    ...derived,
    loading: queries.some((q) => q.isPending || q.isPlaceholderData),
    error: queries.find((q) => q.isError && !q.data)?.error ?? null,
    refetch: () => queries.forEach((q) => q.refetch()),
  };
}
