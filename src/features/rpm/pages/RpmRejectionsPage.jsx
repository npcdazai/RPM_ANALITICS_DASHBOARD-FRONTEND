import { Ban, XCircle, AlertTriangle, TrendingDown } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmFilters, useRpmRejectionOverview, useRpmRejectionReasons,
  useRpmRejectionByLender, useRpmRejectionTrend,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

export default function RpmRejectionsPage() {
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const ov = useRpmRejectionOverview(filter);
  const reasons = useRpmRejectionReasons(filter);
  const byLender = useRpmRejectionByLender(filter);
  const trend = useRpmRejectionTrend(filter);

  if (ov.isPending) return <LoadingSpinner />;
  if (ov.isError && !ov.data) return <ErrorState error={ov.error} onRetry={ov.refetch} />;

  const d = ov.data || {};
  const reasonRows = reasons.data || [];
  const lenderRows = (byLender.data || []).filter((r) => r.applications > 0);
  const trendRows = trend.data || [];

  return (
    <div className="space-y-6">
      <h1 className="page-title">Rejection Analysis</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={ov.lastUpdated} onRefresh={ov.refetch} />
        <RpmFilterBar reset={reset} range={range} setRange={setRange} lender={lender} setLender={setLender}
                      lenders={filters.data?.lenders || []} />
      </div>

      {/* Loan rejections and KYC refusals are different stages and are never
          added together: a lender that refuses at KYC produces no rejected
          loan row, so summing them would double-count the funnel. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Loans Rejected" value={formatIndian(d.loans_rejected)} theme="red" icon={Ban}
                 subtitle={`${d.loan_rejection_pct ?? 0}% of ${formatIndian(d.applications)} applications`} />
        <KPICard label="KYC Rejected — Internal" value={formatIndian(d.kyc_rejected_internal)}
                 theme="orange" icon={XCircle} subtitle="refused before the lender" />
        <KPICard label="KYC Rejected — By Lender" value={formatIndian(d.kyc_rejected_by_lender)}
                 theme="brown" icon={AlertTriangle} subtitle="lender declined the lead" />
        <KPICard label="KYC Rejection Rate" value={`${d.kyc_rejection_pct ?? 0}%`} theme="sunset"
                 icon={TrendingDown} subtitle={`of ${formatIndian(d.kyc_decided)} decided`} />
      </div>

      <SectionHeader icon={TrendingDown} title="Rejection Trend" />
      <ChartCard title="Applications vs rejections" subtitle={`${trendRows.length} days`}>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={trendRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" unit="%" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE}
                     formatter={(v, n) => [n === "Rejection %" ? `${v}%` : formatIndian(v), n]} />
            <Legend />
            <Bar yAxisId="l" dataKey="applications" name="Applications" fill={RPM.baseline} />
            <Bar yAxisId="l" dataKey="rejected" name="Rejected" fill={RPM.rejected} />
            <Line yAxisId="r" type="monotone" dataKey="pct" name="Rejection %" stroke={RPM.amount} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ChartCard title="Why the lender refused"
                   subtitle="From the integration's recorded sync error, grouped">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Reason</th>
                  <th className="py-2 pr-4 font-medium text-right">Count</th>
                  <th className="py-2 pr-4 font-medium text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {reasonRows.map((r) => (
                  <tr key={r.reason} className="border-b border-gray-100">
                    <td className="py-2 pr-4 font-mono text-xs">{r.reason}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.n)}</td>
                    <td className="py-2 pr-4 text-right">{r.pct ?? 0}%</td>
                  </tr>
                ))}
                {!reasonRows.length && (
                  <tr><td className="py-3 text-gray-500" colSpan={3}>No refusals in this range.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard title="By lender" subtitle="Not affected by the lender filter — this is the comparison">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Lender</th>
                  <th className="py-2 pr-4 font-medium text-right">Applications</th>
                  <th className="py-2 pr-4 font-medium text-right">Rejected</th>
                  <th className="py-2 pr-4 font-medium text-right">Rate</th>
                </tr>
              </thead>
              <tbody>
                {lenderRows.map((r) => (
                  <tr key={r.lender} className="border-b border-gray-100">
                    <td className="py-2 pr-4">{r.lender}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
                    <td className="py-2 pr-4 text-right">{formatIndian(r.loans_rejected)}</td>
                    <td className="py-2 pr-4 text-right">{r.loan_rejection_pct ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
