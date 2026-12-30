import {
  ResponsiveContainer, ComposedChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian } from "@/lib/format";
import FlowStrip, { FlowByLender } from "@/features/rpm/components/FlowStrip";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmFlowRejections, useRpmRejectionReasons } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";
import { DeclineSplitTable, RejectionCategoriesTable } from "@/features/rpm/components/InsightTables";

/** Everything here is counted on the day of the rejection, so it adds up to the Rejected card. */
export default function RpmRejectionsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const rej = useRpmFlowRejections(filter);
  const reasons = useRpmRejectionReasons(filter);

  if (rej.isPending) return <LoadingSpinner />;
  if (rej.isError && !rej.data) return <ErrorState error={rej.error} onRetry={rej.refetch} />;

  const { days = [], steps = [], ours = 0, lender = 0 } = rej.data || {};

  return (
    <div className="space-y-6">
      <h1 className="page-title">Rejection Analysis</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={rej.lastUpdated} onRefresh={rej.refetch} />
        <RpmFilterBar f={rpmF}
          endpoints={["/rpm/flow/rejections", "/rpm/flow/by-lender", "/rpm/rejections/decline-split", "/rpm/rejections/reasons", "/rpm/reports/rejection-categories"]} />
      </div>

      <FlowStrip filter={filter} extra={{ rejected: [`${formatIndian(ours)} by our rules · ${formatIndian(lender)} by the lender`] }} />

      <ClassTable title="Rejected at which step"
        subtitle="The step the customer was on when rejected, in journey order"
        columns={[
          { key: "label", label: "Step", fmt: "text" },
          { key: "ours", label: "By our rules", fmt: "int" },
          { key: "lender", label: "By the lender", fmt: "int" },
          { key: "n", label: "Rejected", fmt: "int", share: true, shareLabel: "%" },
        ]}
        rows={steps} rowKey={(r) => r.step} empty="No rejections in this range." />

      <RejectionCategoriesTable filter={filter} />

      {days.length > 1 && (
        <ChartCard title="Rejected per day" subtitle={`${days.length} days, by who rejected`}>
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={days} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="day" {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]} />
              <Legend itemSorter={null} />
              <Bar dataKey="ours" stackId="r" name="By our rules" fill={RPM.baseline} />
              <Bar dataKey="lender" stackId="r" name="By the lender" fill={RPM.rejected} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      <FlowByLender filter={filter} />
      <DeclineSplitTable filter={filter} />

      <ClassTable title="Why the lender refused"
        subtitle="From the lender's recorded error message, grouped"
        columns={[
          { key: "reason", label: "Reason", fmt: "text", render: (r) => <span className="font-mono text-xs">{r.reason}</span> },
          { key: "n", label: "Count", fmt: "int", share: true, shareLabel: "%" },
        ]}
        rows={reasons.data} rowKey={(r) => r.reason} loading={reasons.isPending} error={reasons.error}
        empty="No refusals in this range." />
    </div>
  );
}
