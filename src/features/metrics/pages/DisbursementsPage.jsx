import { useState } from "react";
import {
  Banknote, CheckCircle, TrendingUp, BarChart3, PieChart as PieIcon,
  TableProperties, ArrowRightLeft,Activity, RotateCcw, FileCheck, Hourglass
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, AreaChart, Area,
} from "recharts";
import { formatIndian, formatCurrency, fmtCompact, fmtDate, fmtMonth, fmtPct, formatNumber } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useDisbursementsSummary, useHourlyDisbursements } from "@/features/metrics/api";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));
const last7DaysStr = toDateStr(new Date(Date.now() - 6 * 864e5));
const last30DaysStr = toDateStr(new Date(Date.now() - 29 * 864e5));
const mtdStartStr = `${todayStr.slice(0, 7)}-01`;

const COLORS = CHART_COLORS;

export default function DisbursementsPage() {
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);
  const [selPartner, setSelPartner] = useState("ALL");
  const [loading] = useState(false);

  const summary = useDisbursementsSummary();
  const hourlyQuery = useHourlyDisbursements();
  const data = summary.data;
  const partners = data?.lenders || [];
  const hourlyDisbursements = hourlyQuery.data || [];

  const isToday = dateFrom === todayStr && dateTo === todayStr;
  const isYesterday = dateFrom === yesterdayStr && dateTo === yesterdayStr;
  const isLast7Days = dateFrom === last7DaysStr && dateTo === todayStr;
const isLast30Days = dateFrom === last30DaysStr && dateTo === todayStr;
const isMTD = dateFrom === mtdStartStr && dateTo === todayStr;
  const periodLabel =
  isToday
    ? "Today's"
    : isYesterday
      ? "Yesterday's"
      : isLast7Days
        ? "Last 7 day's"
        : isLast30Days
          ? "Last 30 day's"
          : isMTD
            ? "MTD's"
            : `${dateFrom} to ${dateTo}`;
  const rangeLabel =
    dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;

    const activePreset = isToday
  ? "today"
  : isYesterday
  ? "yesterday"
  : isLast7Days
  ? "last_7"
  : isLast30Days
  ? "last_30"
  : "mtd";

  const cntKey = `${activePreset}_cnt`;
const amtKey = `${activePreset}_amt`;

const activeLenders = data?.lenders || [];

// 2. Find selected partner object
const selectedLenderData = Array.isArray(activeLenders)
  ? activeLenders.find((p) => p.lender_name === selPartner)
  : null;

// 3. Current Period Count & Amount (calculates SUM across all partners when "ALL" is selected)
const currentTxnCount = selPartner === "ALL"
  ? activeLenders.reduce((sum, p) => sum + (p[cntKey] || 0), 0)
  : (selectedLenderData?.[cntKey] ?? 0);

const currentTxnAmt = selPartner === "ALL"
  ? activeLenders.reduce((sum, p) => sum + (p[amtKey] || 0), 0)
  : (selectedLenderData?.[amtKey] ?? 0);

// 4. Yesterday Comparison Count & Amount
const yesterdayTxnCount = selPartner === "ALL"
  ? activeLenders.reduce((sum, p) => sum + (p.yesterday_cnt || 0), 0)
  : (selectedLenderData?.yesterday_cnt ?? 0);

const yesterdayTxnAmt = selPartner === "ALL"
  ? activeLenders.reduce((sum, p) => sum + (p.yesterday_amt || 0), 0)
  : (selectedLenderData?.yesterday_amt ?? 0);

// 5. Average Calculation
const rawAvgAmount = currentTxnCount > 0 ? currentTxnAmt / currentTxnCount : 0;
const averageAmountDisplay = formatCurrency(rawAvgAmount);

// Ready for Disbursement, respecting the Lender Wise Disbursement filter.
// ALL  -> total queue; a specific partner -> only its queued payouts (or 0 if
// that partner has nothing waiting). The dropdown already governs the lender
// grid below, so the top card reads the same partner.
const rfdByLender = data?.ready_by_lender || [];
const rfdForPartner = selPartner === "ALL"
  ? null
  : rfdByLender.find((r) => r.lender_name === selPartner);
const rfdCnt = selPartner === "ALL" ? (data?.ready_cnt ?? 0) : (rfdForPartner?.cnt ?? 0);
const rfdAmt = selPartner === "ALL" ? (data?.ready_amount ?? 0) : (rfdForPartner?.amt ?? 0);
const rfdSubtitle = selPartner === "ALL"
  ? `${fmtCompact(rfdAmt)} queued to disburse`
  : `${fmtCompact(rfdAmt)} queued · ${selPartner}`;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Disbursement Analytics</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards - 5 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <ProductCard title="Total Disbursed" value={formatIndian(data.total_disbursed)} subtitle="Completed loans" bgColor="#EDF5FA" iconColor="#00457F" icon={CheckCircle} />
        <ProductCard title="Gross Amount" value={fmtCompact(data.total_gross)} subtitle={`${formatIndian(data.total_disbursed)} transactions`} bgColor="#DCEBF8" iconColor="#1A70BE" icon={Banknote} />
        <ProductCard title="Pending Approval" value={formatIndian(data.pending_approval_cnt)} subtitle={`${fmtCompact(data.pending_approval_amount)} · approved, pre-disbursement`} bgColor="#FEF3C7" iconColor="#B45309" icon={Hourglass} />
        <ProductCard title="Avg Ticket Size" value={formatCurrency(data.avg_ticket)} subtitle="Per disbursed loan" bgColor="#FFF3DE" iconColor="#C24D05" icon={TrendingUp} />
        <ProductCard title="Ready for Disbursement" value={formatIndian(rfdCnt)} subtitle={rfdSubtitle} bgColor="#FDE8D7" iconColor="#EC6206" icon={FileCheck} />
      </div>

      {/* Disbursement Per Lender */}
<SectionHeader title={"Lender Wise Disbursement"} icon={Activity} />

<div className="flex flex-wrap items-center gap-3 justify-between">
  <div>
    <select
      value={selPartner}
      onChange={(e) => setSelPartner(e.target.value)}
      className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
    >
      <option value="ALL">All Partners</option>
      {partners.map((p) => (
        <option key={p.lender_name} value={p.lender_name}>
          {p.lender_name}
        </option>
      ))}
    </select>
  </div>

  <div className="flex gap-x-2 flex-wrap ">
    <button
      onClick={() => {
        setDateFrom(todayStr);
        setDateTo(todayStr);
      }}
      className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
        isToday
          ? "bg-primary-600 text-white"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      Today
    </button>

    <button
      onClick={() => {
        setDateFrom(yesterdayStr);
        setDateTo(yesterdayStr);
      }}
      className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
        isYesterday
          ? "bg-primary-600 text-white"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      Yesterday
    </button>

    <button
      onClick={() => {
        const d = new Date();
        d.setDate(d.getDate() - 6);
        setDateFrom(toDateStr(d));
        setDateTo(todayStr);
      }}
      className={`px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600  transition-colors ${isLast7Days
          ? "bg-primary-600 text-white"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      Last 7 Days
    </button>

    <button
      onClick={() => {
        const d = new Date();
        d.setDate(d.getDate() - 29);
        setDateFrom(toDateStr(d));
        setDateTo(todayStr);
      }}
      className={`px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 transition-colors ${isLast30Days
          ? "bg-primary-600 text-white"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      Last 30 Days
    </button>

    <button
      onClick={() => {
        setDateFrom(new Date().toISOString().slice(0, 7) + "-01");
        setDateTo(todayStr);
      }}
      className={`px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 transition-colors ${isMTD
          ? "bg-primary-600 text-white"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      MTD
    </button>

    <button
      onClick={() => {
        setDateFrom(todayStr);
        setDateTo(todayStr);
        setSelPartner("ALL");
      }}
      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200"
    >
      <RotateCcw className="w-3.5 h-3.5" /> Reset
    </button>

  </div>
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
  {/* Card 1: Disbursement Count */}
  <div className="card p-4">
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      {isToday ? "Today's Disbursements" : `${periodLabel} Disbursements`}
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-2xl font-extrabold text-accent-700 mt-1">
      {formatNumber(currentTxnCount)}
    </p> )}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-xs text-gray-400 mt-1">
      {isToday
        ? `Yesterday: ${formatNumber(yesterdayTxnCount)}`
        : rangeLabel}
    </p> )}
  </div>

  {/* Card 2: Total Amount Collected */}
  <div className="card p-4">
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      {isToday ? "Today's Amount Disbursed" : `${periodLabel} Amount Disbursed`}
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
      <p className="text-2xl font-extrabold text-accent-700 mt-1">
        {formatCurrency(currentTxnAmt)}
      </p>
    )}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
      <p className="text-xs text-gray-400 mt-1">
        {isToday
          ? `Yesterday: ${formatCurrency(yesterdayTxnAmt)}`
          : rangeLabel}
      </p>
    )}
  </div>

  {/* Average disbursement amount card */}
  <div className="card p-4">
    
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      ATS
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-2xl font-extrabold text-accent-700 mt-1">
      {averageAmountDisplay}
    </p> )}
  </div>
</div>

      {/* Monthly Disbursement Trend (Dual Axis) */}
      <SectionHeader icon={BarChart3} title="Monthly Disbursement Trend" />
      <ChartCard title="Amount (bars) vs Count (line)" subtitle="Monthly completed disbursements">
        <ResponsiveContainer width="100%" height={380}>
          <ComposedChart data={data.monthly || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
            <YAxis yAxisId="left" tickFormatter={(v) => fmtCompact(v)} />
            <YAxis yAxisId="right" orientation="right" />
            <Tooltip
              {...TOOLTIP_STYLE}
              labelFormatter={fmtMonth}
              formatter={(v, name) => [name.includes("Amount") ? fmtCompact(v) : formatIndian(v), name]}
            />
            <Legend />
            <Bar yAxisId="left" dataKey="gross" name="Gross Amount" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
            <Line yAxisId="right" type="monotone" dataKey="cnt" name="Count" stroke="#EC6206" strokeWidth={2.5} dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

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
            const colorMap = { completed: { bg: "#EDF5FA", fg: "#1A70BE" }, pending: { bg: "#FFF3DE", fg: "#C24D05" }, failed: { bg: "#fef2f2", fg: "#D32F2F" } };
            const colors = colorMap[s.status] || { bg: "#DCEBF8", fg: "#00457F" };
            return (
              <div key={s.status} className="rounded-2xl p-5 transition-all hover:-translate-y-0.5 hover:shadow-md" style={{ background: colors.bg }}>
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: colors.fg }} />
                  <div className="text-sm font-semibold capitalize" style={{ color: colors.fg }}>{s.status}</div>
                </div>
                <div className="text-2xl font-bold text-gray-900">{formatIndian(s.cnt)}</div>
                <div className="text-xs text-gray-500 mt-1">{pct.toFixed(1)}% &middot; {fmtCompact(s.total)}</div>
                <div className="mt-3 h-1 bg-black/5 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: colors.fg }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Data Table */}
      <SectionHeader icon={TableProperties} title="Monthly Data Table" />
      <DataTable
        columns={[
          { key: "month", label: "Month", render: (v) => fmtMonth(v) },
          { key: "cnt", label: "Count", render: (v) => formatIndian(v) },
          { key: "gross", label: "Gross Amount", render: (v) => fmtCompact(v) },
          { key: "net", label: "Net Amount", render: (v) => fmtCompact(v) },
          { key: "avg_ticket", label: "Avg Ticket", render: (v) => formatCurrency(v) },
          { key: "deductions", label: "Deductions", render: (v) => fmtCompact(v) },
        ]}
        data={[...(data.monthly || [])].reverse()}
        maxHeight={420}
      />
    </div>
  );
}
