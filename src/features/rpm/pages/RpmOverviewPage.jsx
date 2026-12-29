import {
  Banknote, CheckCircle, TrendingUp, Users, UserPlus, XCircle, Hourglass, PieChart as PieIcon, Activity,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, STATUS_COLOUR, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmOverview, useRpmStatusBreakdown,
  useRpmLenderPerformance, useRpmDailyTrend,
  useRpmAfDaily, useRpmAfByLender, useRpmExecutiveSummary,
} from "@/features/rpm/api";
import { deltaBadge } from "@/features/rpm/lib/livePace";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";


export default function RpmOverviewPage() {
  const rpmF = useRpmFilter();
  const { lender, filter } = rpmF;

  const overview = useRpmOverview(filter);
  const statuses = useRpmStatusBreakdown(filter);
  const lenders = useRpmLenderPerformance(filter);
  const trend = useRpmDailyTrend(filter);
  // Gap batch 3 (round 2): prior-period change badges, AF line, AF by lender.
  const exec = useRpmExecutiveSummary(filter);
  const afDaily = useRpmAfDaily(filter);
  const afLender = useRpmAfByLender(filter);

  if (overview.isPending) return <LoadingSpinner />;
  if (overview.isError && !overview.data)
    return <ErrorState error={overview.error} onRetry={overview.refetch} />;

  const d = overview.data || {};
  const statusRows = statuses.data || [];
  const afByLender = Object.fromEntries((afLender.data || []).map((r) => [r.lender, r]));
  const lenderRows = (lenders.data || []).filter((r) => r.applications > 0).map((r) => ({
    ...r, af_paid: afByLender[r.lender]?.payments ?? null, af_amount: afByLender[r.lender]?.amount ?? null,
  }));
  const afByDay = Object.fromEntries((afDaily.data || []).map((r) => [r.day, r.payments]));
  const trendRows = (trend.data || []).map((r) => ({ ...r, af_paid: afByDay[r.day] ?? 0 }));
  const dl = exec.data?.delta || {};
  const prev = exec.data?.previous_range;
  const vs = prev ? `vs ${prev.from} to ${prev.to}` : "vs prior";
  const badge = (key) => deltaBadge(dl[key], vs) || undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">By lender</h1>
        <p className="text-sm text-gray-500 mt-1">The period at a glance with the comparison across lenders; the lender filter narrows everything but the lender table.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={overview.lastUpdated} onRefresh={overview.refetch} />
      </div>

      <RpmFilterBar f={rpmF}

        endpoints={["/rpm/trends/daily", "/rpm/lenders/performance", "/rpm/overview", "/rpm/status-breakdown",
          "/rpm/executive/summary", "/rpm/af/daily", "/rpm/af/by-lender"]} />

      {/* Headline funnel: sign-ups -> applications -> approved -> disbursed,
          then the book. Sign-ups are the real top -- roughly seven people
          register for every one who reaches a lender -- so the two counts are
          shown side by side and never conflated. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-7 gap-4">
        <KPICard label="Sign Ups" value={formatIndian(d.signups)} theme="purple" icon={UserPlus}
                 subtitle={d.signups_all_lenders && lender
                   ? "all lenders \u00b7 a sign-up has no lender yet"
                   : `${d.application_rate_pct ?? 0}% went on to apply${d.signups_as_of ? ` \u00b7 as of ${d.signups_as_of}` : ""}`} />
        <KPICard label="Applications" value={formatIndian(d.applications)} theme="blue" icon={Activity}
                 subtitle={`${formatIndian(d.customers)} customers`} badge={badge("applications")} />
        <KPICard label="Approved" value={formatIndian(d.approved)} theme="light-blue" icon={CheckCircle}
                 subtitle={`${d.approval_pct ?? 0}% of applications`} badge={badge("approval_pct")} />
        <KPICard label="Rejected" value={formatIndian(d.rejected)} theme="red" icon={XCircle}
                 subtitle={`${d.rejection_pct ?? 0}% of applications`} badge={badge("rejection_pct")} />
        <KPICard label="Disbursals" value={formatIndian(d.disbursed)} theme="navy" icon={Banknote}
                 subtitle={`${d.disbursal_pct ?? 0}% of applications · ${d.signup_to_disbursal_pct ?? 0}% of sign-ups`}
                 badge={badge("disbursed")} />
        <KPICard label="Disbursed Amount" value={fmtCompact(d.gross_amount)} theme="sunset" icon={TrendingUp}
                 subtitle={`avg ${formatCurrency(d.avg_ticket)}`} badge={badge("gross_amount")} />
        <KPICard label="In Pipeline" value={formatIndian(d.in_pipeline)} theme="amber" icon={Hourglass}
                 subtitle="approved, awaiting disbursal" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KPICard label="Repaid" value={fmtCompact(d.repaid_amount)} theme="green" icon={CheckCircle}
                 subtitle="collected to date" />
        <KPICard label="Outstanding" value={fmtCompact(d.outstanding)} theme="orange" icon={Hourglass}
                 subtitle="active and overdue loans" />
        <KPICard label="Unique Customers" value={formatIndian(d.customers)} theme="purple" icon={Users}
                 subtitle={`${formatIndian(d.borrowers)} have borrowed`} />
      </div>

      <SectionHeader icon={Activity} title="Daily Trend" />
      <ChartCard title="Applications, AF paid & Disbursals"
        subtitle={`${trendRows.length} days · each on its own event date (application, fee payment, disbursal)`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={trendRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) =>
              [n === "Amount" ? fmtCompact(v) : formatIndian(v), n]} />
            <Legend />
            <Bar yAxisId="l" dataKey="applications" name="Applications" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="disbursals" name="Disbursals" fill={RPM.disbursals} />
            <Line yAxisId="l" type="monotone" dataKey="af_paid" name="AF paid" stroke={RPM.applications} strokeDasharray="4 3" dot={false} />
            <Line yAxisId="r" type="monotone" dataKey="amount" name="Amount" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={PieIcon} title="Application Status" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartCard title="Status Distribution" subtitle={`${formatIndian(d.applications)} applications`}>
          <ResponsiveContainer width="100%" height={340}>
            <PieChart>
              <Pie data={statusRows} dataKey="applications" nameKey="status"
                   cx="50%" cy="50%" innerRadius={70} outerRadius={130} paddingAngle={3}
                   label={({ status, applications }) => `${status}: ${formatIndian(applications)}`}>
                {statusRows.map((r) => (
                  <Cell key={r.status} fill={STATUS_COLOUR[r.status] || RPM.baseline} />
                ))}
              </Pie>
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Applications"]} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ClassTable title="Status Detail" subtitle="Applications vs distinct customers"
          columns={[
            { key: "status", label: "Status", fmt: "text", render: (r) => <span className="capitalize">{r.status.replace(/_/g, " ")}</span> },
            { key: "applications", label: "Applications", fmt: "int", share: true, shareLabel: "%" },
            { key: "customers", label: "Customers", fmt: "int", total: "none", hint: "Distinct customers; not summed (one customer can sit in two statuses)" },
          ]}
          rows={statusRows} rowKey={(r) => r.status} loading={statuses.isPending} error={statuses.error} />
      </div>

      <SectionHeader icon={Users} title="Lender Performance" />
      <ClassTable title="By Lender" subtitle="Not affected by the lender filter — this is the comparison"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "applications", label: "Applications", fmt: "int" },
          { key: "disbursed", label: "Disbursed", fmt: "int", pctOf: "applications", pctLabel: "Disbursal %" },
          { key: "rejected", label: "Rejected", fmt: "int", pctOf: "applications", pctLabel: "Rejection %" },
          { key: "af_paid", label: "AF paid", fmt: "int", group: "Assessment fee" },
          { key: "af_amount", label: "AF ₹", fmt: "amt", group: "Assessment fee" },
          { key: "outstanding", label: "Outstanding", fmt: "lakh" },
        ]}
        note="AF paid = fees paid in the window on their payment date, by the lender on the fee report."
        rows={lenderRows} rowKey={(r) => r.lender} loading={lenders.isPending} error={lenders.error}
        chart={{ x: "lender", series: ["applications", "disbursed", "rejected"] }} />
    </div>
  );
}
