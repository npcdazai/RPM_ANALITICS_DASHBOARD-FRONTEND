import { Megaphone, Users, Target, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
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
import {
  useRpmSourceTotals, useRpmSourcePerformance,
  useRpmCampaignPerformance, useRpmMediumPerformance,
} from "@/features/rpm/api";
import { useRpmFilter, PRESETS } from "@/features/rpm/filters";

/** A table that works for a source, a campaign or a medium — same columns. */
function AttributionTable({ rows, dimKey, dimLabel, empty }) {
  if (!rows.length) return <div className="text-sm text-gray-500 px-1 py-3">{empty}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500 border-b border-gray-200">
            <th className="py-2 pr-4 font-medium">{dimLabel}</th>
            <th className="py-2 pr-4 font-medium text-right">Users</th>
            <th className="py-2 pr-4 font-medium text-right">Applications</th>
            <th className="py-2 pr-4 font-medium text-right">User → App</th>
            <th className="py-2 pr-4 font-medium text-right">Disbursed</th>
            <th className="py-2 pr-4 font-medium text-right">App → Disb</th>
            <th className="py-2 pr-4 font-medium text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[dimKey]} className="border-b border-gray-100">
              <td className="py-2 pr-4 max-w-[220px] truncate" title={r[dimKey]}>{r[dimKey]}</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.users)}</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.applications)}</td>
              <td className="py-2 pr-4 text-right">{r.user_to_application_pct ?? 0}%</td>
              <td className="py-2 pr-4 text-right">{formatIndian(r.disbursed)}</td>
              <td className="py-2 pr-4 text-right">{r.application_to_disbursal_pct ?? 0}%</td>
              <td className="py-2 pr-4 text-right">{fmtCompact(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RpmSourcesPage() {
  const { range, setRange, filter } = useRpmFilter();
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
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map(([label, from, to]) => (
            <button
              key={label}
              onClick={() => setRange({ label, from, to })}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                range.label === label
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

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
      <ChartCard title="By source" subtitle={`${srcRows.length} shown, busiest first`}>
        <AttributionTable rows={srcRows} dimKey="source" dimLabel="Source"
                          empty="No attributed traffic in this range." />
      </ChartCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="By campaign" subtitle="utm_campaign">
          <AttributionTable rows={campaigns.data || []} dimKey="campaign" dimLabel="Campaign"
                            empty="No campaign tags in this range." />
        </ChartCard>
        <ChartCard title="By medium" subtitle="utm_medium">
          <AttributionTable rows={mediums.data || []} dimKey="medium" dimLabel="Medium"
                            empty="No medium tags in this range." />
        </ChartCard>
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
