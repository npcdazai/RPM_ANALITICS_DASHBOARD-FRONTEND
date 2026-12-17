import { Megaphone, TrendingUp, IndianRupee, Target } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { AttributionTable, AttributionNote } from "@/features/rpm/components/AttributionTable";
import { useRpmFilters, useRpmCampaignPerformance } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

/* Campaigns, separated from Channels as QuickMoney has them. A campaign is
   something you switch on, spend against and switch off, so it is read
   against its own cost and conversion rather than buried under the standing
   channels it happens to run through. */
export default function RpmCampaignsPage() {
  const { range, setRange, reset, selectPreset, setCustomRange, lender, setLender, filter } = useRpmFilter();
  const filters = useRpmFilters();
  const campaigns = useRpmCampaignPerformance(filter);

  if (campaigns.isPending && !campaigns.data) return <LoadingSpinner />;
  if (campaigns.isError && !campaigns.data) {
    return <ErrorState error={campaigns.error} onRetry={campaigns.refetch} />;
  }

  const rows = campaigns.data || [];
  const chartRows = rows.slice(0, 10);
  const users = rows.reduce((n, r) => n + (r.users || 0), 0);
  const disbursed = rows.reduce((n, r) => n + (r.disbursed || 0), 0);
  const amount = rows.reduce((n, r) => n + (r.amount || 0), 0);
  const best = [...rows].sort(
    (a, b) => (b.user_to_disbursal_pct || 0) - (a.user_to_disbursal_pct || 0),
  )[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader title="Campaigns" subtitle="Tagged campaigns, and what each returned" />
        <LiveBadge />
      </div>

      <RpmFilterBar reset={reset}
        range={range} setRange={setRange} selectPreset={selectPreset} setCustomRange={setCustomRange}
        lender={lender} setLender={setLender} lenders={filters.data?.lenders || []}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Tagged Campaigns" value={formatIndian(rows.length)} theme="purple" icon={Megaphone}
                 subtitle="utm_campaign values seen" />
        <KPICard label="Visitors" value={formatIndian(users)} theme="blue" icon={Target}
                 subtitle="across all campaigns" />
        <KPICard label="Disbursals" value={formatIndian(disbursed)} theme="navy" icon={TrendingUp}
                 subtitle={`${users ? ((disbursed / users) * 100).toFixed(1) : 0}% of visitors`} />
        <KPICard label="Disbursed" value={fmtCompact(amount)} theme="sunset" icon={IndianRupee}
                 subtitle={best ? `best: ${best.campaign}` : "no tagged campaigns"} />
      </div>

      <SectionHeader icon={TrendingUp} title="Campaign Conversion" />
      <ChartCard title="Visitor → disbursal by campaign" subtitle="top 10 by volume">
        {chartRows.length === 0 ? (
          <div className="text-sm text-gray-500 px-1 py-6">
            No campaign tags in this range. Traffic without a <code>utm_campaign</code> is counted
            on the Channels page, not here.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={chartRows}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
              <XAxis dataKey="campaign" {...AXIS} interval={0} angle={-20} textAnchor="end" height={70} />
              <YAxis yAxisId="l" {...AXIS} />
              <YAxis yAxisId="r" orientation="right" {...AXIS} unit="%" />
              <Tooltip {...TOOLTIP_STYLE} />
              <Legend />
              <Bar yAxisId="l" dataKey="users" name="Visitors" fill={RPM.applications} />
              <Bar yAxisId="l" dataKey="disbursed" name="Disbursals" fill={RPM.disbursals} />
              <Bar yAxisId="r" dataKey="user_to_disbursal_pct" name="Visitor → disbursal %" fill={RPM.amount} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="By campaign" subtitle={`${rows.length} shown, busiest first`}>
        <AttributionTable rows={rows} dimKey="campaign" dimLabel="Campaign"
                          empty="No campaign tags in this range." />
      </ChartCard>

      <ChartCard title="How this is counted" subtitle="">
        <AttributionNote />
      </ChartCard>
    </div>
  );
}
