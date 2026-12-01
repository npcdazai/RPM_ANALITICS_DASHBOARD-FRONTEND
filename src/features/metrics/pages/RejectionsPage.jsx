import { useState } from "react";
import {
  XCircle, Percent, ListX, Building2, TableProperties, Calendar, RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell,
} from "recharts";
import { formatIndian, fmtPct, fmtMonth } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useRejectionsSummary } from "@/features/metrics/api";

// Categorical brand hues for the entity donut (an all-red scale blurs slices).
const ENTITY_COLORS = ["#00457F", "#EC6206", "#2F8EE0", "#FFA723", "#7FB8EA", "#C24D05"];
const trunc = (s, n = 34) => (s && s.length > n ? `${s.slice(0, n)}…` : s);

// snake_case step codes -> readable labels, with common acronyms fixed up.
const ACRONYMS = { pan: "PAN", kyc: "KYC", ekyc: "eKYC", ckyc: "CKYC", enach: "eNACH", nach: "NACH", af: "AF", otp: "OTP", id: "ID" };
const humanize = (s) =>
  !s ? "Unknown"
    : s.replace(/_/g, " ").split(" ")
        .map((w) => ACRONYMS[w.toLowerCase()] || (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join(" ");

// Long legal names -> short recognizable labels for the legend.
const ENTITY_NAMES = { quickmoney: "QuickMoney" };
const shortEntity = (name) => {
  if (!name) return "Unknown";
  const key = name.trim().toLowerCase();
  if (ENTITY_NAMES[key]) return ENTITY_NAMES[key];
  const first = name.trim().split(/\s+/)[0];
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
};

// IST-safe local-date formatter (toISOString() would emit the UTC date).
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
};
const monthStartStr = () => {
  const d = new Date();
  return toDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
};
const DATE_PRESETS = [
  { label: "Today",        range: () => [todayStr, todayStr] },
  { label: "Yesterday",    range: () => [yesterdayStr, yesterdayStr] },
  { label: "Last 7 Days",  range: () => [daysAgo(6), todayStr] },
  { label: "Last 30 Days", range: () => [daysAgo(29), todayStr] },
  { label: "MTD",          range: () => [monthStartStr(), todayStr] },
  { label: "All Time",     range: () => ["", ""] },
];

/** Clean horizontal bar list — reads far better than a chart for long labels. */
function BarList({ items, color = "#2F8EE0", emptyText = "No rejections in this range" }) {
  if (!items.length) {
    return <div className="py-12 text-center text-sm text-gray-400">{emptyText}</div>;
  }
  return (
    <div className="space-y-3.5 pt-1">
      {items.map((it) => (
        <div key={it.label}>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <span className="text-sm text-gray-700 truncate" title={it.label}>{it.label}</span>
            <span className="text-sm font-semibold text-gray-900 tabular-nums whitespace-nowrap">
              {formatIndian(it.cnt)}
              <span className="ml-1.5 text-xs font-normal text-gray-400">{fmtPct(it.pct)}</span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${Math.max(it.barPct, 2)}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RejectionsPage() {
  // Default to All Time so the page shows the full picture until narrowed.
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const summary = useRejectionsSummary(dateFrom, dateTo);
  const data = summary.data;

  const rangeLabel =
    !dateFrom || !dateTo ? "All Time"
      : dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;

  if (summary.isPending && !data) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  const reasons = data.reasons || [];
  const byEntity = data.by_entity || [];
  const byStage = data.by_stage || [];
  const score = data.score_rejections;
  const monthly = data.monthly || [];
  const totalRejected = data.total_rejected || 0;

  const pctOf = (cnt) => (totalRejected > 0 ? (cnt / totalRejected) * 100 : 0);

  const maxReason = Math.max(1, ...reasons.map((r) => r.cnt));
  const reasonItems = reasons.map((r) => ({
    label: r.reason, cnt: r.cnt, pct: pctOf(r.cnt), barPct: (r.cnt / maxReason) * 100,
  }));

  const maxStage = Math.max(1, ...byStage.map((s) => s.cnt));
  const stageItems = byStage.map((s) => ({
    label: humanize(s.stage), cnt: s.cnt, pct: pctOf(s.cnt), barPct: (s.cnt / maxStage) * 100,
  }));

  const entityData = byEntity.map((e, i) => ({
    ...e, short: shortEntity(e.entity), color: ENTITY_COLORS[i % ENTITY_COLORS.length],
  }));

  const reasonRows = reasons.map((r) => ({ ...r, pct: pctOf(r.cnt) }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Rejection Analysis</h1>
        <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />
      </div>

      {/* Date Range Filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">From</span>
          <input type="date" value={dateFrom} max={dateTo || todayStr}
            onChange={(e) => setDateFrom(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">To</span>
          <input type="date" value={dateTo} min={dateFrom} max={todayStr}
            onChange={(e) => setDateTo(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        {DATE_PRESETS.map((p) => {
          const [from, to] = p.range();
          const active = dateFrom === from && dateTo === to;
          return (
            <button
              key={p.label}
              onClick={() => { setDateFrom(from); setDateTo(to); }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {p.label}
            </button>
          );
        })}
        <button onClick={() => { setDateFrom(""); setDateTo(""); }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200">
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <span className="text-xs text-primary-600 font-medium bg-primary-50 px-3 py-1.5 rounded-lg">Showing: {rangeLabel}</span>
        {summary.isFetching && <span className="text-xs text-gray-400">Refreshing…</span>}
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <KPICard
          label="Total Rejected"
          value={formatIndian(totalRejected)}
          subtitle={`of ${formatIndian(data.total_workflows || 0)} applications`} theme="red" icon={XCircle}
        />
        <KPICard
          label="Rejection Rate"
          value={fmtPct(data.rejection_rate || 0)}
          subtitle="rejected / all applications" theme="orange" icon={Percent}
        />
        <KPICard
          label="Top Reason"
          value={reasons[0] ? formatIndian(reasons[0].cnt) : "—"}
          subtitle={reasons[0] ? trunc(reasons[0].reason, 34) : "No rejections"} theme="blue" icon={ListX}
        />
        <KPICard
          label="Rejecting Entities"
          value={formatIndian(data.distinct_entities || 0)}
          subtitle={`${formatIndian(data.distinct_reasons || 0)} distinct reasons`} theme="brown" icon={Building2}
        />
      </div>

      {/* Top reasons (bar list) + by entity (donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3">
          <ChartCard title="Top Rejection Reasons" subtitle="Share of all rejections">
            <BarList items={reasonItems.slice(0, 8)} color="#2F8EE0" />
          </ChartCard>
        </div>

        <div className="lg:col-span-2">
          <ChartCard title="Rejections by Entity" subtitle="Lender vs internal">
            <div className="relative">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={entityData} dataKey="cnt" nameKey="short"
                    cx="50%" cy="50%" innerRadius={74} outerRadius={110}
                    paddingAngle={2} stroke="none"
                    labelLine={false}
                    label={({ percent }) => (percent >= 0.05 ? `${(percent * 100).toFixed(0)}%` : "")}
                  >
                    {entityData.map((e) => <Cell key={e.entity} fill={e.color} />)}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-gray-900">{formatIndian(totalRejected)}</span>
                <span className="text-[11px] uppercase tracking-wide text-gray-400">Rejected</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
              {entityData.map((e) => (
                <div key={e.entity} className="flex items-center gap-2 text-xs text-gray-600" title={e.entity}>
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: e.color }} />
                  <span className="font-medium text-gray-700">{e.short}</span>
                  <span className="text-gray-400">{fmtPct(pctOf(e.cnt))}</span>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      </div>

      {/* Rejection stage (bar list) + monthly trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Rejection by Funnel Stage" subtitle="Where in the journey rejections happen">
          <BarList items={stageItems} color="#1A70BE" />
        </ChartCard>

        <ChartCard title="Monthly Rejection Trend" subtitle="Rejections and rejection rate by cohort month">
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={monthly} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tickFormatter={(v) => formatIndian(v)} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} />
              <Legend />
              <Bar yAxisId="left" dataKey="rejected" name="Rejected" fill="#2F8EE0" radius={[4, 4, 0, 0]} maxBarSize={64} />
              <Line yAxisId="right" type="monotone" dataKey="rejection_rate" name="Rejection %" stroke="#EC6206" strokeWidth={2.5} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Rejected due to bureau score (01-Dec-2026) */}
      {score && score.rows && score.rows.length > 0 && (
        <>
          <SectionHeader icon={TableProperties}
            title={`Rejected due to Bureau Score — ${formatIndian(score.total)} (${fmtPct(score.pct)} of rejections)`} />
          <DataTable
            columns={[
              { key: "type", label: "Score reason" },
              { key: "cnt", label: "Rejections", render: (v) => formatIndian(v) },
              { key: "pct", label: "% of rejections", render: (v) => fmtPct(v) },
              ...(score.lenders || []).map((L) => ({ key: L, label: L, render: (v) => formatIndian(v || 0) })),
            ]}
            data={[...score.rows, { type: "Total rejected due to score", cnt: score.total, pct: score.pct,
              ...Object.fromEntries((score.lenders || []).map((L) => [L, score.rows.reduce((a, r) => a + (r[L] || 0), 0)])) }]}
            maxHeight={300}
          />
          <p className="text-xs text-gray-500 -mt-2">
            Low score = the lender BRE rule "Bureau score &lt; cut-off" failed (550, or 600 for some); many of these customers have a
            bureau code of 11–18 instead of a real score (no / thin credit history). Missing / invalid = no usable score returned.
            No bureau record = CRIF found no file (new to credit).
          </p>
        </>
      )}

      {/* Reasons table */}
      <SectionHeader icon={TableProperties} title="Rejection Reasons Breakdown" />
      <DataTable
        columns={[
          { key: "reason", label: "Reason" },
          { key: "cnt", label: "Rejections", render: (v) => formatIndian(v) },
          { key: "pct", label: "% of rejections", render: (v) => fmtPct(v) },
        ]}
        data={reasonRows}
        maxHeight={420}
      />
    </div>
  );
}
