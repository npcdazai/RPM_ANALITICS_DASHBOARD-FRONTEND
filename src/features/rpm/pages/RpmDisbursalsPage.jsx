import { Banknote, Users, Hourglass, Scissors, TrendingUp, Landmark } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmFilters, useRpmDisbursalSummary, useRpmDisbursalTicketBands,
  useRpmDisbursalBanks, useRpmDisbursalDaily,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

export default function RpmDisbursalsPage() {
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const sum = useRpmDisbursalSummary(filter);
  const bands = useRpmDisbursalTicketBands(filter);
  const banks = useRpmDisbursalBanks(filter);
  const daily = useRpmDisbursalDaily(filter);

  if (sum.isPending) return <LoadingSpinner />;
  if (sum.isError && !sum.data) return <ErrorState error={sum.error} onRetry={sum.refetch} />;

  const s = sum.data || {};
  const bandRows = bands.data || [];
  const bankRows = banks.data || [];
  const dayRows = daily.data || [];
  const topBand = bandRows.reduce((t, b) => (t === null || b.disbursals > t.disbursals ? b : t), null);

  return (
    <div className="space-y-6">
      <h1 className="page-title">Disbursal Overview</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sum.lastUpdated} onRefresh={sum.refetch} />
        <RpmFilterBar reset={reset} range={range} setRange={setRange} lender={lender} setLender={setLender}
                      lenders={filters.data?.lenders || []} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <KPICard label="Disbursals" value={formatIndian(s.disbursals)} theme="navy" icon={Banknote}
                 subtitle={`${formatIndian(s.borrowers)} borrowers`} />
        <KPICard label="Gross" value={fmtCompact(s.gross)} theme="green" icon={Banknote}
                 subtitle="sanctioned" />
        <KPICard label="Net to Customer" value={fmtCompact(s.net)} theme="light-blue" icon={Users}
                 subtitle="after deductions" />
        <KPICard label="Deductions" value={fmtCompact(s.deductions)} theme="amber" icon={Scissors}
                 subtitle={`${s.deduction_pct ?? 0}% taken at source`} />
        <KPICard label="Avg Ticket" value={formatCurrency(s.avg_ticket)} theme="blue" icon={TrendingUp}
                 subtitle={`max ${formatCurrency(s.max_ticket)}`} />
        <KPICard label="Pending Queue" value={formatIndian(s.pending)} theme="orange" icon={Hourglass}
                 subtitle={`${fmtCompact(s.pending_amount)} · as of now`} />
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Disbursals" />
      <ChartCard title="Volume and value" subtitle={`${dayRows.length} days · gross vs net`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={dayRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE}
                     formatter={(v, n) => [n === "Disbursals" ? formatIndian(v) : fmtCompact(v), n]} />
            <Legend />
            <Bar yAxisId="r" dataKey="gross" name="Gross" fill={RPM.applications} />
            <Bar yAxisId="r" dataKey="net" name="Net to customer" fill={RPM.disbursals} />
            <Line yAxisId="l" type="monotone" dataKey="disbursals" name="Disbursals"
                  stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Landmark} title="Ticket Size & Destination" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Ticket size"
                   subtitle={topBand ? `Most common: ${topBand.band} (${topBand.pct}%)` : ""}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={bandRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="band" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE}
                       formatter={(v, n, p) => [`${formatIndian(v)} · ${fmtCompact(p.payload.amount)}`, "Disbursals"]} />
              <Bar dataKey="disbursals" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => (v ? `${v}%` : "")}
                           style={{ fontSize: 11 }} />
                {bandRows.map((b) => (
                  <Cell key={b.band}
                        fill={b.band === topBand?.band ? RPM.disbursals : RPM.applications} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Destination banks"
                   subtitle="Where the money lands — a bank that starts failing shows here first">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Bank</th>
                  <th className="py-2 pr-4 font-medium text-right">Disbursals</th>
                  <th className="py-2 pr-4 font-medium text-right">Share</th>
                  <th className="py-2 pr-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {bankRows.map((r) => (
                  <tr key={r.bank} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.bank}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.disbursals)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                    <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
                  </tr>
                ))}
                {!bankRows.length && (
                  <tr><td className="py-3 text-gray-500" colSpan={4}>No disbursals in this range.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          A disbursal counts when the disbursement row is <strong>completed</strong> and its loan
          reached a funded state. <strong>Gross</strong> is sanctioned, <strong>net</strong> is what
          reached the customer, and the gap is fees taken at source. The <strong>pending queue</strong>
          is a position as of now, not filtered by the dates above.
          <br /><br />
          <strong>Time-to-disbursal is deliberately absent.</strong> The loan&apos;s
          <code className="mx-1">application_date</code> and <code className="mx-1">created_at</code>
          are identical and written at sync time, not when the customer applied — 52% of December&apos;s
          disbursals carry a disbursal timestamp earlier than their own application date. Any turnaround
          figure built on them would be fiction.
        </p>
      </ChartCard>
    </div>
  );
}
