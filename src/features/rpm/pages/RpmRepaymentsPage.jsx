import { Wallet, CheckCircle, AlertTriangle, Clock, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmRepaymentOverview, useRpmRepaymentAgeing,
  useRpmRepaymentTrend, useRpmRepaymentByLender, useRpmRepaymentModes,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

/* Ageing goes from concern to alarm, so the buckets darken towards red rather
   than using the green ramp — none of this is a success state. */
const BUCKET_COLOUR = {
  "1-30 days": "#F59E0B", "31-60 days": "#EA7317",
  "61-90 days": "#DC5318", "90+ days": "#D32F2F",
};

export default function RpmRepaymentsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const ov = useRpmRepaymentOverview(filter);
  const ageing = useRpmRepaymentAgeing(filter);
  const trend = useRpmRepaymentTrend(filter);
  const lenders = useRpmRepaymentByLender(filter);
  const modes = useRpmRepaymentModes(filter);

  if (ov.isPending) return <LoadingSpinner />;
  if (ov.isError && !ov.data) return <ErrorState error={ov.error} onRetry={ov.refetch} />;

  const d = ov.data || {};
  const ageRows = ageing.data || [];
  const trendRows = trend.data || [];
  const lenderRows = lenders.data || [];
  const modeRows = modes.data || [];
  const worst = ageRows.find((b) => b.bucket === "90+ days");

  return (
    <div className="space-y-6">
      <h1 className="page-title">Repayments &amp; Collections</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={ov.lastUpdated} onRefresh={ov.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/repayments/ageing", "/rpm/repayments/by-lender", "/rpm/repayments/modes", "/rpm/repayments/overview", "/rpm/repayments/trend"]} />
      </div>

      {/* Collections — a flow over the selected dates. */}
      <SectionHeader icon={Wallet} title="Collections" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Collected" value={fmtCompact(d.collected)} theme="green" icon={Wallet}
                 subtitle={`${formatIndian(d.emis_paid)} EMIs in range`} />
        <KPICard label="On Time" value={`${d.on_time_pct ?? 0}%`} theme="light-blue" icon={CheckCircle}
                 subtitle={`${formatIndian(d.on_time)} paid on or before the EMI date`} />
        <KPICard label="Late" value={formatIndian(d.late)} theme="amber" icon={Clock}
                 subtitle={`avg ${d.avg_days_late ?? 0} days past the EMI date`} />
        <KPICard label="Interest + Charges" value={fmtCompact((d.interest || 0) + (d.charges || 0))}
                 theme="purple" icon={TrendingUp}
                 subtitle={`of ${fmtCompact(d.collected)} collected`} />
      </div>

      {/* The book — a position as of now, never date-filtered. */}
      <SectionHeader icon={AlertTriangle} title="The Book (as of now)" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Outstanding" value={fmtCompact(d.book_outstanding)} theme="blue" icon={Wallet}
                 subtitle={`${formatIndian((d.active || 0) + (d.overdue || 0))} open loans`} />
        <KPICard label="Active" value={formatIndian(d.active)} theme="light-blue" icon={CheckCircle}
                 subtitle={fmtCompact(d.active_amount)} />
        <KPICard label="Overdue" value={formatIndian(d.overdue)} theme="red" icon={AlertTriangle}
                 subtitle={`${fmtCompact(d.overdue_amount)} · ${d.overdue_share_pct ?? 0}% of the book`} />
        <KPICard label="Avg Days Past Due" value={d.avg_dpd ?? 0} theme="orange" icon={Clock}
                 subtitle="across overdue loans" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Overdue ageing"
                   subtitle={worst ? `${fmtCompact(worst.amount)} is 90+ days past due` : "by days past due"}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={ageRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="bucket" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE}
                       formatter={(v, n, p) => [`${fmtCompact(p.payload.amount)} · ${formatIndian(v)} loans`, "Overdue"]} />
              <Bar dataKey="loans" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => `${v}%`} style={{ fontSize: 11 }} />
                {ageRows.map((b) => <Cell key={b.bucket} fill={BUCKET_COLOUR[b.bucket]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ClassTable title="How borrowers pay" subtitle="Completed repayments, by method and gateway"
          columns={[
            { key: "method", label: "Method", fmt: "text" },
            { key: "gateway", label: "Gateway", fmt: "text" },
            { key: "txns", label: "Payments", fmt: "int" },
            { key: "amount", label: "Amount", fmt: "lakh" },
            { key: "pct", label: "%", fmt: "pct", total: "sum" },
          ]}
          rows={modeRows} rowKey={(r) => `${r.method}|${r.gateway}`} loading={modes.isPending} error={modes.error}
          empty="No completed repayments in this range." />
      </div>

      <SectionHeader icon={TrendingUp} title="Collection Trend" />
      <ChartCard title="Daily collections" subtitle={`${trendRows.length} days · on-time vs late`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={trendRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE}
                     formatter={(v, n) => [n === "Amount" ? fmtCompact(v) : formatIndian(v), n]} />
            <Legend itemSorter={null} />
            <Bar yAxisId="l" dataKey="on_time" name="On time" stackId="a" fill={RPM.disbursals} />
            <Bar yAxisId="l" dataKey="late" name="Late" stackId="a" fill={RPM.amount} />
            <Line yAxisId="r" type="monotone" dataKey="amount" name="Amount" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <ClassTable title="By lender" subtitle="Collections and punctuality — not affected by the lender filter"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "emis_paid", label: "EMIs paid", fmt: "int" },
          { key: "collected", label: "Collected", fmt: "lakh" },
          { key: "on_time_pct", label: "On time", fmt: "pct", total: "none" },
          { key: "avg_days_late", label: "Avg days late", fmt: "dec", total: "none" },
        ]}
        rows={lenderRows} rowKey={(r) => r.lender} loading={lenders.isPending} error={lenders.error}
        chart={{ x: "lender", series: ["emis_paid"] }} />

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          <strong>Collections</strong> are a flow: EMIs whose payment landed inside the selected dates,
          from the repayment report, which carries the EMI date beside the payment date — the only place
          the on-time question can be answered. <strong>The book</strong> is a position and is always as
          of now, never date-filtered; ageing counts days past the loan&apos;s due date. The two are shown
          apart on purpose: a single &ldquo;repayment rate&rdquo; spanning both would compare a flow with
          a stock. The report covers settled loans, so overdue loans appear in the book, not in collections.
        </p>
      </ChartCard>
    </div>
  );
}
