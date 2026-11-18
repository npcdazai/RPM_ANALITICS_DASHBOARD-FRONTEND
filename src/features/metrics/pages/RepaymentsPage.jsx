import { useState } from "react";
import {
  RefreshCcw, IndianRupee, Clock, TrendingUp, CreditCard, BarChart3,
  TableProperties, Calendar, Building2, Activity, RotateCcw
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, Area, PieChart, Pie, Cell,
} from "recharts";
import { formatNumber, formatIndian, formatCurrency, fmtCompact, fmtDate, fmtMonth } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { useRepaymentsSummary } from "@/features/metrics/api";

const METHOD_COLORS = { upi: "#00457F", debit_card: "#EC6206", net_banking: "#2F8EE0", other: "#94a3b8" };
const METHOD_LABELS = { upi: "UPI", debit_card: "Debit Card", net_banking: "Net Banking", other: "Other" };

const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));
const last7DaysStr = toDateStr(new Date(Date.now() - 6 * 864e5));
const last30DaysStr = toDateStr(new Date(Date.now() - 29 * 864e5));
const mtdStartStr = `${todayStr.slice(0, 7)}-01`;

export default function RepaymentsPage() {
  const [selPartner, setSelPartner] = useState("ALL");
  const [loading] = useState(false);
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);

  // Gateway collections only. The Lender Reports tab was removed along with the
  // file-upload feature that populated it.
  const gateway = useRepaymentsSummary();

  const data = gateway.data;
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

  
  if (gateway.isPending) return <LoadingSpinner />;
  if (gateway.isError && !data) return <ErrorState error={gateway.error} onRetry={gateway.refetch} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Repayments</h1>
        <LiveBadge lastUpdated={gateway.lastUpdated} onRefresh={gateway.refetch} />
      </div>

      {/* Gateway collections — the only view now that lender reports are gone,
          so the tab bar went with them. */}
      {(
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <ProductCard title="Today's Collections" value={formatNumber(data.today_cnt)}
              subtitle={`Yesterday: ${formatNumber(data.yesterday_cnt)}`}
              bgColor="#E3EAF2" iconColor="#003663" icon={RefreshCcw} />
            <ProductCard title="Today's Amount" value={fmtCompact(data.today_amt)}
              subtitle={`Yesterday: ${fmtCompact(data.yesterday_amt)}`}
              bgColor="#FFF3DE" iconColor="#C24D05" icon={IndianRupee} />
            <ProductCard title="Total Collected" value={fmtCompact(data.total_amt)}
              subtitle={`${formatNumber(data.total_cnt)} repayments`}
              bgColor="#EDF5FA" iconColor="#00457F" icon={TrendingUp} />
            <ProductCard title="Pending" value={fmtCompact(data.pending_amt)}
              subtitle={`${formatNumber(data.pending_cnt)} transactions`}
              bgColor="#FDE8D7" iconColor="#9A3D08" icon={Clock} />
            <ProductCard title="Avg Ticket" value={formatCurrency(data.avg_ticket)}
              subtitle="Per completed repayment"
              bgColor="#DCEBF8" iconColor="#1A70BE" icon={CreditCard} />
          </div>

      <SectionHeader title={"Lender Wise Collections"} icon={Activity} />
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
        {/* Card 1: Repayment Count */}
        <div className="card p-4">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
            {isToday ? "Today's Collection Count" : `${periodLabel} Collection Count`}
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
              ? `Yesterday: ${formatNumber(yesterdayTxnCount || 0)}`
              : rangeLabel}
          </p> )}
        </div>

        {/* Card 2: Total Amount Collected */}
        <div className="card p-4">
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
            {isToday ? "Today's Amount Repaid" : `${periodLabel} Amount Repaid`}
          </p>
          {loading ? (
            <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
          ) : (
            <p className="text-2xl font-extrabold text-accent-700 mt-1">
              {formatCurrency(currentTxnAmt || 0)}
            </p>
          )}
          {loading ? (
            <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
          ) : (
            <p className="text-xs text-gray-400 mt-1">
              {isToday
                ? `Yesterday: ${formatCurrency(yesterdayTxnAmt || 0)}`
                : rangeLabel}
            </p>
          )}
        </div>

        {/* Average disbursement amount card */}
        <div className="card p-4">
          
          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
            Average 
          </p>
          {loading ? (
            <div className="h-8 w-24 bg-gray-200 animate-pulse rounded mt-1" />
          ) : (
          <p className="text-2xl font-extrabold text-accent-700 mt-1">
            {averageAmountDisplay || 0}
          </p> )}
        </div>
      </div>

          <SectionHeader icon={Calendar} title="Daily Collections — Last 90 Days" />
          <ChartCard title="Daily Repayment Amount" subtitle={`${(data.daily || []).length} days of data`}>
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="repayGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00457F" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#00457F" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={(v) => fmtCompact(v)} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate} formatter={(v) => [fmtCompact(v), "Amount"]} />
                <Area type="monotone" dataKey="total" stroke="#00457F" fill="url(#repayGrad)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Daily Repayment Count" subtitle="Number of repayments per day">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate} formatter={(v) => [formatIndian(v), "Count"]} />
                <Bar dataKey="cnt" fill="#00457F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <SectionHeader icon={BarChart3} title="Monthly Collections" />
          <ChartCard title="Amount and Count by Month"
            subtitle={`${fmtCompact(data.total_amt)} collected across ${(data.monthly || []).length} months`}>
            <ResponsiveContainer width="100%" height={360}>
              <ComposedChart data={data.monthly || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left"  tickFormatter={(v) => fmtCompact(v)} />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth}
                  formatter={(v, name) => [name === "Amount" ? fmtCompact(v) : formatIndian(v), name]} />
                <Legend />
                <Bar  yAxisId="left"  dataKey="total" name="Amount" fill="#00457F" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cnt" name="Count" stroke="#EC6206" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ChartCard title="Payment Method Split" subtitle="Completed repayments by payment mode">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={(data.payment_methods || []).map((m) => ({
                    name: METHOD_LABELS[m.method] || m.method, value: m.cnt,
                  }))} cx="50%" cy="50%" outerRadius={100} innerRadius={55} dataKey="value">
                    {(data.payment_methods || []).map((m, i) => (
                      <Cell key={i} fill={METHOD_COLORS[m.method] || "#94a3b8"} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Ticket Size Distribution" subtitle="Completed repayments by amount range">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={data.ticket_buckets || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="cnt" name="Count" radius={[4, 4, 0, 0]}>
                    {(data.ticket_buckets || []).map((_, i) => (
                      <Cell key={i} fill={["#AFD3F1","#7FB8EA","#54A2E5","#2F8EE0","#1A70BE","#00457F"][i]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <SectionHeader icon={TableProperties} title="Daily Repayment Data" />
          <DataTable
            columns={[
              { key: "day",   label: "Date",   render: (v) => fmtDate(v) },
              { key: "cnt",   label: "Count",  render: (v) => formatIndian(v) },
              { key: "total", label: "Amount", render: (v) => fmtCompact(v) },
            ]}
            data={[...(data.daily || [])].reverse()} maxHeight={450}
          />
        </div>
      )}

    </div>
  );
}
