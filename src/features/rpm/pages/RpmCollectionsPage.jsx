import { useState } from "react";
import {
  AlertTriangle, CheckCircle2, Coins, HandCoins, IndianRupee,
  ShieldCheck, Target, TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmCollServicing } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

const BUCKET_PRESETS = [
  ["1-30,31-60,61-90,90+", "Standard (30/60/90+)"],
  ["1-7,8-15,16-30,31-60,61-90,90+", "Fine (7/15/30/60/90+)"],
];

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

export default function RpmCollectionsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const [asOf, setAsOf] = useState("now");
  const [buckets, setBuckets] = useState(BUCKET_PRESETS[0][0]);
  const [npaDays, setNpaDays] = useState(90);

  const q = useRpmCollServicing({
    date_from: filter.date_from,
    date_to: filter.date_to,
    lender: filter.lender,
    as_of: asOf,
    buckets,
    npa_days: npaDays,
  });

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const k = d.kpis || {};
  const tgt = d.target_vs_actual || {};
  const ageing = d.ageing_buckets || [];
  const repDaily = d.repayments_by_payment_date || [];
  const modes = d.payment_modes || [];
  const dueDaily = d.by_due_date || [];
  const byLender = d.by_lender || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Collections &amp; Servicing</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            What is due, collected, and overdue — and how borrowers repaid in the selected period
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* Filters + Servicing Controls */}
      <div className="space-y-2.5">
        {/* No Channel Partner control: collections servicing does not take a partner yet. */}
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/collections/servicing"]} />
        <div className="bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-gray-500 font-medium">Book snapshot as of:</span>
            {[["now", "Now (today IST)"], ["range_end", `Range end (${d.to})`]].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setAsOf(val)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  asOf === val ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-gray-500 font-medium">
            DPD buckets:
            <select
              value={buckets}
              onChange={(e) => setBuckets(e.target.value)}
              className="border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold text-gray-700 bg-white"
            >
              {BUCKET_PRESETS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-gray-500 font-medium">
            NPA threshold:
            <select
              value={npaDays}
              onChange={(e) => setNpaDays(Number(e.target.value))}
              className="border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold text-gray-700 bg-white"
            >
              {[60, 75, 90, 120].map((n) => (
                <option key={n} value={n}>{n}+ DPD</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Headline Servicing KPIs */}
      <SectionHeader icon={Coins} title={`Servicing headline · ${d.from} to ${d.to}`} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          label="EMI due (due cohort)"
          value={fmtCompact(k.due_amt)}
          theme="blue"
          icon={IndianRupee}
          subtitle={`${formatIndian(k.due_count)} loans due · Mandate active ${fmtPct(k.mandate_active_pct)}`}
        />
        <KPICard
          label="Collected on due cohort"
          value={fmtCompact(k.collected_on_due)}
          theme="green"
          icon={HandCoins}
          subtitle={`${fmtPct(k.recovery_rate_pct)} recovered · Unpaid ${fmtCompact(k.unpaid_on_due)}`}
        />
        <KPICard
          label="Cash received (by pay date)"
          value={fmtCompact(k.cash_collected_in_window)}
          theme="teal"
          icon={CheckCircle2}
          subtitle={`Full ${fmtCompact(k.full_payments_amt)} · Part ${fmtCompact(k.part_payments_amt)}`}
        />
        <KPICard
          label="Collection target"
          value={tgt.target_amt != null ? fmtCompact(tgt.target_amt) : "Not set"}
          theme={tgt.achievement_pct != null && tgt.achievement_pct >= 100 ? "green" : "amber"}
          icon={Target}
          subtitle={tgt.target_amt != null
            ? `${fmtPct(tgt.achievement_pct)} achieved (${fmtCompact(tgt.actual_cash_amt)} cash)`
            : "Set targets on Target vs Actual page"}
        />
        <KPICard
          label={`Open overdue (as of ${d.asof_date})`}
          value={fmtCompact(k.open_overdue_amt)}
          theme="red"
          icon={AlertTriangle}
          subtitle={`${formatIndian(k.open_overdue_count)} loans · ${d.npa_days}+ DPD NPA: ${fmtCompact(k.npa_amt)} (${formatIndian(k.npa_count)})`}
        />
      </div>

      {/* Portfolio Delinquency & DPD Ageing */}
      <SectionHeader icon={AlertTriangle} title={`Open portfolio delinquency & DPD ageing as of ${d.asof_date}`} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Open book by DPD bucket (₹)" subtitle="Current not-yet-due vs overdue delinquency bands">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={ageing}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="bucket" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={moneyAxis} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Legend itemSorter={null} />
              <Bar dataKey="emi_unpaid" name="Unpaid EMI" fill={RPM.amount} radius={[4, 4, 0, 0]} />
              <Bar dataKey="outstanding_amt" name="Current Outstanding (incl. Charges)" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ClassTable title="DPD bucket breakdown"
          columns={[
            { key: "bucket", label: "Bucket", fmt: "text" },
            { key: "count", label: "Loans", fmt: "int" },
            { key: "principal", label: "Principal", fmt: "amt" },
            { key: "emi_unpaid", label: "Unpaid EMI", fmt: "amt" },
            { key: "outstanding_amt", label: "Outstanding", fmt: "amt" },
            { key: "share_pct", label: "Share", fmt: "pct", total: "sum" },
          ]}
          rows={ageing} rowKey={(b) => b.bucket} loading={q.isPending} error={q.error} />
      </div>

      {/* Repayments by Payment Date & Modes */}
      <SectionHeader icon={TrendingUp} title="Daily cash repayments by timing & mode" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <ChartCard title="Repayments received per day (Early / On due date / Late)" subtitle="Grouped by actual payment timestamp (IST)">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={repDaily}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="date" {...AXIS} />
                <YAxis {...AXIS} tickFormatter={moneyAxis} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
                <Legend itemSorter={null} />
                <Bar dataKey="early" name="Before due date" stackId="r" fill={RPM.disbursals} />
                <Bar dataKey="on_due" name="On due date" stackId="r" fill={RPM.applications} />
                <Bar dataKey="late" name="After due date (Late)" stackId="r" fill={RPM.amount} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-800">Payment modes</h3>
            <p className="text-xs text-gray-500">Cash collected by payment channel in selected dates</p>
          </div>
          <div className="space-y-2.5">
            {modes.map((m) => (
              <div key={m.mode} className="p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                <div className="flex justify-between items-center text-xs font-semibold text-gray-800">
                  <span>{m.mode}</span>
                  <span className="text-primary-700">{formatCurrency(m.amt)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-gray-500 mt-1">
                  <span>{formatIndian(m.count)} payments</span>
                  <span>{fmtPct(m.share_pct)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-gray-100">
            <h4 className="text-xs font-bold text-gray-700 mb-2">Full vs Part payment</h4>
            {(d.repayment_types || []).map((t) => (
              <div key={t.type} className="flex justify-between text-xs py-1 text-gray-600">
                <span>{t.type} ({formatIndian(t.count)})</span>
                <span className="font-semibold text-gray-800">{formatCurrency(t.amt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Due Cohort Trend & Lender Table */}
      <ChartCard title="Due-date collection curve" subtitle="Contractual EMI due vs collected and recovery rate by due date">
        <ResponsiveContainer width="100%" height={270}>
          <ComposedChart data={dueDaily}>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="date" {...AXIS} />
            <YAxis yAxisId="amt" {...AXIS} tickFormatter={moneyAxis} />
            <YAxis yAxisId="pct" orientation="right" {...AXIS} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend itemSorter={null} />
            <Bar yAxisId="amt" dataKey="collected" name="Collected (₹)" stackId="d" fill={RPM.disbursals} />
            <Bar yAxisId="amt" dataKey="unpaid" name="Unpaid (₹)" stackId="d" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
            <Line yAxisId="pct" type="monotone" dataKey="recovery_pct" name="Recovery %" stroke={RPM.amount} strokeWidth={2.5} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={ShieldCheck} title="Lender servicing summary" />
      <ClassTable title="By lender"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "due_loans", label: "Due Loans", fmt: "int", group: "Due in range" },
          { key: "emi_due", label: "EMI Due", fmt: "amt", group: "Due in range" },
          { key: "collected", label: "Collected", fmt: "amt", group: "Due in range" },
          { key: "recovery_pct", label: "Recovery %", fmt: "pct", group: "Due in range", ratio: ["collected", "emi_due"] },
          { key: "unpaid_emi", label: "Unpaid EMI", fmt: "amt", group: "Due in range" },
          { key: "open_overdue_count", label: "Open Overdue", fmt: "int", group: "Open book" },
          { key: "open_outstanding", label: "Open Outst.", fmt: "amt", group: "Open book" },
          { key: "npa_amt", label: `${d.npa_days}+ NPA`, fmt: "amt", group: "Open book",
            render: (l) => <span className="text-red-700 font-semibold">{formatCurrency(l.npa_amt)} ({formatIndian(l.npa_count)})</span> },
          { key: "npa_count", label: "NPA loans", fmt: "int", group: "Open book" },
          { key: "mandate_active_pct", label: "Mandate %", fmt: "pct", group: "Open book", total: "none" },
        ]}
        rows={byLender} rowKey={(l) => l.lender} loading={q.isPending} error={q.error} />
    </div>
  );
}
