import { useState } from "react";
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
  useRpmFilters, useRpmOverview, useRpmStatusBreakdown,
  useRpmLenderPerformance, useRpmDailyTrend,
} from "@/features/rpm/api";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayStr = toDateStr(new Date());
const daysAgo = (n) => toDateStr(new Date(Date.now() - n * 864e5));

const PRESETS = [
  ["All time", null, null],
  ["Last 7 days", daysAgo(6), todayStr],
  ["Last 30 days", daysAgo(29), todayStr],
  ["MTD", `${todayStr.slice(0, 7)}-01`, todayStr],
];

export default function RpmOverviewPage() {
  const [range, setRange] = useState({ label: "Last 30 days", from: daysAgo(29), to: todayStr });
  const [lender, setLender] = useState("");
  const filter = { dateFrom: range.from, dateTo: range.to, lender };

  const filters = useRpmFilters();
  const overview = useRpmOverview(filter);
  const statuses = useRpmStatusBreakdown(filter);
  const lenders = useRpmLenderPerformance(filter);
  const trend = useRpmDailyTrend(filter);

  if (overview.isPending) return <LoadingSpinner />;
  if (overview.isError && !overview.data)
    return <ErrorState error={overview.error} onRetry={overview.refetch} />;

  const d = overview.data || {};
  const statusRows = statuses.data || [];
  const lenderRows = (lenders.data || []).filter((r) => r.applications > 0);
  const trendRows = trend.data || [];

  return (
    <div className="space-y-6">
      <h1 className="page-title">RapidMoney Analytics</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={overview.lastUpdated} onRefresh={overview.refetch} />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={lender}
            onChange={(e) => setLender(e.target.value)}
            className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
          >
            <option value="">All lenders</option>
            {(filters.data?.lenders || []).map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          {PRESETS.map(([label, from, to]) => (
            <button
              key={label}
              onClick={() => setRange({ label, from, to })}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                range.label === label
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Headline funnel: sign-ups -> applications -> approved -> disbursed,
          then the book. Sign-ups are the real top -- roughly seven people
          register for every one who reaches a lender -- so the two counts are
          shown side by side and never conflated. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-7 gap-4">
        <KPICard label="Sign Ups" value={formatIndian(d.signups)} theme="purple" icon={UserPlus}
                 subtitle={d.signups_all_lenders && lender
                   ? "all lenders \u00b7 a sign-up has no lender yet"
                   : `${d.application_rate_pct ?? 0}% went on to apply`} />
        <KPICard label="Applications" value={formatIndian(d.applications)} theme="blue" icon={Activity}
                 subtitle={`${formatIndian(d.customers)} customers`} />
        <KPICard label="Approved" value={formatIndian(d.approved)} theme="light-blue" icon={CheckCircle}
                 subtitle={`${d.approval_pct ?? 0}% of applications`} />
        <KPICard label="Rejected" value={formatIndian(d.rejected)} theme="red" icon={XCircle}
                 subtitle={`${d.rejection_pct ?? 0}% of applications`} />
        <KPICard label="Disbursed" value={formatIndian(d.disbursed)} theme="navy" icon={Banknote}
                 subtitle={`${d.disbursal_pct ?? 0}% of applications · ${d.signup_to_disbursal_pct ?? 0}% of sign-ups`} />
        <KPICard label="Disbursed Amount" value={fmtCompact(d.gross_amount)} theme="sunset" icon={TrendingUp}
                 subtitle={`avg ${formatCurrency(d.avg_ticket)}`} />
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
      <ChartCard title="Applications & Disbursals" subtitle={`${trendRows.length} days`}>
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

        <ChartCard title="Status Detail" subtitle="Applications vs distinct customers">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium text-right">Applications</th>
                  <th className="py-2 pr-4 font-medium text-right">Customers</th>
                  <th className="py-2 pr-4 font-medium text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {statusRows.map((r) => (
                  <tr key={r.status} className="border-b border-gray-100">
                    <td className="py-2 pr-4 capitalize">{r.status.replace(/_/g, " ")}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.customers)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={Users} title="Lender Performance" />
      <ChartCard title="By Lender" subtitle="Not affected by the lender filter — this is the comparison">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Lender</th>
                <th className="py-2 pr-4 font-medium text-right">Applications</th>
                <th className="py-2 pr-4 font-medium text-right">Disbursed</th>
                <th className="py-2 pr-4 font-medium text-right">Disbursal %</th>
                <th className="py-2 pr-4 font-medium text-right">Rejected</th>
                <th className="py-2 pr-4 font-medium text-right">Rejection %</th>
                <th className="py-2 pr-4 font-medium text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {lenderRows.map((r) => (
                <tr key={r.lender} className="border-b border-gray-100">
                  <td className="py-2 pr-4">{r.lender}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.disbursed)}</td>
                  <td className="py-2 pr-4 text-right">{r.disbursal_pct ?? 0}%</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.rejected)}</td>
                  <td className="py-2 pr-4 text-right">{r.rejection_pct ?? 0}%</td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(r.outstanding)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
