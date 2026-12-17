import { Funnel, Activity, IndianRupee, CheckCircle, Banknote, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, ComposedChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, LabelList, Cell,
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
import { useRpmFilters, useRpmJourneyConversion } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

export default function RpmConversionPage() {
  const { range, setRange, reset, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const conv = useRpmJourneyConversion(filter);

  if (conv.isPending) return <LoadingSpinner />;
  if (conv.isError && !conv.data)
    return <ErrorState error={conv.error} onRetry={conv.refetch} />;

  const d = conv.data || {};
  const stages = d.stages || [];
  const daily = d.daily || [];
  const byStage = Object.fromEntries(stages.map((s) => [s.stage, s]));

  const started = byStage["Started"] || {};
  const afCleared = byStage["AF cleared"] || {};
  const approved = byStage["Approved"] || {};
  const disbursed = byStage["Disbursed"] || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Conversion Funnel</h1>
        <p className="text-sm text-gray-500 mt-1">
          Five-stage business conversion from journey start to disbursal
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={conv.lastUpdated} onRefresh={conv.refetch} />
        <RpmFilterBar reset={reset}
          range={range} setRange={setRange}
          lender={lender} setLender={setLender}
          lenders={filters.data?.lenders || []}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Started"
          value={formatIndian(started.count)}
          theme="blue"
          icon={Activity}
          subtitle="workflows started in window"
        />
        <KPICard
          label="AF Cleared"
          value={formatIndian(afCleared.count)}
          theme="light-blue"
          icon={IndianRupee}
          subtitle={`${afCleared.pct_of_started ?? 0}% passed AF gate`}
        />
        <KPICard
          label="Approved"
          value={formatIndian(approved.count)}
          theme="amber"
          icon={CheckCircle}
          subtitle={`${approved.pct_of_started ?? 0}% of started · ${approved.pct_of_previous ?? 0}% of loan app`}
        />
        <KPICard
          label="Disbursals"
          value={formatIndian(disbursed.count)}
          theme="green"
          icon={Banknote}
          subtitle={`${disbursed.pct_of_started ?? 0}% of started · ${disbursed.pct_of_previous ?? 0}% of approved`}
        />
      </div>

      <SectionHeader icon={Funnel} title="Business-Stage Funnel" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Stage conversion" subtitle="Share of journeys started reaching each milestone">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={stages} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="stage" {...AXIS} />
              <YAxis tickFormatter={(v) => formatIndian(v)} {...AXIS} />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(v, _n, p) => [
                  `${formatIndian(v)} (${p.payload.pct_of_started ?? 0}% of started)`,
                  "Journeys",
                ]}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                <LabelList
                  dataKey="pct_of_started"
                  position="top"
                  formatter={(v) => (v != null ? `${v}%` : "")}
                  style={{ fontSize: 11 }}
                />
                {stages.map((s, idx) => (
                  <Cell
                    key={s.stage}
                    fill={idx === stages.length - 1 ? RPM.disbursals : idx === 0 ? RPM.applications : RPM.brand}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Conversion rates" subtitle="Overall share of started vs step-to-step progression">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200">
                  <th className="py-2 pr-4 font-medium">Stage</th>
                  <th className="py-2 pr-4 font-medium text-right">Journeys</th>
                  <th className="py-2 pr-4 font-medium text-right">% of Started</th>
                  <th className="py-2 pr-4 font-medium text-right">% of Previous</th>
                </tr>
              </thead>
              <tbody>
                {stages.map((s) => (
                  <tr key={s.stage} className="border-b border-gray-100">
                    <td className="py-2.5 pr-4 font-medium text-gray-800">{s.stage}</td>
                    <td className="py-2.5 pr-4 text-right font-semibold">{formatIndian(s.count)}</td>
                    <td className="py-2.5 pr-4 text-right">{s.pct_of_started ?? 0}%</td>
                    <td className="py-2.5 pr-4 text-right">{s.pct_of_previous ?? 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Cohort Trend" />
      <ChartCard
        title="Started vs Disbursed per day"
        subtitle={`${daily.length} days · grouped by workflow start date`}
      >
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={daily} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <YAxis yAxisId="r" orientation="right" unit="%" {...AXIS} />
            <Tooltip
              {...TOOLTIP_STYLE}
              formatter={(v, n) => [n === "Conversion %" ? `${v}%` : formatIndian(v), n]}
            />
            <Legend />
            <Bar yAxisId="l" dataKey="started" name="Started" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="disbursed" name="Disbursals" fill={RPM.disbursals} />
            <Line
              yAxisId="r"
              type="monotone"
              dataKey="conversion_pct"
              name="Conversion %"
              stroke={RPM.amount}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          Every stage is cumulative by <code className="mx-1">workflow_started_at</code>: <strong>AF cleared</strong>{" "}
          counts journeys that moved past the <code className="mx-1">assessment_fee_payment</code> gate to{" "}
          <code className="mx-1">pan_verification</code> or later (including repeat borrowers exempt from AF; workflows
          still at <code className="mx-1">assessment_fee_payment</code> are awaiting payment);{" "}
          <strong>Loan application</strong> reached <code className="mx-1">loan_application</code> or later;{" "}
          <strong>Approved</strong> reached <code className="mx-1">agreement_signing</code> or completed;{" "}
          <strong>Disbursed</strong> counts <code className="mx-1">overall_status = &apos;completed&apos;</code>{" "}
          (excluding workflows still pending or rejected at the disbursement step). Because the
          daily series cohorts by start date, recent days continue maturing as started journeys complete.
        </p>
      </ChartCard>
    </div>
  );
}
