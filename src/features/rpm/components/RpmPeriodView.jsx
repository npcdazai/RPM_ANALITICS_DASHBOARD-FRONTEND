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

function DeltaPill({ cur, prev, fmt = "int", lowerBetter = false }) {
  if (cur == null || prev == null) return null;
  const diff = Number(cur) - Number(prev);
  const flat = Math.abs(diff) < 1e-6;
  const pct = fmt === "pct" ? diff : (prev > 0 ? (diff / prev) * 100 : null);
  const good = !flat && (lowerBetter ? diff < 0 : diff > 0);
  const bad = !flat && (lowerBetter ? diff > 0 : diff < 0);
  const Arrow = flat ? Minus : (diff > 0 ? ArrowUpRight : ArrowDownRight);
  const label = fmt === "pct"
    ? `${diff > 0 ? "+" : ""}${diff.toFixed(2)} pp`
    : (pct != null ? `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%` : `${diff > 0 ? "+" : ""}${formatIndian(diff)}`);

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
  lender,
  setLender,
  lenders = [],
  completeOnly,
  setCompleteOnly,
  historyTitle = "History",
}) {
  if (query.isPending && !query.data) return <LoadingSpinner />;
  if (query.isError && !query.data)
    return <ErrorState error={query.error} onRetry={query.refetch} />;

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
        <select
          value={lender}
          onChange={(e) => setLender(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
        >
          <option value="">All lenders</option>
          {lenders.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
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
      </div>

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
      <ChartCard title={`${rng.current} vs ${rng.prior}`} subtitle={rng.label}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Metric</th>
                <th className="py-2 pr-4 font-medium text-right">Current</th>
                <th className="py-2 pr-4 font-medium text-right">Comparison</th>
                <th className="py-2 pr-4 font-medium text-right">Change</th>
                <th className="py-2 pr-4 font-medium text-right">Change %</th>
                <th className="py-2 pr-4 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => {
                const cls = row.better === true
                  ? "text-green-700 font-semibold"
                  : row.better === false
                    ? "text-red-700 font-semibold"
                    : "text-gray-600";
                const absText = row.abs == null
                  ? "—"
                  : (row.abs > 0 ? "+" : "") + (row.fmt === "pct" ? `${row.abs.toFixed(2)} pp` : fmtVal(row.abs, row.fmt));
                const relText = row.rel == null ? "—" : `${row.rel > 0 ? "+" : ""}${row.rel.toFixed(1)}%`;
                return (
                  <tr key={row.metric} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-medium text-gray-800">{row.metric}</td>
                    <td className="py-2 pr-4 text-right font-semibold">{fmtVal(row.cur, row.fmt)}</td>
                    <td className="py-2 pr-4 text-right text-gray-600">{fmtVal(row.prev, row.fmt)}</td>
                    <td className={`py-2 pr-4 text-right ${cls}`}>{absText}</td>
                    <td className={`py-2 pr-4 text-right ${cls}`}>{relText}</td>
                    <td className="py-2 pr-4 text-xs text-gray-400">{row.note || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* History Ledger */}
      <ChartCard title="History ledger (event dates)" subtitle="Reverse chronological order">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-3 font-medium">Period</th>
                <th className="py-2 pr-3 font-medium text-right">Started</th>
                <th className="py-2 pr-3 font-medium text-right">AF Paid</th>
                <th className="py-2 pr-3 font-medium text-right">AF ₹</th>
                <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                <th className="py-2 pr-3 font-medium text-right">Disbursed ₹</th>
                <th className="py-2 pr-3 font-medium text-right">ATS ₹</th>
                <th className="py-2 pr-3 font-medium text-right">AF→Disb %</th>
                <th className="py-2 pr-3 font-medium text-right">Collected ₹</th>
                <th className="py-2 pr-3 font-medium text-right">On time %</th>
              </tr>
            </thead>
            <tbody>
              {[...history].reverse().map((r) => (
                <tr key={r.period} className="border-b border-gray-100">
                  <td className="py-2 pr-3 font-medium whitespace-nowrap">{r.period}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.started)}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.af_paid)}</td>
                  <td className="py-2 pr-3 text-right">{fmtCompact(r.af_amount)}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.disbursed)}</td>
                  <td className="py-2 pr-3 text-right">{fmtCompact(r.gross_amount)}</td>
                  <td className="py-2 pr-3 text-right">{r.avg_ticket ? formatCurrency(r.avg_ticket) : "—"}</td>
                  <td className="py-2 pr-3 text-right">{r.af_to_disb_pct != null ? `${r.af_to_disb_pct}%` : "—"}</td>
                  <td className="py-2 pr-3 text-right">{fmtCompact(r.collected)}</td>
                  <td className="py-2 pr-3 text-right">{r.on_time_pct != null ? `${r.on_time_pct}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* By Lender & By Source */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="By lender" subtitle="Not affected by the lender filter — comparison across lenders">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-3 font-medium">Lender</th>
                  <th className="py-2 pr-3 font-medium text-right">AF Paid</th>
                  <th className="py-2 pr-3 font-medium text-right">Prior</th>
                  <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                  <th className="py-2 pr-3 font-medium text-right">Prior</th>
                  <th className="py-2 pr-3 font-medium text-right">Gross ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">ATS ₹</th>
                  <th className="py-2 pr-3 font-medium text-right">AF→Disb %</th>
                </tr>
              </thead>
              <tbody>
                {byLender.map((r) => (
                  <tr key={r.lender} className={`border-b border-gray-100 ${r.is_total ? "bg-primary-50/50 font-semibold" : ""}`}>
                    <td className="py-2 pr-3">{r.lender === "Overall" ? "Overall" : r.lender.split(" ")[0]}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.af_paid)}</td>
                    <td className="py-2 pr-3 text-right text-gray-400">{formatIndian(r.af_prev)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.disbursed)}</td>
                    <td className="py-2 pr-3 text-right text-gray-400">{formatIndian(r.disb_prev)}</td>
                    <td className="py-2 pr-3 text-right">{fmtCompact(r.gross_amount)}</td>
                    <td className="py-2 pr-3 text-right">{r.ats ? formatCurrency(r.ats) : "—"}</td>
                    <td className="py-2 pr-3 text-right">{r.af_to_disb != null ? `${r.af_to_disb}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="By UTM source (top 15)" subtitle="Attributed on workflow arrival via application_id">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-3 font-medium">Source</th>
                  <th className="py-2 pr-3 font-medium text-right">Users</th>
                  <th className="py-2 pr-3 font-medium text-right">Prior</th>
                  <th className="py-2 pr-3 font-medium text-right">Apps</th>
                  <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                  <th className="py-2 pr-3 font-medium text-right">Prior</th>
                  <th className="py-2 pr-3 font-medium text-right">Gross ₹</th>
                </tr>
              </thead>
              <tbody>
                {bySource.map((r) => (
                  <tr key={r.source} className="border-b border-gray-100">
                    <td className="py-2 pr-3 max-w-[160px] truncate" title={r.source}>{r.source}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.users)}</td>
                    <td className="py-2 pr-3 text-right text-gray-400">{formatIndian(r.users_prev)}</td>
                    <td className="py-2 pr-3 text-right">{formatIndian(r.applications)}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.disbursed)}</td>
                    <td className="py-2 pr-3 text-right text-gray-400">{formatIndian(r.disb_prev)}</td>
                    <td className="py-2 pr-3 text-right">{fmtCompact(r.gross_amount)}</td>
                  </tr>
                ))}
                {!bySource.length && (
                  <tr>
                    <td colSpan={7} className="py-3 text-gray-500">No UTM source data in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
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
  );
}
