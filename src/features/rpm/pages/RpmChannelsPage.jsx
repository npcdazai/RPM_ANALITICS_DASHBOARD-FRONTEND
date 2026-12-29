import { Megaphone, Users, Target, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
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
import { AttributionTable, AttributionNote } from "@/features/rpm/components/AttributionTable";
import {
  useRpmSourceTotals, useRpmSourcePerformance, useRpmMediumPerformance,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { TagQualityTable } from "@/features/rpm/components/InsightTables";

/* Where visitors come from. Campaigns get their own page, as in QuickMoney:
   a channel is a standing route into the product, a campaign is something you
   switch on and off, and mixing them buries the second in the first. */
export default function RpmChannelsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const totals = useRpmSourceTotals(filter);
  const sources = useRpmSourcePerformance(filter);
  const mediums = useRpmMediumPerformance(filter);

  if (totals.isPending && !totals.data) return <LoadingSpinner />;
  if (totals.isError && !totals.data) return <ErrorState error={totals.error} onRetry={totals.refetch} />;

  const t = totals.data || {};
  const srcRows = sources.data || [];
  const chartRows = srcRows.slice(0, 10);
  const best = [...srcRows].sort(
    (a, b) => (b.user_to_disbursal_pct || 0) - (a.user_to_disbursal_pct || 0),
  )[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader title="Channels" subtitle="Where visitors arrive from, and how far they get" />
        <LiveBadge />
      </div>

      {/* No Channel Partner control: this page IS the channel report -- it breaks the partners down. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/sources/medium", "/rpm/sources/performance", "/rpm/sources/totals"]} />

      <FlowStrip filter={filter} />

      <FlowBySource filter={filter} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Visitors" value={formatIndian(t.users)} theme="blue" icon={Users}
                 subtitle="arrived in this period" />
        <KPICard label="Attributed" value={`${t.attribution_pct ?? 0}%`} theme="light-blue" icon={Target}
                 subtitle="carry a usable UTM" />
        <KPICard label="Distinct Sources" value={formatIndian(t.sources)} theme="purple" icon={Megaphone}
                 subtitle="utm_source values seen" />
        <KPICard label="Best Converter" value={best ? `${best.user_to_disbursal_pct ?? 0}%` : "—"}
                 theme="green" icon={TrendingUp}
                 subtitle={best ? best.source : "no attributed traffic"} />
      </div>

      <SectionHeader icon={TrendingUp} title="Source Conversion" />
      <ChartCard title="Visitor → application → disbursal" subtitle="top 10 sources by volume">
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={chartRows}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
            <XAxis dataKey="source" {...AXIS} interval={0} angle={-20} textAnchor="end" height={70} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} unit="%" />
            <Tooltip {...TOOLTIP_STYLE} />
            <Legend />
            <Bar yAxisId="l" dataKey="users" name="Visitors" fill={RPM.applications} />
            <Bar yAxisId="l" dataKey="disbursed" name="Disbursals" fill={RPM.disbursals} />
            <Bar yAxisId="r" dataKey="user_to_disbursal_pct" name="Visitor → disbursal %" fill={RPM.amount} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Megaphone} title="Detail" />
      <AttributionTable title="By source" subtitle={`${srcRows.length} shown, busiest first`}
          rows={srcRows} dimKey="source" dimLabel="Source"
                          empty="No attributed traffic in this range." />

      <AttributionTable title="By medium" subtitle="utm_medium, with spellings of the same medium joined"
          rows={mediums.data || []} dimKey="medium" dimLabel="Medium"
                          empty="No medium tags in this range." />

      <TagQualityTable filter={filter} />

      <ChartCard title="How this is counted" subtitle="">
        <AttributionNote />
      </ChartCard>
    </div>
  );
}
