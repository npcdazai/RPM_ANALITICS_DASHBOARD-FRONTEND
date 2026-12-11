import {
  Banknote, CheckCircle, TrendingUp, PieChart as PieIcon,
  ArrowRightLeft, Activity, FileCheck, Hourglass, XCircle
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, Area,
} from "recharts";
import { formatIndian, formatCurrency, fmtCompact, fmtDate, fmtMonth, formatNumber } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useDisbursementsSummary, useHourlyDisbursements } from "@/features/metrics/api";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());


export default function DisbursementsPage() {
  const summary = useDisbursementsSummary();
  const hourlyQuery = useHourlyDisbursements();
  const data = summary.data;
  const hourlyDisbursements = hourlyQuery.data || [];

  // Ready for Disbursement: the whole queue. The per-lender view (and the
  // lender-wise range block that used to filter this card) lives on Lenders.
  const rfdCnt = data?.ready_cnt ?? 0;
  const rfdSubtitle = `${fmtCompact(data?.ready_amount ?? 0)} queued to disburse`;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Disbursement Analytics</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards - 5 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4">
        <KPICard label="Total Disbursed" value={formatIndian(data.total_disbursed)} subtitle="Completed loans" theme="blue" icon={CheckCircle} />
        <KPICard label="Gross Amount" value={fmtCompact(data.total_gross)} subtitle={`${formatIndian(data.total_disbursed)} transactions`} theme="light-blue" icon={Banknote} />
        <KPICard label="Pending Approval" value={formatIndian(data.pending_approval_cnt)} subtitle={`${fmtCompact(data.pending_approval_amount)} · approved, pre-disbursement`} theme="amber" icon={Hourglass} />
        <KPICard label="Avg Ticket Size" value={formatCurrency(data.avg_ticket)} subtitle="Per disbursed loan" theme="orange" icon={TrendingUp} />
        <KPICard label="Ready for Disbursement" value={formatIndian(rfdCnt)} subtitle={rfdSubtitle} theme="sunset" icon={FileCheck} />
      </div>

      {/* Lender-wise disbursal (Lenders page) and the monthly trend / table
          (period pages' history ledger) are not repeated here. */}

      {/* Daily Disbursement Trend */}
      <SectionHeader icon={TrendingUp} title="Daily Disbursement Trend" />
      <ChartCard title="Daily Amount & Count" subtitle={`${(data.daily || []).length} days of data`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
            <YAxis yAxisId="left" tickFormatter={(v) => fmtCompact(v)} />
            <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => formatIndian(v)} />
            <Tooltip
              {...TOOLTIP_STYLE}
              labelFormatter={fmtDate}
              formatter={(v, name) => [name === "Amount" ? fmtCompact(v) : formatIndian(v), name]}
            />
            <Legend />
            <Area yAxisId="left" type="monotone" dataKey="total" name="Amount" stroke="#2F8EE0" fill="rgba(47,142,224,0.06)" strokeWidth={2.5} />
            <Line yAxisId="right" type="monotone" dataKey="cnt" name="Count" stroke="#EC6206" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Gross vs Net Monthly Comparison */}
      <SectionHeader icon={ArrowRightLeft} title="Gross vs Net Disbursement" />
      <ChartCard title="Monthly Comparison" subtitle="Gross and net amounts side by side">
        <ResponsiveContainer width="100%" height={380}>
          <BarChart data={data.monthly || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={(v) => fmtCompact(v)} />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} formatter={(v) => [fmtCompact(v)]} />
            <Legend />
            <Bar dataKey="gross" name="Gross Amount" fill="#00457F" radius={[4, 4, 0, 0]} />
            <Bar dataKey="net" name="Net Amount" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Live Hourly Disbursements — same visual idiom as Overview's "Today's
          Sign Ups — Hourly" so the two feel like one system. Disbursements
          typically go out in a single batch, so expect one tall bar rather
          than a 24-hour spread. */}
      <SectionHeader icon={Activity} title="Live Hourly Disbursements" />
      <ChartCard
        title="Today's Disbursements — Hourly"
        subtitle={`Live data • Today vs Yesterday • ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`}
      >
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart
            data={Array.from({ length: 24 }, (_, i) => {
              const h = hourlyDisbursements.find((r) => r.hour === i);
              return {
                hour: i,
                label: `${i.toString().padStart(2, "0")}:00`,
                today: h?.today || 0,
                yesterday: h?.yesterday || 0,
              };
            })}
          >
            <defs>
              <linearGradient id="disbHourlyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7FB8EA" />
                <stop offset="100%" stopColor="#2F8EE0" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              interval={1}
            />
            <YAxis
              tickFormatter={(v) => formatIndian(v)}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, name) => [formatNumber(v), name === "today" ? "Today" : "Yesterday"]}
              labelFormatter={(l) => `${l} IST`}
            />
            <Legend
              iconType="circle"
              wrapperStyle={{ fontSize: 12 }}
              formatter={(v) => (v === "today" ? "Today" : "Yesterday")}
            />
            <Bar dataKey="today" name="today" fill="url(#disbHourlyGrad)" radius={[4, 4, 0, 0]} />
            <Line
              dataKey="yesterday"
              name="yesterday"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="5 3"
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Status Breakdown */}
      <SectionHeader icon={PieIcon} title="Status Breakdown" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartCard title="Disbursement Status" subtitle="Distribution by status">
          <ResponsiveContainer width="100%" height={340}>
            <PieChart>
              <Pie
                data={data.status_distribution || []}
                dataKey="cnt"
                nameKey="status"
                cx="50%" cy="50%"
                innerRadius={70} outerRadius={130}
                paddingAngle={3}
                label={({ status, cnt }) => `${status}: ${formatIndian(cnt)}`}
              >
                {(data.status_distribution || []).map((entry, i) => {
                  const c = entry.status === "completed" ? "#2F8EE0" : entry.status === "pending" ? "#FFA723" : "#D32F2F";
                  return <Cell key={i} fill={c} />;
                })}
              </Pie>
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Status Cards */}
        <div className="space-y-3">
          {(data.status_distribution || []).map((s) => {
            const total = (data.status_distribution || []).reduce((sum, d) => sum + d.cnt, 0);
            const pct = total > 0 ? (s.cnt / total * 100) : 0;
            const theme = { completed: "light-blue", pending: "orange", failed: "red" }[s.status] || "blue";
            const icon = { completed: CheckCircle, pending: Hourglass, failed: XCircle }[s.status] || Banknote;
            return (
              <KPICard
                key={s.status}
                size="sm"
                theme={theme}
                icon={icon}
                label={<span className="capitalize">{s.status}</span>}
                value={formatIndian(s.cnt)}
                subtitle={`${pct.toFixed(1)}% · ${fmtCompact(s.total)}`}
                progress={pct}
              />
            );
          })}
        </div>
      </div>

    </div>
  );
}
