import { useState } from "react";
import {
  Banknote, CheckCircle, TrendingUp, PieChart as PieIcon,
  ArrowRightLeft, Activity, FileCheck, Hourglass, XCircle, UserPlus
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
import { useDisbursementsSummary, useHourlyDisbursements, useDisbursementStatusRange } from "@/features/metrics/api";
import { useStickyDateRange } from "@/hooks/useStickyFilters";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const last30DaysStr = toDateStr(new Date(Date.now() - 29 * 864e5));
const mtdStartStr = `${todayStr.slice(0, 7)}-01`;


export default function DisbursementsPage() {
  /* 15-Dec-2026: one page-level lender drives every query on the page.
   * "" = All Partners, which reproduces the original all-lender numbers. */
  const [lender, setLender] = useState("");
  const summary = useDisbursementsSummary(undefined, undefined, lender);
  /* The date range still scopes the Status Breakdown only: the cards and
   * trends above it have always shown all history. */
  const { dateFrom, dateTo, setDateFrom, setDateTo } =
    useStickyDateRange(last30DaysStr, todayStr, {
      accept: ["today", "yesterday", "last7", "last30", "mtd"],
    });
  const statusQuery = useDisbursementStatusRange(dateFrom, dateTo, lender);
  const st = statusQuery.data;
  const hourlyQuery = useHourlyDisbursements(lender);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />
        {/* Page-level: every card, chart and table below respects it. */}
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">Lender</span>
          <select
            value={lender}
            onChange={(e) => setLender(e.target.value)}
            className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
          >
            <option value="">All Partners</option>
            {(data.lenders || []).map((l) => (
              <option key={l.lender_name} value={l.lender_name}>{l.label || l.lender_name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards - 6 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        {/* Sign-ups is platform-wide: a sign-up carries no lender, so this
            card and the conversion do not narrow with the lender filter. */}
        <KPICard
          label="Sign-ups"
          value={data.signups == null ? "—" : formatIndian(data.signups)}
          subtitle={data.signup_to_disbursed_pct == null
            ? "all sign-ups"
            : `${data.signup_to_disbursed_pct}% reached disbursal${lender ? " · all partners" : ""}`}
          theme="purple"
          icon={UserPlus}
        />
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

      {/* Status Breakdown (15-Dec-2026): date-scoped, with distinct
          customer counts. Backs onto /disbursements/status-range. */}
      <SectionHeader icon={PieIcon} title="Status Breakdown" />

      <div className="flex flex-wrap items-center gap-3 justify-between mb-3">
        <div className="text-sm text-gray-500">
          Disbursed between <span className="font-semibold text-gray-700">{dateFrom}</span>
          {" and "}<span className="font-semibold text-gray-700">{dateTo}</span>
          {lender ? <span className="ml-2 text-gray-400">· {lender}</span> : null}
        </div>
        <div className="flex gap-x-2 flex-wrap">
          <button
            onClick={() => { setDateFrom(todayStr); setDateTo(todayStr); }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              dateFrom === todayStr && dateTo === todayStr
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Today
          </button>
          <button
            onClick={() => { setDateFrom(toDateStr(new Date(Date.now() - 6 * 864e5))); setDateTo(todayStr); }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              dateFrom === toDateStr(new Date(Date.now() - 6 * 864e5)) && dateTo === todayStr
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Last 7 days
          </button>
          <button
            onClick={() => { setDateFrom(last30DaysStr); setDateTo(todayStr); }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              dateFrom === last30DaysStr && dateTo === todayStr
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Last 30 days
          </button>
          <button
            onClick={() => { setDateFrom(mtdStartStr); setDateTo(todayStr); }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              dateFrom === mtdStartStr && dateTo === todayStr
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            MTD
          </button>
        </div>
      </div>

      {statusQuery.isError ? (
        <ErrorState error={statusQuery.error} onRetry={statusQuery.refetch} />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartCard title="Disbursement Status" subtitle={`In range · ${formatIndian(st?.total?.applications ?? 0)} applications`}>
          <ResponsiveContainer width="100%" height={340}>
            <PieChart>
              <Pie
                data={st?.rows || []}
                dataKey="applications"
                nameKey="status"
                cx="50%" cy="50%"
                innerRadius={70} outerRadius={130}
                paddingAngle={3}
                label={({ status, applications }) => `${status}: ${formatIndian(applications)}`}
              >
                {(st?.rows || []).map((entry, i) => {
                  const c = entry.status === "completed" ? "#2F8EE0" : entry.status === "pending" ? "#FFA723" : "#D32F2F";
                  return <Cell key={i} fill={c} />;
                })}
              </Pie>
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Applications"]} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="space-y-3">
          {(st?.rows || []).map((sRow) => {
            const theme = { completed: "light-blue", pending: "orange", failed: "red" }[sRow.status] || "blue";
            const icon = { completed: CheckCircle, pending: Hourglass, failed: XCircle }[sRow.status] || Banknote;
            return (
              <KPICard
                key={sRow.status}
                size="sm"
                theme={theme}
                icon={icon}
                label={<span className="capitalize">{sRow.status}</span>}
                value={formatIndian(sRow.applications)}
                subtitle={`${formatIndian(sRow.customers)} customers · ${sRow.pct_applications ?? 0}% · ${fmtCompact(sRow.amount)}`}
                progress={sRow.pct_applications ?? 0}
              />
            );
          })}
          {!(st?.rows || []).length && (
            <div className="text-sm text-gray-500 px-1">No disbursals in this range.</div>
          )}
        </div>
      </div>
      )}

      {/* Applications vs distinct customers, and the undated backlog.
          Pending rows carry no disbursed_at, so they cannot sit on a day:
          they are point-in-time and NOT filtered by the range above. */}
      <ChartCard title="Status detail" subtitle="Applications vs distinct customers">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 pr-4 font-medium text-right">Applications</th>
                <th className="py-2 pr-4 font-medium text-right">Customers</th>
                <th className="py-2 pr-4 font-medium text-right">% of applications</th>
                <th className="py-2 pr-4 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(st?.rows || []).map((r) => (
                <tr key={r.status} className="border-b border-gray-100">
                  <td className="py-2 pr-4 capitalize">{r.status}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.customers)}</td>
                  <td className="py-2 pr-4 text-right">{r.pct_applications ?? 0}%</td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
                </tr>
              ))}
              {st?.total && (
                <tr className="font-semibold bg-gray-50">
                  <td className="py-2 pr-4">Total (in range)</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(st.total.applications)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(st.total.customers)}</td>
                  <td className="py-2 pr-4 text-right">100%</td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(st.total.amount)}</td>
                </tr>
              )}
              {(st?.backlog?.rows || []).map((r) => (
                <tr key={`bk-${r.status}`} className="border-b border-gray-100 text-gray-500">
                  <td className="py-2 pr-4"><span className="capitalize">{r.status}</span> <span className="text-xs text-gray-400">(backlog, as of now)</span></td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.customers)}</td>
                  <td className="py-2 pr-4 text-right">—</td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-3">
          Customers are distinct per status and are not added across rows — one person can hold both a
          completed and a pending loan. Backlog rows have no disbursal date, so they are counted as of now
          rather than inside the selected range.
          {st?.reconciliation ? ` Counted disbursals in range: ${formatIndian(st.reconciliation.counted)}.` : ""}
        </p>
      </ChartCard>

    </div>
  );
}
