import { useMemo, useState } from "react";
import {
  XCircle, ShieldAlert, UserX, Building2, HelpCircle, IndianRupee, Clock, RefreshCcw,
  Calendar, RotateCcw, Search, Download, Layers, TrendingUp, ListX, Users, Route, Timer, Gauge,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip,
} from "recharts";
import { formatIndian, formatNumber, fmtCompact, fmtPct, fmtMonth } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useRejectionsAnalysis } from "@/features/metrics/api";

/*
 * Rejection Analysis — who rejects, why, where in the journey, how fast, and
 * what it costs. Data: GET /rejections/analysis (analytics.journey_facts), the
 * same categories and reason grouping as the Lending Intelligence funnel.
 *
 * Colours: one fixed hue per rejecting entity, never by rank (validated with
 * the dataviz palette checks: lightness band, CVD separation on all pairs,
 * ≥3:1 contrast). "Unattributed" is a neutral grey, like "Other".
 */
const CATS = [
  { key: "internal", label: "Internal (system checks)", short: "System checks", color: "#2F8EE0", icon: ShieldAlert,
    help: "Automatic checks: PAN, age, email, pincode, service errors" },
  { key: "manual", label: "Manual (credit team)", short: "Credit team", color: "#EC6206", icon: UserX,
    help: "Rejected by the credit team at the credit queue" },
  { key: "lender", label: "Lender", short: "Lender", color: "#1A5FA0", icon: Building2,
    help: "Declined by the lender (Fintree, Ruloans …)" },
  { key: "unattributed", label: "Unattributed", short: "Unattributed", color: "#9CA3AF", icon: HelpCircle,
    help: "Marked rejected, but no rejecting entity was recorded" },
];
const CAT = Object.fromEntries(CATS.map((c) => [c.key, c]));
const OVERALL_COLOR = "#374151";
// Credit-score / bureau rule rejections (a cross-cut, mostly inside "System checks").
// Validated with the four category hues; it sits in the CVD 6–8 band against the
// Lender blue, so wherever both appear as lines the credit line is also dashed.
const CREDIT_COLOR = "#C2417A";
const HEAT_RGB = "236, 98, 6"; // the Manual orange, as a one-hue sequential ramp (opacity = magnitude)

// ── helpers ──────────────────────────────────────────────────────────────────
const ACRONYMS = { pan: "PAN", kyc: "KYC", ekyc: "eKYC", ckyc: "CKYC", enach: "eNACH", nach: "NACH", af: "AF", otp: "OTP", pdq: "PDQ" };
const humanize = (s) =>
  !s ? "Unknown"
    : s.replace(/_/g, " ").split(" ")
        .map((w) => ACRONYMS[w.toLowerCase()] || (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join(" ");

const fmtHours = (h) => {
  if (h == null) return "—";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)} h`;
  return `${(h / 24).toFixed(1)} days`;
};
const fmtPeriod = (p, grain) => {
  if (!p) return "";
  if (grain === "month") return fmtMonth(p);
  if (grain === "week") return `Wk ${fmtPeriod(p, "day")}`;
  const [, m, d] = p.split("-");
  return `${Number(d)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]}`;
};
const pctOr = (v) => (v == null ? "—" : fmtPct(v));

// IST-safe local-date strings (toISOString() would give the UTC date).
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return toDateStr(d); };
const todayStr = toDateStr(new Date());
const DATE_PRESETS = [
  { label: "Last 7 Days", range: () => [daysAgo(6), todayStr] },
  { label: "Last 30 Days", range: () => [daysAgo(29), todayStr] },
  { label: "MTD", range: () => { const d = new Date(); return [toDateStr(new Date(d.getFullYear(), d.getMonth(), 1)), todayStr]; } },
  { label: "Last Month", range: () => {
      const d = new Date();
      return [toDateStr(new Date(d.getFullYear(), d.getMonth() - 1, 1)), toDateStr(new Date(d.getFullYear(), d.getMonth(), 0))];
    } },
  { label: "Last 90 Days", range: () => [daysAgo(89), todayStr] },
  { label: "All Time", range: () => ["", ""] },
];

function downloadCsv(filename, columns, rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [columns.map((c) => esc(c.label)).join(","),
    ...rows.map((r) => columns.map((c) => esc(c.csv ? c.csv(r) : r[c.key])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

// ── small building blocks ────────────────────────────────────────────────────
function Swatch({ color }) {
  return <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} aria-hidden="true" />;
}

function Empty({ text = "No rejections for these filters" }) {
  return <div className="py-12 text-center text-sm text-gray-400">{text}</div>;
}

/** Horizontal bar list: readable for long labels, one colour per list. */
function BarList({ items, color, valueLabel = (it) => formatIndian(it.n), sub }) {
  if (!items.length) return <Empty />;
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <ul className="space-y-3 pt-1">
      {items.map((it) => (
        <li key={it.key ?? it.label} title={it.title ?? it.label}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="flex items-center gap-2 min-w-0 text-sm text-gray-700">
              {it.color && <Swatch color={it.color} />}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="text-sm font-semibold text-gray-900 tabular-nums whitespace-nowrap">
              {valueLabel(it)}
              {it.pct != null && <span className="ml-1.5 text-xs font-normal text-gray-500">{fmtPct(it.pct)}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${Math.max((it.n / max) * 100, 1.5)}%`, background: it.color || color }} />
          </div>
          {sub && <div className="mt-1 text-[11px] text-gray-500">{sub(it)}</div>}
        </li>
      ))}
    </ul>
  );
}

/** 100 % bar of the category mix for one row (tables). */
function MixBar({ row }) {
  const total = CATS.reduce((s, c) => s + (row[c.key] || 0), 0);
  if (!total) return <span className="text-gray-400">—</span>;
  return (
    <div className="flex h-2.5 w-36 rounded-full overflow-hidden bg-gray-100 gap-px"
      title={CATS.filter((c) => row[c.key]).map((c) => `${c.short}: ${formatNumber(row[c.key])}`).join(" · ")}>
      {CATS.map((c) => row[c.key] ? (
        <span key={c.key} style={{ width: `${(row[c.key] / total) * 100}%`, background: c.color }} />
      ) : null)}
    </div>
  );
}

function Legend4({ keys = CATS.map((c) => c.key) }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
      {keys.map((k) => (
        <span key={k} className="flex items-center gap-1.5"><Swatch color={CAT[k].color} />{CAT[k].short}</span>
      ))}
    </div>
  );
}

function Table({ columns, rows, maxHeight = 440, empty = "No rows", footer }) {
  if (!rows.length) return <div className="card"><Empty text={empty} /></div>;
  return (
    <div className="card overflow-hidden">
      <div className="overflow-auto" style={{ maxHeight }}>
        <table className="w-full">
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`table-header ${c.num ? "text-right" : ""}`} title={c.help}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r, i) => (
              <tr key={r._key ?? i} className="hover:bg-gray-50/60 transition-colors">
                {columns.map((c) => (
                  <td key={c.key} className={`table-cell ${c.num ? "text-right tabular-nums" : ""}`} style={c.style?.(r)}>
                    {c.render ? c.render(r[c.key], r) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer && <div className="px-4 py-2.5 text-[11px] text-gray-500 border-t border-gray-100">{footer}</div>}
    </div>
  );
}

function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-xl bg-gray-100 p-1" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} title={o.help}
          onClick={() => onChange(o.value)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === o.value ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const selectCls = "text-sm font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl px-3 py-2.5 shadow-sm outline-none focus:border-primary-400 max-w-56";

// ── page ─────────────────────────────────────────────────────────────────────
export default function RejectionsPage() {
  const [dateFrom, setDateFrom] = useState(daysAgo(29));
  const [dateTo, setDateTo] = useState(todayStr);
  const [basis, setBasis] = useState("cohort");
  const [lender, setLender] = useState("");
  const [channel, setChannel] = useState("");
  const [categories, setCategories] = useState([]);
  const [reasonTab, setReasonTab] = useState("all");
  const [reasonSearch, setReasonSearch] = useState("");

  const q = useRejectionsAnalysis({ dateFrom, dateTo, basis, lender, channel, categories });
  const data = q.data;

  const reasonRows = useMemo(() => {
    const all = data?.reasons || [];
    const s = reasonSearch.trim().toLowerCase();
    return s ? all.filter((r) => r.reason.toLowerCase().includes(s) || CAT[r.cat_key].short.toLowerCase().includes(s)) : all;
  }, [data, reasonSearch]);

  if (q.isPending && !data) return <LoadingSpinner />;
  if (q.isError && !data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const t = data.totals;
  const grain = data.grain;
  const catBy = Object.fromEntries(data.categories.map((c) => [c.key, c]));
  const shownCats = categories.length ? categories : CATS.map((c) => c.key);
  const ranged = dateFrom && dateTo;
  const rangeLabel = !ranged ? "All time" : dateFrom === dateTo ? dateFrom : `${dateFrom} → ${dateTo}`;
  const basisLabel = basis === "event" ? "by rejection date" : "by signup date (cohort)";
  const toggleCat = (k) => setCategories((cs) => (cs.includes(k) ? cs.filter((x) => x !== k) : [...cs, k]));
  const resetAll = () => {
    setDateFrom(daysAgo(29)); setDateTo(todayStr); setBasis("cohort");
    setLender(""); setChannel(""); setCategories([]); setReasonTab("all"); setReasonSearch("");
  };

  const series = data.series.map((s) => ({ ...s, label: fmtPeriod(s.period, grain) }));
  const tabReasons = (reasonTab === "all" ? data.reasons : data.reasons.filter((r) => r.cat_key === reasonTab)).slice(0, 10);
  const stages = data.stages.map((s) => ({ ...s, label: humanize(s.step) }));
  const trend = data.reason_trend;
  const trendMax = Math.max(1, ...trend.rows.flatMap((r) => r.values));
  const filtersNarrowDetail = categories.length > 0;
  const cr = data.credit;

  return (
    <div className="space-y-6">
      {/* ── header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Rejection Analysis</h1>
          <p className="text-sm text-gray-500 mt-1">
            Who rejects applications, why, where in the journey, how fast — and what it costs.
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* ── filters ────────────────────────────────────────────────────── */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input type="date" aria-label="From" value={dateFrom} max={dateTo || todayStr}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent" />
            <span className="text-gray-400">→</span>
            <input type="date" aria-label="To" value={dateTo} min={dateFrom} max={todayStr}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent" />
          </div>
          {DATE_PRESETS.map((p) => {
            const [from, to] = p.range();
            const active = dateFrom === from && dateTo === to;
            return (
              <button key={p.label} onClick={() => { setDateFrom(from); setDateTo(to); }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  active ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Segmented value={basis} onChange={setBasis} options={[
            { value: "cohort", label: "Signup cohort", help: "Journeys that signed up in the range, and how many were rejected" },
            { value: "event", label: "Rejection date", help: "Rejections that happened in the range, whenever the customer signed up" },
          ]} />
          <select className={selectCls} value={lender} onChange={(e) => setLender(e.target.value)} aria-label="Lender">
            <option value="">All lenders</option>
            {data.options.lenders.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            <option value="none">No lender assigned</option>
          </select>
          <select className={selectCls} value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Channel">
            <option value="">All channels</option>
            {data.options.channels.map((c) => <option key={c} value={c}>{c === "unknown" ? "Direct / untagged" : c}</option>)}
          </select>
          <span className="text-xs text-gray-500 ml-1">Drill into:</span>
          {CATS.map((c) => {
            const on = categories.includes(c.key);
            return (
              <button key={c.key} onClick={() => toggleCat(c.key)} aria-pressed={on} title={c.help}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  on ? "bg-primary-50 border-primary-300 text-primary-800" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"}`}>
                <Swatch color={c.color} />{c.short}
              </button>
            );
          })}
          <button onClick={resetAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-primary-700 font-medium bg-primary-50 px-2.5 py-1 rounded-lg">
            {rangeLabel} · {basisLabel}
            {lender && ` · ${lender === "none" ? "no lender" : data.options.lenders.find((l) => l.value === lender)?.label || lender}`}
            {channel && ` · ${channel === "unknown" ? "direct" : channel}`}
          </span>
          {filtersNarrowDetail && (
            <span className="text-gray-500">
              Drill-down applies to reasons, stages, timing and the reasons table; the cards and trend always show every category.
            </span>
          )}
          {q.isFetching && <span className="text-gray-400">Refreshing…</span>}
          {data.freshness.built_at && (
            <span className="text-gray-400 ml-auto">Data refreshed {new Date(data.freshness.built_at).toLocaleString("en-IN")}</span>
          )}
        </div>
      </div>

      {/* ── KPI cards ──────────────────────────────────────────────────── */}
      <div className="kpi-grid">
        <KPICard label="Total rejected" value={formatIndian(t.rejected)} theme="red" icon={XCircle}
          subtitle={`${pctOr(t.rejection_rate)} of ${formatIndian(t.signups)} applications`}
          progress={t.rejection_rate ?? undefined} />
        {CATS.slice(0, 3).map((c) => {
          const x = catBy[c.key];
          return (
            <KPICard key={c.key} label={c.label} value={formatIndian(x.n)} icon={c.icon} accent={c.color}
              tint={`${c.color}14`} title={c.help}
              subtitle={c.key === "lender"
                ? [`${pctOr(t.lender_rejection_rate)} of ${formatIndian(t.submitted)} sent to a lender`, `${pctOr(x.pct_of_rejected)} of rejections`]
                : c.key === "internal"
                  ? [`${pctOr(x.pct_of_rejected)} of rejections · median ${fmtHours(x.med_hrs)}`,
                     `${formatIndian(data.credit.by_category.internal || 0)} of them failed a credit / bureau rule`]
                  : [`${pctOr(x.pct_of_rejected)} of rejections`, `median ${fmtHours(x.med_hrs)} after signup`]} />
          );
        })}
        <KPICard label="AF paid, then rejected" value={fmtCompact(t.af_amount)} theme="orange" icon={IndianRupee}
          subtitle={[`${formatIndian(t.af_n)} rejected journeys had paid the assessment fee`, "refund / complaint exposure"]} />
        <KPICard label="Median time to rejection" value={fmtHours(t.med_hrs)} theme="navy" icon={Clock}
          subtitle="from signup to the rejection" />
        <KPICard label="Rejected, later got a loan" value={formatIndian(t.recovered)} theme="green" icon={RefreshCcw}
          subtitle={`${pctOr(t.recovered_pct)} of ${formatIndian(t.customers)} rejected customers came back and were disbursed`} />
        <KPICard label="Unattributed" value={formatIndian(catBy.unattributed.n)} theme="neutral" icon={HelpCircle}
          dashed title={CAT.unattributed.help}
          subtitle={["marked rejected with no rejecting entity", `${pctOr(catBy.unattributed.pct_of_rejected)} of rejections`]} />
      </div>

      {/* ── who rejects, over time ─────────────────────────────────────── */}
      <SectionHeader icon={Layers} title="Who rejects, over time" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ChartCard title={`Rejections per ${grain === "day" ? "day" : "month"}`}
            subtitle={`Stacked by who rejected · ${basisLabel}`}>
            <Legend4 />
            {series.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={series} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }}
                    interval="preserveStartEnd" minTickGap={14} />
                  <YAxis tickFormatter={(v) => formatIndian(v)} tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={false} width={44} />
                  <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "rgba(0,69,127,0.05)" }}
                    formatter={(v, name) => [formatNumber(v), name]}
                    labelFormatter={(l, p) => {
                      const r = p?.[0]?.payload;
                      return r ? `${l} · ${formatNumber(r.rejected)} rejected of ${formatNumber(r.signups)} signups` : l;
                    }} />
                  {CATS.map((c, i) => (
                    <Bar key={c.key} dataKey={c.key} name={c.short} stackId="r" fill={c.color} stroke="#fff" strokeWidth={1}
                      radius={i === CATS.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={48} isAnimationActive={false} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            ) : <Empty />}
          </ChartCard>
        </div>
        <ChartCard title="Share of rejections" subtitle="By who rejected, with money already paid">
          <BarList
            items={CATS.map((c) => ({ key: c.key, label: c.label, n: catBy[c.key].n, pct: catBy[c.key].pct_of_rejected, color: c.color }))}
            sub={(it) => {
              const x = catBy[it.key];
              return x.n ? `${formatIndian(x.af_n)} had paid AF (${fmtCompact(x.af_amount)}) · median ${fmtHours(x.med_hrs)} · ${formatIndian(x.recovered)} later disbursed` : "none";
            }} />
        </ChartCard>
      </div>

      <ChartCard title="Rejection rate" subtitle={
        basis === "event"
          ? "Rejections in each period ÷ signups in the same period; lender rate ÷ applications sent to a lender"
          : "Share of each signup cohort that was rejected; lender rate = lender declines ÷ applications sent to a lender"}>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className="flex items-center gap-1.5"><Swatch color={OVERALL_COLOR} />All rejections ÷ signups</span>
          <span className="flex items-center gap-1.5"><Swatch color={CAT.lender.color} />Lender declines ÷ sent to lender</span>
          <span className="flex items-center gap-1.5">
            <svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" stroke={CREDIT_COLOR} strokeWidth="2" strokeDasharray="4 3" /></svg>
            Credit-rule rejections ÷ signups
          </span>
        </div>
        {series.length ? (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={series} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }}
                interval="preserveStartEnd" minTickGap={14} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={false} width={44} domain={[0, "auto"]} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [v == null ? "—" : `${v}%`, n]} />
              <Line type="linear" dataKey="rejection_rate" name="All rejections ÷ signups" stroke={OVERALL_COLOR}
                strokeWidth={2} dot={series.length <= 12 ? { r: 4 } : false} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
              <Line type="linear" dataKey="lender_rejection_rate" name="Lender declines ÷ sent to lender" stroke={CAT.lender.color}
                strokeWidth={2} dot={series.length <= 12 ? { r: 4 } : false} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
              <Line type="linear" dataKey="credit_rate" name="Credit-rule rejections ÷ signups" stroke={CREDIT_COLOR}
                strokeWidth={2} strokeDasharray="5 4" dot={series.length <= 12 ? { r: 4 } : false} activeDot={{ r: 5 }}
                connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : <Empty />}
      </ChartCard>

      {/* ── why ────────────────────────────────────────────────────────── */}
      <SectionHeader icon={ListX} title="Why applications are rejected" />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2">
          <ChartCard title="Top reasons" subtitle="Share of the selected rejections · system-check reasons grouped (PAN, age, email …)">
            <div className="mb-4">
              <Segmented value={reasonTab} onChange={setReasonTab} options={[
                { value: "all", label: "All" },
                ...CATS.filter((c) => shownCats.includes(c.key)).map((c) => ({ value: c.key, label: c.short })),
              ]} />
            </div>
            <BarList
              items={tabReasons.map((r) => ({
                key: `${r.cat_key}|${r.reason}`, label: r.reason, n: r.n,
                pct: reasonTab === "all" ? r.pct_of_selection : r.pct_of_cat, color: CAT[r.cat_key].color,
                title: `${r.reason} — ${CAT[r.cat_key].label}`,
              }))}
              sub={(it) => {
                const r = tabReasons.find((x) => `${x.cat_key}|${x.reason}` === it.key);
                return `${CAT[r.cat_key].short} · ${formatIndian(r.af_n)} had paid AF · avg ${fmtHours(r.avg_hrs)} after signup`;
              }} />
          </ChartCard>
        </div>
        <div className="lg:col-span-3">
          <ChartCard title="Are the top reasons growing?" subtitle={`Rejections per ${trend.grain === "week" ? "week (Monday start; first and last weeks may be partial)" : "month"} for the 10 biggest reasons · darker = more`}>
            {trend.rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-gray-500">
                      <th className="text-left font-semibold py-2 pr-3">Reason</th>
                      {trend.periods.map((p) => <th key={p} className="font-semibold py-2 px-1 text-center whitespace-nowrap">{fmtPeriod(p, trend.grain)}</th>)}
                      <th className="font-semibold py-2 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trend.rows.map((r) => (
                      <tr key={`${r.cat_key}|${r.reason}`} className="border-t border-gray-100">
                        <td className="py-1.5 pr-3 max-w-64">
                          <span className="flex items-center gap-2 min-w-0" title={`${r.reason} — ${CAT[r.cat_key].label}`}>
                            <Swatch color={CAT[r.cat_key].color} /><span className="truncate text-gray-700">{r.reason}</span>
                          </span>
                        </td>
                        {r.values.map((v, i) => {
                          const a = v ? 0.08 + 0.72 * (v / trendMax) : 0;
                          return (
                            <td key={i} className="px-1 py-1">
                              <div className="rounded-md text-center text-xs tabular-nums py-1.5 min-w-11"
                                style={{ background: v ? `rgba(${HEAT_RGB}, ${a})` : "#F9FAFB", color: a > 0.5 ? "#fff" : "#374151" }}
                                title={`${r.reason} · ${fmtPeriod(trend.periods[i], trend.grain)}: ${formatNumber(v)}`}>
                                {v ? formatIndian(v) : "·"}
                              </div>
                            </td>
                          );
                        })}
                        <td className="pl-2 text-right font-semibold tabular-nums text-gray-900">{formatIndian(r.n)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty />}
          </ChartCard>
        </div>
      </div>

      {/* ── credit score / bureau ──────────────────────────────────────── */}
      <SectionHeader icon={Gauge} title="Credit score & bureau rejections" />
      <p className="-mt-2 text-xs text-gray-500 max-w-4xl">
        Every rejection caused by a lender's credit policy (BRE) or the bureau check: low or missing score, no credit history,
        recent enquiries, past DPD, write-offs, overdue amounts and more. They are recorded as rejected by QuickMoney, so they
        sit inside "System checks" above. One application can fail several rules, so rule counts add up to more than the total.
        Counts cover every category, whatever the drill-down.
      </p>
      <div className="kpi-grid">
        <KPICard label="Credit / bureau rejections" value={formatIndian(cr.total)} icon={Gauge}
          accent={CREDIT_COLOR} tint={`${CREDIT_COLOR}14`}
          subtitle={[`${pctOr(cr.pct_of_rejected)} of all rejections`, `${pctOr(cr.pct_of_signups)} of ${formatIndian(t.signups)} applications`]}
          progress={cr.pct_of_rejected ?? undefined} />
        <KPICard label="AF paid before the credit rejection" value={fmtCompact(cr.af_amount)} theme="orange" icon={IndianRupee}
          subtitle={`${formatIndian(cr.af_n)} of ${formatIndian(cr.total)} had paid the assessment fee`} />
        <KPICard label="Failed more than one rule" value={formatIndian(cr.multi_rule)} theme="navy" icon={Layers}
          subtitle={`${pctOr(cr.multi_rule_pct)} of credit rejections`} />
{(() => {
          const pol = Object.entries(cr.by_bre_lender).sort((a, b) => b[1] - a[1]);
          const polName = (k) => (k === "Bureau check" ? "Bureau check" : `${k} BRE`);
          return (
            <KPICard label="Whose credit policy rejected most" theme="neutral" icon={Building2}
              value={pol.length ? polName(pol[0][0]) : "—"}
              valueSuffix={pol.length && cr.total ? ` ${fmtPct((100 * pol[0][1]) / cr.total)}` : undefined}
              subtitle={pol.map(([k, n]) => `${polName(k)}${k === "Bureau check" ? " (no lender BRE)" : ""}: ${formatIndian(n)}`)} />
          );
        })()}
      </div>
      {/* "Rejected due to Bureau Score" (from feat/rejected-due-to-score-01dec-2026, rebuilt on
          the /analysis data so it follows the page filters): the four score-specific rules, one
          column per policy. */}
      {(() => {
        const SCORE_RULES = [
          ["score_low", "Low bureau score (below lender cut-off)"],
          ["score_missing", "Bureau score missing / invalid"],
          ["ntc", "No bureau record (NTC / new to credit)"],
          ["bureau_reject", "Bureau reject"],
        ];
        const rows = SCORE_RULES.map(([k, label]) => ({ key: k, label, r: cr.rules.find((x) => x.key === k) }))
          .filter((x) => x.r);
        if (!rows.length) return null;
        const policies = [...new Set(rows.flatMap((x) => Object.keys(x.r.by_bre_lender)))]
          .sort((a, b) => (a === "Bureau check") - (b === "Bureau check") || a.localeCompare(b));
        const total = rows.reduce((s, x) => s + x.r.n, 0);
        const body = rows.map((x) => ({ _key: x.key, type: x.label, n: x.r.n, ...x.r.by_bre_lender }));
        body.push({ _key: "total", type: "Total rejected due to score", n: total, _total: true,
          ...Object.fromEntries(policies.map((p) => [p, rows.reduce((s, x) => s + (x.r.by_bre_lender[p] || 0), 0)])) });
        const bold = (v, r) => (r._total ? <span className="font-semibold text-gray-900">{v}</span> : v);
        return (
          <div>
            <h3 className="text-[15px] font-bold text-gray-900 mb-2">
              Rejected due to bureau score — {formatIndian(total)}
              <span className="ml-2 text-sm font-normal text-gray-500">{pctOr(t.rejected ? (100 * total) / t.rejected : null)} of all rejections</span>
            </h3>
            <Table
              maxHeight={320}
              footer={"Low score = the lender BRE rule \"Bureau score < cut-off\" failed (550, or 600 for some); many of these customers "
                + "have a bureau code of 11–18 instead of a real score (no / thin credit history). Missing / invalid = no usable score "
                + "returned. No bureau record = CRIF found no file (new to credit). An application failing two of these rules counts in both rows."}
              columns={[
                { key: "type", label: "Score reason", render: bold },
                { key: "n", label: "Rejections", num: true, render: (v, r) => bold(formatNumber(v), r) },
                { key: "pct", label: "% of rejections", num: true, render: (_, r) => bold(pctOr(t.rejected ? (100 * r.n) / t.rejected : null), r) },
                ...policies.map((p) => ({ key: p, label: p === "Bureau check" ? "Bureau check" : `${p} BRE`, num: true,
                  render: (v, r) => bold(formatNumber(v || 0), r) })),
              ]}
              rows={body} />
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Which credit rule failed" subtitle="Applications failing each rule · share of credit rejections">
          <BarList
            color={CREDIT_COLOR}
            items={cr.rules.map((r) => ({ key: r.key, label: r.label, n: r.n, pct: r.pct_of_credit }))}
            sub={(it) => {
              const r = cr.rules.find((x) => x.key === it.key);
              const lenders = Object.entries(r.by_bre_lender).sort((a, b) => b[1] - a[1])
                .map(([k, n]) => `${k} ${formatIndian(n)}`).join(" · ");
              return `only rule failed: ${formatIndian(r.only)} · ${lenders}`;
            }} />
        </ChartCard>
        <ChartCard title="Outcome by actual bureau score" subtitle="Applications in the period by the customer's latest bureau score (KYC credit pull)">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-gray-500">
                  <th className="text-left font-semibold py-2 pr-2">Score band</th>
                  <th className="text-right font-semibold py-2 px-2">Applications</th>
                  <th className="text-left font-semibold py-2 px-2">Rejected</th>
                  <th className="text-right font-semibold py-2 px-2" title="Rejected by a credit / bureau rule">Credit rule</th>
                  <th className="text-right font-semibold py-2 pl-2">Disbursed</th>
                </tr>
              </thead>
              <tbody>
                {cr.score_bands.filter((b) => b.signups > 0).map((b) => (
                  <tr key={b.band} className={`border-t border-gray-100 ${b.has_score ? "" : "text-gray-500"}`}>
                    <td className="py-2 pr-2 whitespace-nowrap">
                      {b.band}
                      {b.avg_score != null && <span className="ml-1.5 text-[11px] text-gray-400">avg {Math.round(b.avg_score)}</span>}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatNumber(b.signups)}</td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${b.rejection_rate || 0}%`, background: OVERALL_COLOR }} />
                        </div>
                        <span className="tabular-nums text-xs">{pctOr(b.rejection_rate)}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{pctOr(b.credit_rejection_rate)}</td>
                    <td className="py-2 pl-2 text-right tabular-nums">{pctOr(b.disbursal_rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-gray-500">
            Rates are % of the band's applications. "Not reached bureau check" = journeys that never created an application.
            "Bureau returned no score" = a pull was made but returned 0. Scores below 300 are outside the 300–900 range
            and are not real scores.
          </p>
        </ChartCard>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3">
          <Table
            maxHeight={420}
            empty="No credit-rule rejections in this range"
            footer="Each policy threshold exactly as written in the lender's BRE result. One application can appear under several thresholds."
            columns={[
              { key: "label", label: "Credit rule" },
              { key: "variant", label: "Threshold that failed", render: (v) => <span className="font-medium text-gray-900">{v}</span> },
              { key: "bre_lender", label: "Policy", render: (v) => (v === "Bureau check" ? "Bureau check" : `${v} BRE`) },
              { key: "n", label: "Applications", num: true, render: formatNumber },
              { key: "pct", label: "% of credit rej.", num: true, render: (_, r) => pctOr(cr.total ? (100 * r.n) / cr.total : null) },
            ]}
            rows={cr.variants.slice(0, 40).map((v) => ({ ...v, _key: `${v.rule}|${v.variant}|${v.bre_lender}` }))} />
        </div>
        <div className="lg:col-span-2">
          <ChartCard title="Scores that failed the cut-off" subtitle="Score value written in 'Bureau score X < cut-off' rejections">
            <BarList color={CREDIT_COLOR}
              items={cr.fail_scores.filter((f) => f.n > 0).map((f) => ({ key: f.bucket, label: f.bucket, n: f.n,
                pct: cr.fail_scores.reduce((s, x) => s + x.n, 0) ? (100 * f.n) / cr.fail_scores.reduce((s, x) => s + x.n, 0) : null }))} />
          </ChartCard>
        </div>
      </div>

      {/* ── where & when ───────────────────────────────────────────────── */}
      <SectionHeader icon={Route} title="Where in the journey, and how fast" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Step the journey was on when rejected" subtitle="In journey order · stacked by who rejected">
          <Legend4 keys={shownCats} />
          {stages.length ? (
            <ResponsiveContainer width="100%" height={Math.max(220, stages.length * 34 + 30)}>
              <BarChart data={stages} layout="vertical" margin={{ top: 10, right: 16, bottom: 0, left: 0 }} barCategoryGap="22%">
                <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => formatIndian(v)} tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 12, fill: "#374151" }} tickLine={false} axisLine={false} />
                <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "rgba(0,69,127,0.05)" }} formatter={(v, n) => [formatNumber(v), n]}
                  labelFormatter={(l, p) => `${l} · ${formatNumber(p?.[0]?.payload?.total ?? 0)} rejected`} />
                {CATS.filter((c) => shownCats.includes(c.key)).map((c, i, arr) => (
                  <Bar key={c.key} dataKey={c.key} name={c.short} stackId="s" fill={c.color} stroke="#fff" strokeWidth={1}
                    radius={i === arr.length - 1 ? [0, 4, 4, 0] : 0} maxBarSize={22} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          ) : <Empty />}
        </ChartCard>
        <ChartCard title="Time from signup to rejection" subtitle="Fast rejections are cheap; late ones cost support time and AF refunds">
          <Legend4 keys={shownCats} />
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.time_to_rejection} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
              <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={{ stroke: "#E5E7EB" }} />
              <YAxis tickFormatter={(v) => formatIndian(v)} tick={{ fontSize: 11, fill: "#6B7280" }} tickLine={false} axisLine={false} width={44} />
              <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "rgba(0,69,127,0.05)" }} formatter={(v, n) => [formatNumber(v), n]} />
              {CATS.filter((c) => shownCats.includes(c.key)).map((c, i, arr) => (
                <Bar key={c.key} dataKey={c.key} name={c.short} stackId="t" fill={c.color} stroke="#fff" strokeWidth={1}
                  radius={i === arr.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={56} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ── lenders & channels ─────────────────────────────────────────── */}
      <SectionHeader icon={Building2} title="Lenders" />
      <Table
        empty="No applications were sent to a lender in this range"
        footer="Signup cohort of the range, all lenders (the lender filter is ignored here so lenders can be compared). Decision time = median hours from submission to the lender's decline."
        columns={[
          { key: "short", label: "Lender", render: (v, r) => <span className="font-medium text-gray-900" title={r.lender}>{v}</span> },
          { key: "submitted", label: "Sent to lender", num: true, render: formatNumber },
          { key: "approved", label: "Approved", num: true, render: formatNumber },
          { key: "approval_rate", label: "Approval %", num: true, render: pctOr },
          { key: "lender_rejected", label: "Declined", num: true, render: formatNumber },
          { key: "lender_rejection_rate", label: "Decline %", num: true, render: pctOr,
            style: (r) => (r.lender_rejection_rate != null && t.lender_rejection_rate != null && r.lender_rejection_rate > t.lender_rejection_rate * 1.2 && r.submitted >= 30
              ? { color: "#B42318", fontWeight: 600 } : undefined) },
          { key: "disbursed", label: "Disbursed", num: true, render: formatNumber },
          { key: "other_rejected", label: "Rejected by QM", num: true, render: formatNumber, help: "System checks, credit team or unattributed, on journeys assigned to this lender" },
          { key: "med_decision_hrs", label: "Decision time", num: true, render: fmtHours },
          { key: "af_amount", label: "AF paid by declined", num: true, render: (v) => fmtCompact(v) },
        ]}
        rows={data.lenders.map((r) => ({ ...r, _key: r.lender }))} />

      <SectionHeader icon={TrendingUp} title="Channels" />
      <Table
        empty="No channel activity in this range"
        footer={`Top 25 UTM sources by rejections (the channel filter is ignored here so channels can be compared). Rejection % in red = more than 1.2× the overall ${pctOr(t.rejection_rate)}.`}
        columns={[
          { key: "channel", label: "Channel", render: (v) => <span className="font-medium text-gray-900">{v}</span> },
          { key: "signups", label: "Signups", num: true, render: formatNumber },
          { key: "rejected", label: "Rejected", num: true, render: formatNumber },
          { key: "rejection_rate", label: "Rejection %", num: true, render: pctOr,
            style: (r) => (r.rejection_rate != null && t.rejection_rate != null && r.signups >= 50 && r.rejection_rate > t.rejection_rate * 1.2
              ? { color: "#B42318", fontWeight: 600 } : undefined) },
          { key: "mix", label: "Who rejected", render: (_, r) => <MixBar row={r} /> },
          { key: "internal", label: "System", num: true, render: formatNumber },
          { key: "manual", label: "Credit team", num: true, render: formatNumber },
          { key: "lender", label: "Lender", num: true, render: formatNumber },
          { key: "af_amount", label: "AF paid by rejected", num: true, render: (v) => fmtCompact(v) },
        ]}
        rows={data.channels.map((r) => ({ ...r, _key: r.utm_source }))} />

      {/* ── segments ───────────────────────────────────────────────────── */}
      <SectionHeader icon={Users} title="Who gets rejected" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Object.entries(data.segments).map(([dim, rows]) => (
          <ChartCard key={dim} title={`Rejection rate by ${dim.toLowerCase()}`}
            subtitle={`Signup cohort · segments with ≥ 50 signups · overall ${pctOr(t.rejection_rate)}`}>
            <BarList
              color="#2F8EE0"
              items={rows.map((s) => ({ key: s.segment, label: s.segment, n: s.rejection_rate ?? 0, pct: null,
                title: `${s.segment}: ${formatNumber(s.rejected)} of ${formatNumber(s.signups)} rejected` }))}
              valueLabel={(it) => pctOr(it.n)}
              sub={(it) => {
                const s = rows.find((x) => x.segment === it.key);
                return `${formatNumber(s.signups)} signups · system ${pctOr(s.internal_rate)} · credit ${pctOr(s.manual_rate)} · lender ${pctOr(s.lender_rate)}`;
              }} />
          </ChartCard>
        ))}
      </div>

      {/* ── full reasons table ─────────────────────────────────────────── */}
      <SectionHeader icon={Timer} title="Every rejection reason" />
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm">
          <Search className="w-4 h-4 text-gray-400" />
          <input value={reasonSearch} onChange={(e) => setReasonSearch(e.target.value)} placeholder="Search reasons"
            className="text-sm outline-none bg-transparent w-56" aria-label="Search reasons" />
        </div>
        <span className="text-xs text-gray-500">{formatNumber(reasonRows.length)} reasons</span>
        <button
          onClick={() => downloadCsv(`rejection-reasons_${dateFrom || "all"}_${dateTo || "time"}.csv`, [
            { key: "cat", label: "Rejected by" }, { key: "reason", label: "Reason" }, { key: "n", label: "Rejections" },
            { key: "pct_of_cat", label: "% of category" }, { key: "af_n", label: "Had paid AF" },
            { key: "af_amount", label: "AF amount" }, { key: "avg_hrs", label: "Avg hours after signup" },
            { key: "by_lender", label: "By lender", csv: (r) => Object.entries(r.by_lender).map(([k, v]) => `${k}: ${v}`).join("; ") },
            { key: "last_seen", label: "Last seen" },
          ], reasonRows)}
          className="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>
      <Table
        maxHeight={520}
        empty={reasonSearch ? "No reason matches the search" : "No rejections for these filters"}
        columns={[
          { key: "cat_key", label: "Rejected by", render: (v) => (
            <span className="flex items-center gap-2 whitespace-nowrap"><Swatch color={CAT[v].color} />{CAT[v].short}</span>) },
          { key: "reason", label: "Reason", render: (v) => <span className="text-gray-900">{v}</span> },
          { key: "n", label: "Rejections", num: true, render: formatNumber },
          { key: "pct_of_cat", label: "% of its category", num: true, render: pctOr },
          { key: "by_lender", label: "By lender", render: (v) => (
            <span className="text-xs text-gray-600 whitespace-nowrap">
              {Object.entries(v).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${formatIndian(n)}`).join(" · ")}
            </span>) },
          { key: "af_n", label: "Had paid AF", num: true, render: formatNumber },
          { key: "af_amount", label: "AF ₹", num: true, render: (v) => fmtCompact(v) },
          { key: "avg_hrs", label: "Avg time to reject", num: true, render: fmtHours },
          { key: "last_seen", label: "Last seen", num: true, render: (v) => (v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—") },
        ]}
        rows={reasonRows.map((r) => ({ ...r, _key: `${r.cat_key}|${r.reason}` }))} />
    </div>
  );
}
