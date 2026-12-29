import { Megaphone, Users, Target, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import FlowStrip, { FlowBySource } from "@/features/rpm/components/FlowStrip";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmSourceTotals, useRpmSourcePerformance,
  useRpmCampaignPerformance, useRpmMediumPerformance,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { AttributionTable } from "@/features/rpm/components/AttributionTable";

export default function RpmSourcesPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const totals = useRpmSourceTotals(filter);
  const sources = useRpmSourcePerformance(filter);
  const campaigns = useRpmCampaignPerformance(filter);
  const mediums = useRpmMediumPerformance(filter);

  if (sources.isPending) return <LoadingSpinner />;
  if (sources.isError && !sources.data)
    return <ErrorState error={sources.error} onRetry={sources.refetch} />;

  const t = totals.data || {};
  const srcRows = sources.data || [];
  /* The chart compares the sources that actually brought traffic, by how well
     they convert — the point of the page. '(none)' and 'N/A' are unattributed
     traffic, not a source, so they are kept out of the comparison. */
  const chartRows = srcRows
    .filter((r) => !["(none)", "N/A"].includes(r.source) && r.users >= 100)
    .slice(0, 10);
  const best = chartRows.reduce(
    (b, r) => (b === null || (r.user_to_disbursal_pct ?? 0) > (b.user_to_disbursal_pct ?? 0) ? r : b), null);

  return (
    <div className="space-y-6">
      <h1 className="page-title">Source &amp; Campaign</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={sources.lastUpdated} onRefresh={sources.refetch} />
      </div>

      <RpmFilterBar f={rpmF}

        endpoints={["/rpm/campaigns/performance", "/rpm/sources/medium", "/rpm/sources/performance", "/rpm/sources/totals"]} />

      <FlowStrip filter={filter} />

      <FlowBySource filter={filter} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Visitors" value={formatIndian(t.users)} theme="blue" icon={Users}
                 subtitle="arrived in this period" />
        <KPICard label="Attributed" value={`${t.attribution_pct ?? 0}%`} theme="light-blue" icon={Target}
                 subtitle={`${formatIndian(t.users_attributed)} carry a usable source`} />
        <KPICard label="Distinct Sources" value={formatIndian(t.sources)} theme="purple" icon={Megaphone}
                 subtitle="utm_source values seen" />
        <KPICard label="Best Converter" value={best ? `${best.user_to_disbursal_pct ?? 0}%` : "—"}
                 theme="green" icon={TrendingUp}
                 subtitle={best ? `${best.source} · visitor → disbursal` : "no source above 100 visitors"} />
      </div>

      <SectionHeader icon={TrendingUp} title="Source Conversion" />
      <ChartCard title="Visitor → application → disbursal"
                 subtitle="Sources with 100+ visitors. Unattributed traffic excluded — it is not a source.">
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={chartRows} margin={{ top: 10, right: 20, bottom: 50, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="source" tick={{ fontSize: 10 }} interval={0} angle={-20}
                   textAnchor="end" height={70} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" unit="%" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE}
                     formatter={(v, n) => [n.includes("%") ? `${v}%` : formatIndian(v), n]} />
            <Legend />
            <Bar yAxisId="l" dataKey="users" name="Visitors" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="disbursed" name="Disbursals" radius={[4, 4, 0, 0]}>
              {chartRows.map((r) => (
                <Cell key={r.source} fill={r.source === best?.source ? RPM.brand : RPM.disbursals} />
              ))}
            </Bar>
            <Bar yAxisId="r" dataKey="user_to_disbursal_pct" name="Visitor → disbursal %" fill={RPM.amount} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Megaphone} title="Detail" />
      <AttributionTable title="By source" subtitle={`${srcRows.length} shown, busiest first`}
          rows={srcRows} dimKey="source" dimLabel="Source"
                          empty="No attributed traffic in this range." />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <AttributionTable title="By campaign" subtitle="utm_campaign"
          rows={campaigns.data || []} dimKey="campaign" dimLabel="Campaign"
                            empty="No campaign tags in this range." />
        <AttributionTable title="By medium" subtitle="utm_medium"
          rows={mediums.data || []} dimKey="medium" dimLabel="Medium"
                            empty="No medium tags in this range." />
      </div>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          A visitor is attributed from the UTM captured on their workflow, joined through to the
          customer&apos;s loans. Only loans applied for <strong>after</strong> the visitor arrived count
          towards a source — without that, every loan the customer ever took would be credited to
          whichever source last brought them back. Dates filter on arrival, so a recent period keeps
          maturing as its visitors go on to borrow. Amounts are completed disbursals only.
        </p>
      </ChartCard>
    </div>
  );
}
