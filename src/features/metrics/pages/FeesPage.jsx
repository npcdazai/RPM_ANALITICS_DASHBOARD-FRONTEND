import { useState } from "react";
import {
  IndianRupee, CheckCircle, TrendingUp, Percent, Calendar, BarChart3, TableProperties,
  Activity,RotateCcw
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, Area,
} from "recharts";
import { formatNumber, formatIndian, formatCurrency, fmtCompact, fmtDate, fmtMonth, fmtPct } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useFeesSummary } from "@/features/metrics/api";
import { useHourlyFees } from "@/features/overview/api";

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));
const last7DaysStr = toDateStr(new Date(Date.now() - 6 * 864e5));
const last30DaysStr = toDateStr(new Date(Date.now() - 29 * 864e5));
const mtdStartStr = `${todayStr.slice(0, 7)}-01`;

export default function FeesPage() {
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);
  const [selPartner, setSelPartner] = useState("ALL");
  const [loading] = useState(false);

  const summary = useFeesSummary();
  // Shared with the Overview page's hourly chart — same query key, one request.
  const hourly = useHourlyFees();
  const data = summary.data;
  const hourlyFees = hourly.data || [];
  const partners = data?.lenders || [];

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

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Fee Collection Analytics</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Fees Paid" value={formatIndian(data.total_fees_count)} subtitle="Users who paid assessment fee" bgColor="#DCEBF8" iconColor="#1A70BE" icon={CheckCircle} />
        <ProductCard title="Total Amount Collected" value={fmtCompact(data.total_fees_amount)} subtitle={`${formatIndian(data.total_fees_count)} transactions`} bgColor="#FFF3DE" iconColor="#C24D05" icon={IndianRupee} />
        <ProductCard title="Average Fee" value={formatCurrency(data.avg_fee)} subtitle="Per paying user" bgColor="#EDF5FA" iconColor="#00457F" icon={TrendingUp} />
        <ProductCard title="Fee Rate" value={fmtPct(data.fee_rate)} subtitle={`vs ${formatIndian(data.total_signups)} sign ups`} bgColor="#FDE8D7" iconColor="#9A3D08" icon={Percent} />
      </div>

      {/* Live Hourly Fee Collection */}
      <SectionHeader icon={IndianRupee} title="Live Hourly Fee Collection" />
      {hourly.isError && !hourly.data ? (
        <ErrorState compact error={hourly.error} onRetry={hourly.refetch} />
      ) : (
      <ChartCard
        title="Today's Fee Payments — Hourly"
        subtitle={`Live data • Today vs Yesterday • ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`}
      >
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={
            Array.from({ length: 24 }, (_, i) => {
              const h = hourlyFees.find((r) => r.hour === i);
              return { hour: i, label: `${i.toString().padStart(2, "0")}:00`, today: h?.today || 0, yesterday: h?.yesterday || 0 };
            })
          }>
            <defs>
              <linearGradient id="barGradFeesHourly" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFA723" />
                <stop offset="100%" stopColor="#EC6206" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} interval={1} />
            <YAxis tickFormatter={(v) => formatIndian(v)} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, name) => [formatNumber(v), name === "today" ? "Today" : "Yesterday"]}
              labelFormatter={(l) => `${l} IST`}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} formatter={(v) => v === "today" ? "Today" : "Yesterday"} />
            <Bar dataKey="today" name="today" fill="url(#barGradFeesHourly)" radius={[4, 4, 0, 0]} />
            <Line dataKey="yesterday" name="yesterday" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 3" dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
      )}

      {/* Monthly Fee Collection — Dual Axis */}
      <SectionHeader icon={BarChart3} title="Monthly Fee Collection" />
      <ChartCard title="Amount and Count by Month" subtitle={`${fmtCompact(data.total_fees_amount)} collected across ${(data.monthly || []).length} months`}>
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
            <Bar yAxisId="left" dataKey="total" name="Amount" fill="#FFA723" radius={[4, 4, 0, 0]} />
            <Line yAxisId="right" type="monotone" dataKey="cnt" name="Count" stroke="#00457F" strokeWidth={2.5} dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Daily Fee Collection Trend */}
      <SectionHeader icon={Calendar} title="Daily Fee Collection Trend" />
      <ChartCard title="Daily Amount" subtitle={`${(data.daily || []).length} days of data`}>
        <ResponsiveContainer width="100%" height={340}>
          <AreaChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
            <YAxis tickFormatter={(v) => fmtCompact(v)} />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate} formatter={(v) => [fmtCompact(v), "Amount"]} />
            <Area type="monotone" dataKey="total" stroke="#2F8EE0" fill="rgba(47,142,224,0.06)" strokeWidth={2.5} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Today's lender fee collection  */}
      <SectionHeader title={"Lender Wise Fee collection"} icon={Activity} />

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
  {/* Card 1: Fees Count */}
  <div className="card p-4">
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      {isToday ? "Today's Fees Paid" : `${periodLabel} Fees Paid`}
    </p>
    {/* <p className="text-2xl font-extrabold text-accent-700 mt-1">
      {formatNumber(currentTxnCount)}
    </p> */}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
      <p className="text-2xl font-extrabold text-accent-700 mt-1">
        {formatNumber(currentTxnCount)}
      </p>
    )}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
      <p className="text-xs text-gray-400 mt-1">
        {isToday
          ? `Yesterday: ${formatNumber(yesterdayTxnCount)}`
          : rangeLabel}
      </p>
    )}
  </div>

  {/* Card 2: Total Amount Collected */}
  <div className="card p-4">
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      {isToday ? "Today's Amount Collected" : `${periodLabel} Amount Collected`}
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-2xl font-extrabold text-accent-700 mt-1">
      {formatCurrency(currentTxnAmt)}
    </p>)}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-xs text-gray-400 mt-1">
      {isToday
        ? `Yesterday: ${formatCurrency(yesterdayTxnAmt)}`
        : rangeLabel}
    </p> )}
  </div>

  {/* Average fees card */}
  <div className="card p-4">
    <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
      {/* {isToday ? "Today Amount Collected" : `${periodLabel} Amount Collected`} */}
      Average Fee Collected
    </p>
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-2xl font-extrabold text-accent-700 mt-1">
      {averageAmountDisplay}
    </p>)}
    {loading ? (
      <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
    ) : (
    <p className="text-xs text-gray-400 mt-1">
      {isToday
        ? `Yesterday: ${formatCurrency(yesterdayTxnAmt)}`
        : rangeLabel}
    </p>)}
    {/* <p className="text-xs text-gray-400 mt-1">
      {isToday
        ? `Yesterday: ${formatCurrency(yesterdayTxnAmt)}`
        : rangeLabel}
    </p> */}
  </div>
</div>

      {/* Daily Fee Count */}
      <ChartCard title="Daily Fee Payments" subtitle="Number of fee payments per day">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
            <YAxis />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate} formatter={(v) => [formatIndian(v), "Count"]} />
            <Bar dataKey="cnt" fill="#00457F" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Fee Collection Data Table */}
      <SectionHeader icon={TableProperties} title="Fee Collection Data" />
      <DataTable
        columns={[
          { key: "day", label: "Date", render: (v) => fmtDate(v) },
          { key: "cnt", label: "Fee Count", render: (v) => formatIndian(v) },
          { key: "total", label: "Fee Amount", render: (v) => fmtCompact(v) },
          { key: "avg_amount", label: "Avg Amount", render: (v) => formatCurrency(v) },
        ]}
        data={[...(data.daily || [])].reverse()}
        maxHeight={450}
      />

      {/* Monthly Table */}
      <SectionHeader icon={BarChart3} title="Monthly Summary" />
      <DataTable
        columns={[
          { key: "month", label: "Month", render: (v) => fmtMonth(v) },
          { key: "cnt", label: "Fee Count", render: (v) => formatIndian(v) },
          { key: "total", label: "Total Amount", render: (v) => fmtCompact(v) },
        ]}
        data={[...(data.monthly || [])].reverse()}
        maxHeight={400}
      />
    </div>
  );
}
