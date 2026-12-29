import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapPin, Trophy, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import ChartCard from "@/components/ChartCard";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import ClassTable from "@/features/rpm/components/ClassTable";
import { NotAvailable } from "@/features/rpm/components/FunnelSplits";
import { GEO_PATH, useRpmFilterSupportMap, useRpmGeo } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { endpointListed } from "@/features/rpm/lib/funnelSplit";
import { GEO_COLS, GEO_LEVELS, NOT_CAPTURED, normaliseGeo, plural, topBy } from "@/features/rpm/lib/geo";

/*
 * Overview → By region (round 2): port of QuickMoney's "By Region" tab.
 * Metric toggle, 3 cards (top by disbursals, top by amount, coverage), a
 * top-N bar chart (click a bar to select that region), and the shared table
 * with a "Not captured" row and a coverage note. Level: State | City |
 * Pincode where the server serves them. Region is captured at KYC.
 */
const CHART_TOP = 15;
const COL = Object.fromEntries(GEO_COLS.map((c) => [c.key, c]));
const fmtVal = (key, v) => (v == null ? "—" : COL[key]?.fmt === "amt" ? fmtCompact(Math.round(v)) : formatIndian(v));

function Seg({ label, value, onChange, options }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label={label}>
      {options.map(([k, l, off]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} disabled={Boolean(off)} title={off || undefined}
          onClick={() => onChange(k)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            value === k ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

export default function RpmRegionPage() {
  const rpmF = useRpmFilter("MTD");
  const [params, setParams] = useSearchParams();
  const level = ["city", "pincode"].includes(params.get("level")) ? params.get("level") : "state";
  const setLevel = (v) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (v === "state") n.delete("level"); else n.set("level", v);
    return n;
  }, { replace: true });
  const [metric, setMetric] = useState("disbursals");
  const [selected, setSelected] = useState("");

  const supportQ = useRpmFilterSupportMap();
  const listed = endpointListed(supportQ.data, GEO_PATH);
  const q = useRpmGeo(rpmF.filter, level, listed === true);
  const { rows, unknown, totals, coverage, levels } = useMemo(() => normaliseGeo(q.data, level), [q.data, level]);
  const levelLabel = GEO_LEVELS.find(([k]) => k === level)?.[1] || "Region";
  const range = rpmF.range.from ? `${rpmF.range.from} to ${rpmF.range.to}` : rpmF.range.label;

  const chartData = useMemo(() => [...rows]
    .filter((r) => r[metric] && !r.grouped)
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, CHART_TOP)
    .map((r) => ({ region: r.region, v: r[metric], share: totals[metric] ? (r[metric] / totals[metric]) * 100 : 0 })),
  [rows, metric, totals]);

  const topDisb = topBy(rows, "disbursals");
  const topAmt = topBy(rows, "disbursed_amount");
  const active = rows.filter((r) => r.disbursals && !r.grouped).length;
  const loading = listed === true && q.isPending;
  const tableRows = unknown ? [...rows, unknown] : rows;
  const pick = (name) => setSelected((cur) => (cur === name ? "" : name));

  return (
    <div className="space-y-6" data-testid="rpm-region">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">By region</h1>
          <p className="text-sm text-gray-500 mt-1">The selected dates split by where the customer lives (captured at KYC)</p>
        </div>
        {listed === true && <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />}
      </div>

      <RpmFilterBar f={rpmF} endpoints={[GEO_PATH]} responses={[q.data]}
        extra={<Seg label="Level" value={level} onChange={setLevel}
          options={GEO_LEVELS.map(([k, l]) => [k, l, levels && !levels.includes(k) ? `${l}: not served by the server yet` : undefined])} />} />

      {listed !== true ? (
        <NotAvailable>
          Not available yet: the server does not serve {GEO_PATH} today. This tab fills in once the backend change is
          deployed (state, city and pincode split of sign ups, fees, disbursals and repayments).
        </NotAvailable>
      ) : q.isError && !q.data ? (
        <NotAvailable>Could not load the region split.</NotAvailable>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KPICard theme="brown" icon={Trophy} eyebrow={`Top ${levelLabel.toLowerCase()}`} label="Most disbursals"
              loading={loading} value={topDisb?.region ?? "—"} onClick={topDisb ? () => pick(topDisb.region) : undefined}
              subtitle={topDisb ? `${formatIndian(topDisb.disbursals)} disbursals · ${fmtVal("disbursed_amount", topDisb.disbursed_amount)}` : range} />
            <KPICard theme="orange" icon={Wallet} eyebrow={`Top ${levelLabel.toLowerCase()}`} label="Highest amount disbursed"
              loading={loading} value={topAmt?.region ?? "—"} onClick={topAmt ? () => pick(topAmt.region) : undefined}
              subtitle={topAmt ? `${fmtVal("disbursed_amount", topAmt.disbursed_amount)} · ${totals.disbursed_amount ? Math.round((topAmt.disbursed_amount / totals.disbursed_amount) * 100) : 0}% of total` : range} />
            <KPICard theme="navy" icon={MapPin} eyebrow="Coverage" label={`${plural(levelLabel)} with disbursals`}
              loading={loading} value={formatIndian(active)}
              subtitle={`${levelLabel} known for ${coverage.disbursals ?? "—"}% of disbursals`} />
          </div>

          <ChartCard title={`Top ${CHART_TOP} ${plural(levelLabel.toLowerCase())} by ${COL[metric].label.toLowerCase()}`}
            subtitle={`${range} · click a bar to select it`}>
            <div className="mb-3">
              <Seg label="Metric" value={metric} onChange={setMetric} options={GEO_COLS.map((c) => [c.key, c.label])} />
            </div>
            {loading ? (
              <div className="h-[420px] rounded-xl bg-gray-50 animate-pulse" aria-label="Loading chart" />
            ) : chartData.length === 0 ? (
              <div className="h-[200px] flex items-center justify-center text-sm text-gray-400">No region recorded for this period</div>
            ) : (
              <ResponsiveContainer width="100%" height={Math.max(220, chartData.length * 28 + 40)}>
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }}>
                  <CartesianGrid stroke="#F1F5F9" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => fmtVal(metric, v)} tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="region" width={150} tick={{ fontSize: 12, fill: "#334155" }}
                    axisLine={false} tickLine={false} />
                  <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#FFF7ED" }}
                    formatter={(v, _n, p) => [`${fmtVal(metric, v)} (${p.payload.share.toFixed(1)}%)`, COL[metric].label]} />
                  <Bar dataKey="v" radius={[0, 4, 4, 0]} maxBarSize={20} isAnimationActive={false} cursor="pointer"
                    onClick={(d) => pick((d?.payload ?? d).region)}>
                    {chartData.map((d, i) => (
                      <Cell key={d.region}
                        fill={selected ? (d.region === selected ? "#EC6206" : "#FBD5B5") : i < 3 ? "#C2410C" : "#FB923C"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>

          <ClassTable title={`All ${plural(levelLabel.toLowerCase())}: ${range}`}
            subtitle={selected ? `Selected: ${selected} · click a row to select or clear` : "Click a row to select it, a column to sort"}
            columns={[
              { key: "region", label: levelLabel, fmt: "text", render: (r) => (
                <span className={r.region === selected ? "font-semibold text-primary-700"
                  : r.region === NOT_CAPTURED ? "text-gray-500 italic" : ""}>{r.region}</span>
              ) },
              ...GEO_COLS.map((c) => ({ ...c, share: c.key === "disbursals", shareLabel: "% of disbursals" })),
            ]}
            rows={tableRows} rowKey={(r) => r.region} loading={loading} error={q.error}
            onRowClick={(r) => pick(r.region)}
            maxHeight={720}
            chart={{ x: "region", series: ["disbursals"], type: "bar" }}
            filename={`rpm_by_${level}.xlsx`}
            note={`${level === "city" ? "Villages and different spellings are counted under the main city or district of their pincode. " : ""}${levelLabel} is captured at KYC, so it is known for ${
              GEO_COLS.filter((c) => coverage[c.key] != null).map((c) => `${coverage[c.key]}% of ${c.label.toLowerCase()}`).join(", ") || "—"
            }. "${NOT_CAPTURED}" = journeys that never reached KYC.`} />
        </>
      )}
    </div>
  );
}
