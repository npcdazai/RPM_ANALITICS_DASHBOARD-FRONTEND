import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import ErrorState from "@/components/ErrorState";
import { formatNumber, fmtCompact } from "@/lib/format";
import { useKpiDetail } from "@/features/kpis/api";
import { drillPath } from "@/features/kpis/catalog";

/*
 * "By Region" on the Dashboard: the selected date range split by state
 * (journey records, region captured at KYC). Every number opens that KPI's
 * drill-down for the state (/kpi/<kpi>/region?item=<state>&date_from=…).
 * Reads the KPI detail endpoints (cached, shared with the KPI pages).
 */
const COLS = [
  { kpi: "signups", label: "Sign Ups", fmt: formatNumber },
  { kpi: "fees", label: "Fees Paid", fmt: formatNumber },
  { kpi: "disbursals", label: "Disbursals", fmt: formatNumber },
  { kpi: "disbursed_amount", label: "Amount Disbursed", fmt: (v) => fmtCompact(Math.round(v)) },
  { kpi: "repayments", label: "Repayments", fmt: formatNumber },
];
const NOT_CAPTURED = "Not captured";
const TOP = 12;

export default function RegionBreakdown({ dateFrom, dateTo, rangeLabel }) {
  const params = { date_from: dateFrom, date_to: dateTo };
  // Hooks in a fixed order (one per column).
  const q0 = useKpiDetail(COLS[0].kpi, params);
  const q1 = useKpiDetail(COLS[1].kpi, params);
  const q2 = useKpiDetail(COLS[2].kpi, params);
  const q3 = useKpiDetail(COLS[3].kpi, params);
  const q4 = useKpiDetail(COLS[4].kpi, params);
  const queries = [q0, q1, q2, q3, q4];
  const [showAll, setShowAll] = useState(false);

  const loading = queries.some((q) => q.isPending || q.isPlaceholderData);
  const failed = queries.find((q) => q.isError && !q.data);
  const datas = queries.map((q) => q.data);

  const { rows, unknown, coverage } = useMemo(() => {
    const byRegion = new Map();
    const totals = {};
    COLS.forEach((c, i) => {
      for (const it of datas[i]?.breakdowns?.region ?? []) {
        const row = byRegion.get(it.value) ?? { region: it.value };
        row[c.kpi] = it.v ?? 0;
        byRegion.set(it.value, row);
        totals[c.kpi] = (totals[c.kpi] ?? 0) + (it.v ?? 0);
      }
    });
    const all = [...byRegion.values()];
    const known = all
      .filter((r) => r.region !== NOT_CAPTURED)
      .sort((a, b) => (b.disbursals ?? 0) - (a.disbursals ?? 0) || (b.fees ?? 0) - (a.fees ?? 0));
    const unk = all.find((r) => r.region === NOT_CAPTURED);
    // share of each KPI whose region is known
    const cov = Object.fromEntries(COLS.map((c) => {
      const t = totals[c.kpi] ?? 0;
      return [c.kpi, t ? Math.round((1 - (unk?.[c.kpi] ?? 0) / t) * 100) : null];
    }));
    return { rows: known, unknown: unk, coverage: cov };
  }, datas); // eslint-disable-line react-hooks/exhaustive-deps

  const search = `?date_from=${dateFrom}&date_to=${dateTo}`;
  const cell = (row, c) => {
    const v = row[c.kpi];
    if (!v) return <span className="text-gray-300">—</span>;
    return (
      <Link to={drillPath(c.kpi, "region", row.region, search)} title={`${c.label} in ${row.region}: open the breakdown`}
        className="hover:text-primary-700 hover:underline underline-offset-2">
        {c.fmt(v)}
      </Link>
    );
  };
  const shown = showAll ? rows : rows.slice(0, TOP);

  return (
    <div className="card overflow-hidden" data-testid="region-breakdown">
      <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-primary-500" aria-hidden="true" />
          <span className="text-sm font-semibold text-gray-700">By Region: {rangeLabel}</span>
          <span className="text-xs text-gray-400">states, ranked by disbursals · click a number for details</span>
        </div>
      </div>
      {failed ? (
        <div className="p-4"><ErrorState compact error={failed.error} onRetry={() => queries.forEach((q) => q.refetch())} /></div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Region</th>
                {COLS.map((c) => (
                  <th key={c.kpi} className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-5 py-3"><span className="block h-4 w-32 rounded bg-gray-100 animate-pulse" /></td>
                      {COLS.map((c) => (
                        <td key={c.kpi} className="px-5 py-3"><span className="ml-auto block h-4 w-14 rounded bg-gray-100 animate-pulse" /></td>
                      ))}
                    </tr>
                  ))
                : shown.length === 0 ? (
                    <tr><td colSpan={COLS.length + 1} className="px-5 py-8 text-center text-sm text-gray-400">
                      No region recorded for this period
                    </td></tr>
                  ) : shown.map((r, i) => (
                    <tr key={r.region} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-5 py-3 font-medium text-gray-700">{r.region}</td>
                      {COLS.map((c) => (
                        <td key={c.kpi} className="text-right px-5 py-3 font-semibold text-gray-900 tabular-nums">{cell(r, c)}</td>
                      ))}
                    </tr>
                  ))}
              {!loading && unknown && (
                <tr className="border-t border-gray-100 bg-gray-50/70">
                  <td className="px-5 py-3 text-gray-500" title="Journeys that never reached KYC, where the region is captured">
                    {NOT_CAPTURED}
                  </td>
                  {COLS.map((c) => (
                    <td key={c.kpi} className="text-right px-5 py-3 text-gray-500 tabular-nums">{cell(unknown, c)}</td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <div className="px-5 py-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
        <span>
          Region is captured at KYC, so it is known for{" "}
          {COLS.filter((c) => coverage[c.kpi] != null)
            .map((c) => `${coverage[c.kpi]}% of ${c.label.toLowerCase()}`).join(", ") || "—"}.
          {" "}From journey records, which can differ slightly from the cards above.
        </span>
        {!loading && rows.length > TOP && (
          <button type="button" onClick={() => setShowAll((v) => !v)} className="font-semibold text-primary-600 hover:text-primary-800">
            {showAll ? `Show top ${TOP}` : `Show all ${rows.length} regions`}
          </button>
        )}
      </div>
    </div>
  );
}
