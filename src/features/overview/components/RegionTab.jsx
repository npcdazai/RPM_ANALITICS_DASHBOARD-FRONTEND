import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, MapPin, Trophy, Wallet, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import KPICard from "@/components/common/KPICard";
import ChartCard from "@/components/ChartCard";
import ErrorState from "@/components/ErrorState";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { drillPath } from "@/features/kpis/catalog";
import { useKpiOptions } from "@/features/kpis/api";
import RegionKpis from "./RegionKpis";
import useRegionData, { NOT_CAPTURED, REGION_COLS } from "../useRegionData";

/*
 * Dashboard tab "By Region": the selected date range split by state.
 * Every bar, card and number opens that KPI's region drill-down
 * (/kpi/<kpi>/region?item=<state>&date_from=…&date_to=…).
 */
const CHART_TOP = 15;
const COL = Object.fromEntries(REGION_COLS.map((c) => [c.kpi, c]));

function Segmented({ value, onChange }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Metric">
      {REGION_COLS.map((c) => (
        <button key={c.kpi} type="button" role="radio" aria-checked={value === c.kpi} onClick={() => onChange(c.kpi)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === c.kpi ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** "All regions" + every state seen in the last 90 days (alphabetical). */
function RegionFilter({ value, onChange, dateFrom, dateTo }) {
  const opts = useKpiOptions({ date_from: dateFrom, date_to: dateTo }).data?.region ?? [];
  const names = opts.map((o) => o.value).filter((v) => v !== NOT_CAPTURED).sort((a, b) => a.localeCompare(b));
  if (value && !names.includes(value)) names.unshift(value);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className={`flex items-center gap-2 rounded-xl border bg-white px-3 py-2 shadow-sm ${
        value ? "border-primary-300 ring-1 ring-primary-100" : "border-gray-200"}`}>
        <MapPin className="w-4 h-4 text-gray-400" aria-hidden="true" />
        <span className="text-xs text-gray-500 font-medium">Region</span>
        <select value={value} onChange={(e) => onChange(e.target.value)} data-testid="region-filter"
          className="text-sm font-semibold text-gray-700 bg-transparent outline-none cursor-pointer max-w-[16rem]">
          <option value="">All regions</option>
          {names.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      {value && (
        <button type="button" onClick={() => onChange("")}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200">
          <X className="w-3.5 h-3.5" aria-hidden="true" /> All regions
        </button>
      )}
    </div>
  );
}

export default function RegionTab({ dateFrom, dateTo, rangeLabel, region = "", onRegion }) {
  const navigate = useNavigate();
  const { rows, unknown, totals, coverage, loading, error, refetch } = useRegionData(dateFrom, dateTo);
  const [metric, setMetric] = useState("disbursals");
  const [sort, setSort] = useState({ key: "disbursals", dir: "desc" });
  const search = `?date_from=${dateFrom}&date_to=${dateTo}`;
  const open = (kpi, region) => navigate(drillPath(kpi, "region", region, search));

  const sorted = useMemo(() => {
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => sort.key === "region"
      ? a.region.localeCompare(b.region) * dir
      : ((a[sort.key] ?? 0) - (b[sort.key] ?? 0)) * dir || a.region.localeCompare(b.region));
  }, [rows, sort]);

  const chartData = useMemo(() => [...rows]
    .filter((r) => r[metric])
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, CHART_TOP)
    .map((r) => ({ region: r.region, v: r[metric], share: totals[metric] ? (r[metric] / totals[metric]) * 100 : 0 })),
  [rows, metric, totals]);

  const topBy = (k) => rows.reduce((best, r) => ((r[k] ?? 0) > (best?.[k] ?? 0) ? r : best), null);
  const topDisb = topBy("disbursals");
  const topAmt = topBy("disbursed_amount");
  const activeRegions = rows.filter((r) => r.disbursals).length;

  if (error && !rows.length) return <ErrorState error={error} onRetry={refetch} />;

  const toggleSort = (key) => setSort((s) => (s.key === key
    ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
    : { key, dir: key === "region" ? "asc" : "desc" }));
  const cell = (row, c) => {
    const v = row[c.kpi];
    if (!v) return <span className="text-gray-300">—</span>;
    return (
      <Link to={drillPath(c.kpi, "region", row.region, search)} title={`${c.label} in ${row.region}: open the breakdown`}
        className="hover:text-primary-700 hover:underline underline-offset-2">{c.fmt(v)}</Link>
    );
  };

  return (
    <div className="space-y-6" data-testid="region-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <RegionFilter value={region} onChange={onRegion} dateFrom={dateFrom} dateTo={dateTo} />
        <span className="text-xs text-gray-500">
          {region
            ? `Showing ${region}, ${rangeLabel}. Counts journeys whose region is known (captured at KYC).`
            : `Showing all regions, ${rangeLabel}. Pick a region to see its KPIs.`}
        </span>
      </div>

      <RegionKpis dateFrom={dateFrom} dateTo={dateTo} region={region} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 xl:gap-4">
        <KPICard theme="brown" icon={Trophy} eyebrow="Top region" label="Most disbursals"
          loading={loading} testId="region-card-top-disbursals"
          to={topDisb ? drillPath("disbursals", "region", topDisb.region, search) : undefined}
          value={topDisb?.region ?? "—"}
          subtitle={topDisb ? `${COL.disbursals.fmt(topDisb.disbursals)} disbursals · ${COL.disbursed_amount.fmt(topDisb.disbursed_amount ?? 0)}` : rangeLabel} />
        <KPICard theme="orange" icon={Wallet} eyebrow="Top region" label="Highest amount disbursed"
          loading={loading} testId="region-card-top-amount"
          to={topAmt ? drillPath("disbursed_amount", "region", topAmt.region, search) : undefined}
          value={topAmt?.region ?? "—"}
          subtitle={topAmt ? `${COL.disbursed_amount.fmt(topAmt.disbursed_amount)} · ${totals.disbursed_amount ? Math.round((topAmt.disbursed_amount / totals.disbursed_amount) * 100) : 0}% of total` : rangeLabel} />
        <KPICard theme="navy" icon={MapPin} eyebrow="Coverage" label="Regions with disbursals"
          loading={loading} testId="region-card-active"
          value={String(activeRegions)}
          subtitle={`Region known for ${coverage.disbursals ?? "—"}% of disbursals`} />
      </div>

      <ChartCard title={`Top ${CHART_TOP} regions by ${COL[metric].label.toLowerCase()}`}
        subtitle={`${rangeLabel} · click a bar for that region's breakdown`}>
        <div className="mb-3"><Segmented value={metric} onChange={setMetric} /></div>
        {loading ? (
          <div className="h-[420px] rounded-xl bg-gray-50 animate-pulse" aria-label="Loading chart" />
        ) : chartData.length === 0 ? (
          <div className="h-[200px] flex items-center justify-center text-sm text-gray-400">No region recorded for this period</div>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(220, chartData.length * 28 + 40)}>
            <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
              <CartesianGrid stroke="#F1F5F9" horizontal={false} />
              <XAxis type="number" tickFormatter={(v) => COL[metric].fmt(v)} tick={{ fontSize: 11, fill: "#64748B" }}
                axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="region" width={150} tick={{ fontSize: 12, fill: "#334155" }}
                axisLine={false} tickLine={false} />
              <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#EFF6FF" }}
                formatter={(v, _n, p) => [`${COL[metric].fmt(v)} (${p.payload.share.toFixed(1)}%)`, COL[metric].label]} />
              <Bar dataKey="v" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false} cursor="pointer"
                onClick={(d) => open(metric, (d?.payload ?? d).region)}>
                {chartData.map((d, i) => (
                  <Cell key={d.region} fill={region ? (d.region === region ? "#EC6206" : "#AFD3F1") : i < 3 ? "#1A70BE" : "#7FB8EA"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">All regions: {rangeLabel}</span>
          <span className="text-xs text-gray-400">click a region to filter, a column to sort, a number for details</span>
        </div>
        <div className="overflow-auto max-h-[36rem]">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50 border-b border-gray-100">
                {[{ kpi: "region", label: "Region" }, ...REGION_COLS].map((c) => {
                  const on = sort.key === c.kpi;
                  const Icon = !on ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <th key={c.kpi} aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                      className={`px-5 py-3 text-xs font-semibold uppercase tracking-wide ${c.kpi === "region" ? "text-left" : "text-right"} ${on ? "text-primary-700" : "text-gray-500"}`}>
                      <button type="button" onClick={() => toggleSort(c.kpi)} className="inline-flex items-center gap-1 uppercase hover:text-primary-700">
                        {c.label}<Icon className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 8 }, (_, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-5 py-3"><span className="block h-4 w-32 rounded bg-gray-100 animate-pulse" /></td>
                      {REGION_COLS.map((c) => <td key={c.kpi} className="px-5 py-3"><span className="ml-auto block h-4 w-14 rounded bg-gray-100 animate-pulse" /></td>)}
                    </tr>
                  ))
                : sorted.length === 0 ? (
                    <tr><td colSpan={REGION_COLS.length + 1} className="px-5 py-8 text-center text-sm text-gray-400">No region recorded for this period</td></tr>
                  ) : sorted.map((r, i) => (
                    <tr key={r.region} className={r.region === region
                      ? "bg-primary-50 ring-1 ring-inset ring-primary-200"
                      : i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                      <td className="px-5 py-3 font-medium text-gray-700">
                        <button type="button" onClick={() => onRegion(r.region === region ? "" : r.region)}
                          title={r.region === region ? "Show all regions" : `Show ${r.region}'s KPIs`}
                          className={`hover:text-primary-700 hover:underline underline-offset-2 ${r.region === region ? "text-primary-700 font-semibold" : ""}`}>
                          {r.region}
                        </button>
                      </td>
                      {REGION_COLS.map((c) => (
                        <td key={c.kpi} className="text-right px-5 py-3 font-semibold text-gray-900 tabular-nums">{cell(r, c)}</td>
                      ))}
                    </tr>
                  ))}
              {!loading && unknown && (
                <tr className="border-t border-gray-100 bg-gray-50/70">
                  <td className="px-5 py-3 text-gray-500" title="Journeys that never reached KYC, where the region is captured">{NOT_CAPTURED}</td>
                  {REGION_COLS.map((c) => <td key={c.kpi} className="text-right px-5 py-3 text-gray-500 tabular-nums">{cell(unknown, c)}</td>)}
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">
          Region is captured at KYC, so it is known for{" "}
          {REGION_COLS.filter((c) => coverage[c.kpi] != null).map((c) => `${coverage[c.kpi]}% of ${c.label.toLowerCase()}`).join(", ") || "—"}.
          {" "}From journey records, which can differ slightly from the Overview cards.
        </div>
      </div>
    </div>
  );
}
