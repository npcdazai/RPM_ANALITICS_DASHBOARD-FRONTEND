import { Fragment } from "react";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { Loader2 } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus, Activity, IndianRupee, Banknote, Wallet, Percent, TrendingUp, Building2, Megaphone, UserPlus } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import KPICard from "@/components/common/KPICard";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";

const fmtVal = (v, fmt) => {
  if (v === null || v === undefined) return "—";
  if (fmt === "inr") return formatCurrency(v);
  if (fmt === "pct") return `${Number(v).toFixed(2)}%`;
  return formatIndian(Math.round(Number(v)));
};

const fmtCompactOrVal = (v, fmt) => {
  if (v === null || v === undefined) return "—";
  if (fmt === "inr") return fmtCompact(v);
  if (fmt === "pct") return `${Number(v).toFixed(2)}%`;
  return formatIndian(Math.round(Number(v)));
};

/* The ledger arrives flat. These are the sections it naturally falls into,
   in funnel order, keyed on rpm_performance._PERIOD_KPI_SPEC. A key that is
   not listed is not dropped -- it lands in the trailing group, so a metric
   added to the backend still appears without a change here. */
const KPI_GROUPS = [
  { title: "Acquisition", keys: ["started", "avg_started_day"] },
  { title: "Assessment fees", keys: ["af_paid", "af_amount", "avg_af"] },
  { title: "KYC", keys: ["kyc_started", "kyc_approved", "kyc_rejected"] },
  { title: "Loan applications", keys: ["applications", "approved", "rejected", "approval_pct"] },
  { title: "Disbursals", keys: ["disbursed", "gross_amount", "net_amount", "avg_ticket",
                                "fresh_disb", "repeat_disb", "ats_fresh", "ats_repeat"] },
  { title: "Conversion", keys: ["af_to_disb_pct", "started_to_disb_pct"] },
  { title: "Collections", keys: ["emis_paid", "collected", "on_time_pct"] },
];

function groupLedger(ledger = []) {
  const byKey = new Map(ledger.filter((r) => r.key).map((r) => [r.key, r]));
  const used = new Set();
  const out = [];
  for (const g of KPI_GROUPS) {
    const rows = g.keys.map((k) => byKey.get(k)).filter(Boolean);
    rows.forEach((r) => used.add(r));
    if (rows.length) out.push({ title: g.title, rows });
  }
  const rest = ledger.filter((r) => !used.has(r));
  if (rest.length) out.push({ title: "Cohort follow-up", rows: rest });
  return out;
}

function DeltaPill({ cur, prev, fmt = "int", lowerBetter = false }) {
  if (cur == null || prev == null) return null;
  const diff = Number(cur) - Number(prev);
  const flat = Math.abs(diff) < 1e-6;
  /* Relative move against the prior value. For a rate this is a ratio of two
     rates, which is NOT the same as the point difference: 66.75% -> 86.28% is
     +19.53 pp and +29.3%. Both are shown, points first, because the points are
     the move and the ratio is how big that move was for this metric. */
  const rel = prev > 0 ? (diff / prev) * 100 : null;
  const good = !flat && (lowerBetter ? diff < 0 : diff > 0);
  const bad = !flat && (lowerBetter ? diff > 0 : diff < 0);
  const Arrow = flat ? Minus : (diff > 0 ? ArrowUpRight : ArrowDownRight);
  const sign = (n) => (n > 0 ? "+" : "");
  const label = fmt === "pct"
    ? `${sign(diff)}${diff.toFixed(2)} pp${rel != null ? ` · ${sign(rel)}${rel.toFixed(1)}%` : ""}`
    : (rel != null ? `${sign(rel)}${rel.toFixed(1)}%` : `${sign(diff)}${formatIndian(diff)}`);

  return (
    <span className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold rounded-lg px-2 py-0.5 ${
      good ? "bg-green-50 text-green-700" : bad ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-600"
    }`}>
      <Arrow className="w-3.5 h-3.5" />
      {label}
      <span className="font-normal opacity-70">vs prior</span>
    </span>
  );
}

/* The period cards now render through the shared KPICard, so they match every
   other KPI in the dashboard instead of being a second, slightly different
   card. The period comparison keeps its own DeltaPill, passed as children --
   that is the one thing KPICard has no concept of. */
function PeriodCard({ label, value, sub, cur, prev, fmt = "int", icon: Icon, theme = "blue" }) {
  return (
    <KPICard label={label} value={value} subtitle={sub} icon={Icon} theme={theme}>
      <DeltaPill cur={cur} prev={prev} fmt={fmt} />
    </KPICard>
  );
}

export const boxCls = "flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm";
export const inputCls = "text-sm font-semibold text-gray-700 border-none outline-none bg-transparent";

export function SegControl({ value, options, onChange }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1 shadow-sm">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            value === v ? "bg-primary-600 text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function RpmPeriodView({
  title,
  question,
  query,
  controls,
  rpmF,
  endpoints = [],
  lender,
  completeOnly,
  setCompleteOnly,
  historyTitle = "History",
}) {
  if (query.isPending && !query.data) return <LoadingSpinner />;
  if (query.isError && !query.data)
    return <ErrorState error={query.error} onRetry={query.refetch} />;

  const busy = query.isFetching && Boolean(query.data);

  const d = query.data || {};
  const k = d.kpis || {};
  const rng = d.range || {};
  const ledger = d.ledger || [];
  const history = d.history || [];
  const byLender = d.by_lender || [];
  const bySource = d.by_source || [];
  const hasPrev = rng.has_prev !== false;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="text-sm text-gray-500 mt-1">{question}</p>
        </div>
        <LiveBadge lastUpdated={query.lastUpdated} onRefresh={query.refetch} />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {/* The shared Lender / Channel filter (dates: this page picks its own period). */}
        <RpmFilterBar f={rpmF} dates={false} endpoints={endpoints} />
        {controls}
        <label className={`${boxCls} cursor-pointer select-none`}>
          <input
            type="checkbox"
            checked={completeOnly}
            onChange={(e) => setCompleteOnly(e.target.checked)}
            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          <span className="text-xs font-semibold text-gray-700">Complete days only</span>
        </label>
        {busy && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 px-3 py-2 text-xs font-semibold text-primary-700"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Updating…
          </span>
        )}
      </div>

      {/* Everything below is the previous answer until the new one lands;
          dimmed and inert so a stale number is never mistaken for the
          filtered one. */}
      <div
        aria-busy={busy}
        className={busy ? "opacity-50 pointer-events-none transition-opacity" : "transition-opacity"}
      >
      <div className="space-y-6">

      {/* Comparison strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
        <span className="bg-primary-100 text-primary-900 font-semibold px-3 py-1.5 rounded-lg">
          Comparing <strong>{rng.current}</strong> vs <strong>{rng.prior}</strong> ({rng.label})
        </span>
        {d.data_bounds?.disb_max && (
          <span className="text-gray-400">
            Data through {d.data_bounds.wf_max} (completed disbursals through {d.data_bounds.disb_max})
          </span>
        )}
      </div>

      {d.note && (
        <div className="px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-800">
          {d.note}
        </div>
      )}

      {/* Headline KPI Cards. Sign Ups leads: it is the top of the funnel, and
          every rate below is only legible once you know how many people the
          day actually brought in. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8 gap-4">
        <PeriodCard
          label="Sign Ups"
          theme="purple"
          value={formatIndian(k.signups)}
          sub={lender
            ? "all lenders \u00b7 a sign-up has no lender yet"
            : `${formatIndian(k.avg_signups_day)} / day${hasPrev && k.signups_prev != null ? ` \u00b7 prior ${formatIndian(k.signups_prev)}` : ""}`}
          cur={k.signups}
          prev={k.signups_prev}
          icon={UserPlus}
        />
        <PeriodCard
          label="Sign Up → AF"
          theme="light-blue"
          value={k.signup_to_af_pct != null ? `${k.signup_to_af_pct}%` : "—"}
          sub={`${k.signup_to_disb_pct ?? 0}% reach disbursal${hasPrev && k.signup_to_af_prev != null ? ` \u00b7 prior ${k.signup_to_af_prev}%` : ""}`}
          cur={k.signup_to_af_pct}
          prev={k.signup_to_af_prev}
          icon={Percent}
        />
        <PeriodCard
          label="Journeys Started"
          theme="blue"
          value={formatIndian(k.started)}
          /* Exceeds sign-ups when people who registered earlier come back and
             begin a fresh application -- 374 of them on the day this was
             questioned. Both numbers are right; only the labels were silent. */
          sub={[`${formatIndian(k.avg_started_day)} / day${hasPrev && k.started_prev != null ? ` \u00b7 prior ${formatIndian(k.started_prev)}` : ""}`,
                "includes returning users, so it can exceed sign-ups"]}
          cur={k.started}
          prev={k.started_prev}
          icon={Activity}
        />
        <PeriodCard
          label="AF Payments"
          theme="amber"
          value={formatIndian(k.af_paid)}
          sub={`${fmtCompact(k.af_amount)}${hasPrev && k.af_prev != null ? ` · prior ${formatIndian(k.af_prev)}` : ""}`}
          cur={k.af_paid}
          prev={k.af_prev}
          icon={IndianRupee}
        />
        <PeriodCard
          label="Disbursals"
          theme="navy"
          value={formatIndian(k.disbursed)}
          sub={hasPrev && k.disbursed_prev != null ? `prior ${formatIndian(k.disbursed_prev)}` : "completed disbursals"}
          cur={k.disbursed}
          prev={k.disbursed_prev}
          icon={Banknote}
        />
        <PeriodCard
          label="Disbursed ₹"
          theme="sunset"
          value={fmtCompact(k.gross_amount)}
          sub={`ATS ${k.avg_ticket ? formatCurrency(k.avg_ticket) : "—"} (fresh ${k.ats_fresh ? formatCurrency(k.ats_fresh) : "—"} | repeat ${k.ats_repeat ? formatCurrency(k.ats_repeat) : "—"})`}
          cur={k.gross_amount}
          prev={k.gross_prev}
          icon={TrendingUp}
        />
        <PeriodCard
          label="Collections ₹"
          theme="green"
          value={fmtCompact(k.collected)}
          sub={hasPrev && k.collected_prev != null ? `prior ${fmtCompact(k.collected_prev)}` : "repayment report"}
          cur={k.collected}
          prev={k.collected_prev}
          icon={Wallet}
        />
        <PeriodCard
          label="AF → Disbursal %"
          theme="brown"
          value={k.af_to_disb_pct != null ? `${k.af_to_disb_pct.toFixed(1)}%` : "—"}
          sub="same-period ratio"
          cur={k.af_to_disb_pct}
          prev={k.af_to_disb_prev}
          fmt="pct"
          icon={Percent}
        />
      </div>

      {/* History Trend Chart */}
      <SectionHeader icon={TrendingUp} title={historyTitle} />
      <ChartCard title="Volume and disbursed amount" subtitle={`${history.length} periods`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={history} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="period" {...AXIS} />
            <YAxis yAxisId="l" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <YAxis yAxisId="r" orientation="right" tickFormatter={(v) => fmtCompact(v)} {...AXIS} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, n) => [n === "Disbursed ₹" ? fmtCompact(v) : formatIndian(v), n]}
            />
            <Legend />
            <Bar yAxisId="l" dataKey="started" name="Journeys started" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="af_paid" name="AF payments" fill={RPM.brand} />
            <Bar yAxisId="l" dataKey="disbursed" name="Disbursals" fill={RPM.disbursals} />
            <Line yAxisId="r" type="monotone" dataKey="gross_amount" name="Disbursed ₹" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Full KPI Comparison Ledger */}
      <SectionHeader icon={Activity} title="KPI Comparison" />
      <ChartCard
        title={`${rng.current} vs ${rng.prior}`}
        subtitle={`${rng.label} · each value is shown as a percentage of the other period; rate metrics change in percentage points`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 z-10 bg-white">
              <tr className="border-b-2 border-gray-200 text-gray-500">
                <th className="py-2.5 pr-4 text-left font-semibold">Metric</th>
                <th className="py-2.5 pr-8 text-right font-semibold">Current</th>
                <th className="py-2.5 pr-8 text-right font-semibold">Comparison</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Change</th>
                <th className="py-2.5 text-left font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody>
              {groupLedger(ledger).map((group) => (
                <Fragment key={group.title}>
                  <tr>
                    <td
                      colSpan={5}
                      className="pt-5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400"
                    >
                      {group.title}
                    </td>
                  </tr>
                  {group.rows.map((row) => {
                    const up = row.abs != null && row.abs > 0;
                    const flat = row.abs == null || row.abs === 0;
                    /* Arrow carries the DIRECTION, colour carries whether that
                       direction is good news -- a fall in rejections is green
                       and still points down. Colour alone would say neither to
                       a reader who cannot separate red from green. */
                    const Arrow = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
                    const tone = row.better === true
                      ? "bg-green-50 text-green-700"
                      : row.better === false
                        ? "bg-red-50 text-red-700"
                        : "bg-gray-100 text-gray-500";
                    const absText = row.abs == null
                      ? "—"
                      : (row.abs > 0 ? "+" : "")
                        + (row.fmt === "pct" ? `${row.abs.toFixed(2)} pp` : fmtVal(row.abs, row.fmt));
                    const relText = row.rel == null
                      ? null
                      : `${row.rel > 0 ? "+" : ""}${row.rel.toFixed(1)}%`;
                    /* Each value as a percentage of the other. Division
                       by zero yields no percentage rather than an infinite
                       one -- "up from nothing" is not a ratio. */
                    const ratio = (a, b) =>
                      a == null || b == null || Number(b) === 0
                        ? null
                        : (Number(a) / Number(b)) * 100;
                    const curIdx = ratio(row.cur, row.prev);
                    const prevIdx = ratio(row.prev, row.cur);
                    /* A decimal is worth having at 111.5%, not at 3,265% --
                       and the wide ones only appear where a metric collapsed,
                       which is exactly when the reader wants the magnitude,
                       not the precision. */
                    const fmtIdx = (v) =>
                      v == null
                        ? ""
                        : v >= 1000
                          ? `${Math.round(v).toLocaleString("en-IN")}%`
                          : `${v.toFixed(1)}%`;

                    return (
                      <tr
                        key={row.metric}
                        className="border-b border-gray-100 transition-colors hover:bg-gray-50/70"
                      >
                        <td className="py-2.5 pr-4 font-medium text-gray-800">{row.metric}</td>

                        {/* Number and its index share a baseline, and the index
                            sits in a fixed-width slot so the column scans. */}
                        <td className="py-2.5 pr-8 text-right">
                          <span className="inline-flex items-baseline justify-end gap-2.5">
                            <span className="font-semibold text-gray-900">
                              {fmtVal(row.cur, row.fmt)}
                            </span>
                            <span className="w-16 text-right text-xs text-gray-400">
                              {fmtIdx(curIdx)}
                            </span>
                          </span>
                        </td>

                        {/* The mirror of Current's index: this period as a
                            share of the current one. Same fixed-width slot, so
                            the two columns stay parallel. */}
                        <td className="py-2.5 pr-8 text-right">
                          <span className="inline-flex items-baseline justify-end gap-2.5">
                            <span className="text-gray-500">{fmtVal(row.prev, row.fmt)}</span>
                            <span className="w-16 text-right text-xs text-gray-400">
                              {fmtIdx(prevIdx)}
                            </span>
                          </span>
                        </td>

                        <td className="py-2.5 pr-4 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold ${tone}`}
                          >
                            <Arrow className="h-3 w-3 shrink-0" />
                            <span>{absText}</span>
                            {relText && <span className="font-normal opacity-70">{relText}</span>}
                          </span>
                        </td>

                        <td className="py-2.5 text-xs text-gray-400">{row.note || ""}</td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* History Ledger */}
      <ClassTable title="History ledger (event dates)" subtitle="Reverse chronological order"
        columns={[
          { key: "period", label: "Period", fmt: "text" },
          { key: "started", label: "Started", fmt: "int" },
          { key: "af_paid", label: "AF Paid", fmt: "int" },
          { key: "af_amount", label: "AF ₹", fmt: "lakh" },
          { key: "disbursed", label: "Disbursed", fmt: "int" },
          { key: "gross_amount", label: "Disbursed ₹", fmt: "lakh" },
          { key: "avg_ticket", label: "ATS ₹", fmt: "amt", total: (_r, t) => (t.disbursed ? t.gross_amount / t.disbursed : null) },
          { key: "af_to_disb_pct", label: "AF→Disb %", fmt: "pct", total: "none" },
          { key: "collected", label: "Collected ₹", fmt: "lakh" },
          { key: "on_time_pct", label: "On time %", fmt: "pct", total: "none" },
        ]}
        rows={[...history].reverse()} rowKey={(r) => r.period}
        chart={{ x: "period", series: ["started", "af_paid", "disbursed"], type: "line" }} />

      {/* By Lender & By Source */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ClassTable title="By lender" subtitle="Not affected by the lender filter — comparison across lenders · Overall row from the server"
          totalRow={false}
          columns={[
            { key: "lender", label: "Lender", fmt: "text", render: (r) => (r.lender === "Overall" ? <strong>Overall</strong> : r.lender.split(" ")[0]) },
            { key: "af_paid", label: "AF Paid", fmt: "int", group: "AF paid" },
            { key: "af_prev", label: "Prior", fmt: "int", group: "AF paid" },
            ...(byLender.some((r) => "applications" in r) ? [
              { key: "applications", label: "Applications", fmt: "int", group: "Applications" },
              { key: "apps_prev", label: "Prior", fmt: "int", group: "Applications" },
            ] : []),
            { key: "disbursed", label: "Disbursed", fmt: "int", group: "Disbursed" },
            { key: "disb_prev", label: "Prior", fmt: "int", group: "Disbursed" },
            { key: "gross_amount", label: "Gross ₹", fmt: "lakh", group: "Gross" },
            ...(byLender.some((r) => "gross_prev" in r) ? [{ key: "gross_prev", label: "Prior", fmt: "lakh", group: "Gross" }] : []),
            { key: "ats", label: "ATS ₹", fmt: "amt", group: "ATS" },
            ...(byLender.some((r) => "ats_prev" in r) ? [{ key: "ats_prev", label: "Prior", fmt: "amt", group: "ATS" }] : []),
            { key: "af_to_disb", label: "AF→Disb %", fmt: "pct", group: "AF → disbursal" },
            ...(byLender.some((r) => "af_to_disb_prev" in r)
              ? [{ key: "af_to_disb_prev", label: "Prior", fmt: "pct", group: "AF → disbursal" }] : []),
          ]}
          rows={byLender} rowKey={(r) => r.lender} />

        <ClassTable title="By UTM source (top 15)" subtitle="Attributed on workflow arrival via application_id · Total = the 15 shown"
          columns={[
            { key: "source", label: "Source", fmt: "text" },
            { key: "users", label: "Users", fmt: "int", group: "Users" },
            { key: "users_prev", label: "Prior", fmt: "int", group: "Users" },
            { key: "applications", label: "Apps", fmt: "int", group: "Loans" },
            { key: "disbursed", label: "Disbursed", fmt: "int", group: "Loans" },
            { key: "disb_prev", label: "Prior", fmt: "int", group: "Loans" },
            { key: "gross_amount", label: "Gross ₹", fmt: "lakh", group: "Loans" },
          ]}
          rows={bySource} rowKey={(r) => r.source} empty="No UTM source data in this window." />
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          All measures are counted on their own IST event dates: workflows on <code className="mx-1">workflow_started_at</code>,
          assessment fees on <code className="mx-1">completed_at</code>, loan applications on <code className="mx-1">application_date</code>,
          completed disbursals on <code className="mx-1">disbursed_at</code>, and repayments on <code className="mx-1">payment_date</code>.
          Fresh vs repeat disbursals classify each customer&apos;s earliest completed disbursal across all history as Fresh and later loans as Repeat.
          With <strong>Complete days only</strong> enabled, periods stop at the latest fully settled day so a partial today never distorts comparisons.
        </p>
      </ChartCard>
      </div>
      </div>
    </div>
  );
}
