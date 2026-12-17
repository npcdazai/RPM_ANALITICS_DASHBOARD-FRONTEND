import { IndianRupee, Receipt, TrendingUp, Users, Building2, Repeat, CreditCard } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, Cell, LabelList,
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
  useRpmFilters, useRpmAfSummary, useRpmAfByLender,
  useRpmAfDaily, useRpmAfByPlatform, useRpmAfRepeatBands,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

export default function RpmAssessmentFeesPage() {
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const sum = useRpmAfSummary(filter);
  const byLender = useRpmAfByLender(filter);
  const daily = useRpmAfDaily(filter);
  const plat = useRpmAfByPlatform(filter);
  const repeat = useRpmAfRepeatBands(filter);

  if (sum.isPending) return <LoadingSpinner />;
  if (sum.isError && !sum.data)
    return <ErrorState error={sum.error} onRetry={sum.refetch} />;

  const s = sum.data || {};
  const lenderRows = byLender.data || [];
  const dailyRows = daily.data || [];
  const platformRows = plat.data?.platforms || [];
  const sourcingRows = plat.data?.sourcing || [];
  const repeatRows = repeat.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Assessment Fees</h1>
        <p className="text-sm text-gray-500 mt-1">
          Fees actually collected — every record in the assessment fee report is a completed payment
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sum.lastUpdated} onRefresh={sum.refetch} />
        <RpmFilterBar reset={reset}
          range={range} setRange={setRange}
          lender={lender} setLender={setLender}
          lenders={filters.data?.lenders || []}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Fee Collected"
          value={fmtCompact(s.total_amount)}
          theme="green"
          icon={IndianRupee}
          subtitle="actually collected (completed payments)"
        />
        <KPICard
          label="Payments"
          value={formatIndian(s.payments)}
          theme="blue"
          icon={Receipt}
          subtitle="completed fee transactions"
        />
        <KPICard
          label="Average Fee"
          value={formatCurrency(s.avg_fee)}
          theme="amber"
          icon={TrendingUp}
          subtitle="per completed payment"
        />
        <KPICard
          label="Distinct Customers"
          value={formatIndian(s.customers)}
          theme="purple"
          icon={Users}
          subtitle="unique customer_id"
        />
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Collections" />
      <ChartCard title="Daily fee amount and payments" subtitle={`${dailyRows.length} days · collected fees`}>
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={dailyRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" tickFormatter={(v) => fmtCompact(v)} {...AXIS} />
            <YAxis yAxisId="r" orientation="right" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, n) => [n === "Amount" ? fmtCompact(v) : formatIndian(v), n]}
            />
            <Legend />
            <Bar yAxisId="l" dataKey="amount" name="Amount" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
            <Line yAxisId="r" type="monotone" dataKey="payments" name="Payments" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Building2} title="Lender & Repeat Breakdown" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard
          title="By lender"
          subtitle="Not affected by the lender filter — comparison of collected fees"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Lender</th>
                  <th className="py-2 pr-4 font-medium text-right">Payments</th>
                  <th className="py-2 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2 pr-4 font-medium text-right">Avg fee</th>
                  <th className="py-2 pr-4 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {lenderRows.map((r) => (
                  <tr key={r.lender} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.lender}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.payments)}</td>
                    <td className="py-2 pr-4 text-right font-semibold">{fmtCompact(r.amount)}</td>
                    <td className="py-2 pr-4 text-right">{formatCurrency(r.avg_fee)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
                {!lenderRows.length && (
                  <tr>
                    <td colSpan={5} className="py-3 text-gray-500">No payments in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          title="By repeat count"
          subtitle="Raw repeat_count (0 = first-time payer, 1–4 repeats, 5+)"
        >
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={repeatRows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="band" {...AXIS} />
              <YAxis tickFormatter={(v) => formatIndian(v)} {...AXIS} />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(v, _n, p) => [`${formatIndian(v)} payments · ${fmtCompact(p.payload.amount)}`, "Payments"]}
              />
              <Bar dataKey="payments" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="pct" position="top" formatter={(v) => (v ? `${v}%` : "")} style={{ fontSize: 11 }} />
                {repeatRows.map((r, idx) => (
                  <Cell key={r.band} fill={idx === 0 ? RPM.applications : RPM.disbursals} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-1.5 pr-3 font-medium">Repeat count</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Payments</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Amount</th>
                  <th className="py-1.5 pr-3 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {repeatRows.map((r) => (
                  <tr key={r.band} className="border-b border-gray-100">
                    <td className="py-1.5 pr-3 font-medium">{r.band}</td>
                    <td className="py-1.5 pr-3 text-right">{formatIndian(r.payments)}</td>
                    <td className="py-1.5 pr-3 text-right">{fmtCompact(r.amount)}</td>
                    <td className="py-1.5 pr-3 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={CreditCard} title="Channel & Payment Method" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="By payment platform & method" subtitle="payment_platform · payment_method">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Platform</th>
                  <th className="py-2 pr-4 font-medium">Method</th>
                  <th className="py-2 pr-4 font-medium text-right">Payments</th>
                  <th className="py-2 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2 pr-4 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {platformRows.map((r) => (
                  <tr key={`${r.platform}|${r.method}`} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.platform}</td>
                    <td className="py-2 pr-4 text-gray-600">{r.method}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.payments)}</td>
                    <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
                {!platformRows.length && (
                  <tr>
                    <td colSpan={5} className="py-3 text-gray-500">No payments in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="By sourcing" subtitle="Top 25 sourcing values from the AF report">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Sourcing</th>
                  <th className="py-2 pr-4 font-medium text-right">Payments</th>
                  <th className="py-2 pr-4 font-medium text-right">Amount</th>
                  <th className="py-2 pr-4 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {sourcingRows.map((r) => (
                  <tr key={r.sourcing} className="border-b border-gray-100">
                    <td className="py-2 pr-4 max-w-[200px] truncate" title={r.sourcing}>{r.sourcing}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.payments)}</td>
                    <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
                {!sourcingRows.length && (
                  <tr>
                    <td colSpan={4} className="py-3 text-gray-500">No payments in this window.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          All numbers reflect <strong>fees actually collected</strong> from{" "}
          <code className="mx-1">rapidmoney_assessment_fee_report</code> filtered on{" "}
          <code className="mx-1">date</code>. Every row in that report has{" "}
          <code className="mx-1">transaction_status = &apos;completed&apos;</code>, so failed attempts are absent
          and no payment success rate is computed. Repeat bands use raw <code className="mx-1">repeat_count</code>{" "}
          where <code className="mx-1">0</code> indicates a customer&apos;s first-time fee payment.
        </p>
      </ChartCard>
    </div>
  );
}
