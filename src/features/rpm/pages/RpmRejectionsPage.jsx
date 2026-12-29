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
  useRpmRejectionOverview, useRpmRejectionReasons,
  useRpmRejectionByLender, useRpmRejectionTrend,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { DeclineSplitTable, RejectionCategoriesTable } from "@/features/rpm/components/InsightTables";

export default function RpmRejectionsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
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
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/rejections/by-lender", "/rpm/rejections/decline-split", "/rpm/rejections/overview", "/rpm/rejections/reasons", "/rpm/rejections/trend", "/rpm/reports/rejection-categories"]} />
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

      <RejectionCategoriesTable filter={filter} />
      <DeclineSplitTable filter={filter} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ClassTable title="Why the lender refused"
          subtitle="From the integration's recorded sync error, grouped"
          columns={[
            { key: "reason", label: "Reason", fmt: "text", render: (r) => <span className="font-mono text-xs">{r.reason}</span> },
            { key: "n", label: "Count", fmt: "int", share: true, shareLabel: "%" },
          ]}
          rows={reasonRows} rowKey={(r) => r.reason} loading={reasons.isPending} error={reasons.error}
          empty="No refusals in this range." />

        <ClassTable title="By lender" subtitle="Not affected by the lender filter — this is the comparison"
          columns={[
            { key: "lender", label: "Lender", fmt: "text" },
            { key: "applications", label: "Applications", fmt: "int" },
            { key: "loans_rejected", label: "Rejected", fmt: "int", pctOf: "applications", pctLabel: "Rate" },
          ]}
          rows={lenderRows} rowKey={(r) => r.lender} loading={byLender.isPending} error={byLender.error}
          chart={{ x: "lender", series: ["applications", "loans_rejected"] }} />
      </div>
    </div>
  );
}
