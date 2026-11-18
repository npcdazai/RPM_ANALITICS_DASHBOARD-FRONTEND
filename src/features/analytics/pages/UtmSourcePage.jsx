import { useState } from "react";
import {
  Radio, Target, Megaphone, BarChart3, Layers,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, PieChart, Pie, Cell, ComposedChart, Line, AreaChart, Area,
} from "recharts";
import { formatIndian, fmtPct, fmtMonth } from "@/lib/format";
import StatsCard from "@/components/StatsCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useUtmSources, useUtmMediums, useUtmCampaigns } from "../api";

const COLORS = CHART_COLORS;

export default function UtmSourcePage() {
  const [tab, setTab] = useState("sources");

  const sourcesQuery = useUtmSources();
  const mediumsQuery = useUtmMediums();
  const campaignsQuery = useUtmCampaigns();
  const sources = sourcesQuery.data;
  const mediums = mediumsQuery.data;
  const campaigns = campaignsQuery.data;

  if (sourcesQuery.isPending) return <LoadingSpinner />;
  if (sourcesQuery.isError && !sources) {
    return <ErrorState error={sourcesQuery.error} onRetry={sourcesQuery.refetch} />;
  }

  const totalSources = sources.sources?.reduce((s, d) => s + d.cnt, 0) || 0;
  const topSource = sources.sources?.[0]?.source || "N/A";
  const sourceCount = sources.sources?.length || 0;

  return (
    <div className="space-y-6">
      <h1 className="page-title">UTM / Source Analysis</h1>
      <LiveBadge lastUpdated={sourcesQuery.lastUpdated} onRefresh={sourcesQuery.refetch} />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatsCard label="Total Traffic" value={formatIndian(totalSources)} icon={Radio} color="text-primary-700" iconBg="bg-primary-50" iconColor="text-primary-600" />
        <StatsCard label="Top Source" value={topSource} icon={Target} color="text-primary-800" iconBg="bg-primary-100" iconColor="text-primary-700" smallText />
        <StatsCard label="Sources Tracked" value={sourceCount} icon={Layers} color="text-accent-700" iconBg="bg-accent-50" iconColor="text-accent-600" />
        <StatsCard label="Top Source Share" value={fmtPct(sources.sources?.[0] ? sources.sources[0].cnt / totalSources * 100 : 0)} icon={BarChart3} color="text-accent-800" iconBg="bg-accent-100" iconColor="text-accent-700" />
      </div>

      {/* Tab Toggle */}
      <div className="flex gap-2">
        <button onClick={() => setTab("sources")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "sources" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Source Overview
        </button>
        <button onClick={() => setTab("campaigns")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "campaigns" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Campaign Analysis
        </button>
        <button onClick={() => setTab("funnel")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "funnel" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Source Funnel
        </button>
      </div>

      {tab === "sources" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pie Chart — Source Distribution */}
            <ChartCard title="Traffic by Source" subtitle="UTM source distribution">
              <ResponsiveContainer width="100%" height={380}>
                <PieChart>
                  <Pie
                    data={(sources.sources || []).slice(0, 12)}
                    dataKey="cnt"
                    nameKey="source"
                    cx="50%" cy="50%"
                    innerRadius={70} outerRadius={130}
                    paddingAngle={2}
                    label={({ source, percent }) => `${source} ${(percent * 100).toFixed(0)}%`}
                  >
                    {(sources.sources || []).slice(0, 12).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Bar Chart — Medium */}
            {mediumsQuery.isError && !mediums ? (
              <ErrorState error={mediumsQuery.error} onRetry={mediumsQuery.refetch} compact />
            ) : (
              <ChartCard title="Traffic by Medium" subtitle="Top 15 UTM mediums">
                <ResponsiveContainer width="100%" height={380}>
                  <BarChart data={(mediums?.mediums || []).slice(0, 15)} layout="vertical" margin={{ left: 20, right: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                    <YAxis type="category" dataKey="medium" width={120} tick={{ fontSize: 11 }} />
                    <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                    <Bar dataKey="cnt" radius={[0, 4, 4, 0]}>
                      {(mediums?.mediums || []).slice(0, 15).map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
          </div>

          {/* Source Table */}
          <SectionHeader icon={Radio} title="All Sources" />
          <DataTable
            columns={[
              { key: "source", label: "Source" },
              { key: "cnt", label: "Count", render: (v) => formatIndian(v) },
              { key: "share", label: "Share %", render: (_, row) => fmtPct(row.cnt / totalSources * 100) },
            ]}
            data={sources.sources || []}
            maxHeight={400}
          />
        </>
      )}

      {tab === "campaigns" && campaignsQuery.isError && !campaigns && (
        <ErrorState error={campaignsQuery.error} onRetry={campaignsQuery.refetch} compact />
      )}

      {tab === "campaigns" && campaigns && (
        <>
          {/* Top Campaigns */}
          <SectionHeader icon={Megaphone} title="Top 30 Campaigns" />
          <ChartCard title="Campaign Performance" subtitle="By volume with source breakdown">
            <ResponsiveContainer width="100%" height={Math.max(400, (campaigns.campaigns?.length || 10) * 28)}>
              <BarChart data={(campaigns.campaigns || []).slice(0, 30)} layout="vertical" margin={{ left: 20, right: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                <YAxis type="category" dataKey="campaign" width={200} tick={{ fontSize: 10 }} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, _, props) => [formatIndian(v), `Source: ${props.payload.source}`]} />
                <Bar dataKey="cnt" fill="#2F8EE0" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Monthly Source Trend */}
          <SectionHeader icon={BarChart3} title="Source Trend Over Time" />
          <ChartCard title="Monthly Source Volume" subtitle="Top sources stacked by month">
            <ResponsiveContainer width="100%" height={380}>
              <AreaChart data={campaigns.monthly_source || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => formatIndian(v)} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} />
                <Legend />
                {(campaigns.top_sources || []).slice(0, 6).map((src, i) => (
                  <Area key={src} type="monotone" dataKey={src} stackId="1" stroke={COLORS[i]} fill={COLORS[i]} fillOpacity={0.6} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "campaign", label: "Campaign" },
              { key: "source", label: "Source" },
              { key: "cnt", label: "Count", render: (v) => formatIndian(v) },
            ]}
            data={campaigns.campaigns || []}
            maxHeight={400}
          />
        </>
      )}

      {tab === "funnel" && (
        <>
          <SectionHeader icon={Target} title="Source-wise Funnel" />
          <ChartCard title="Top 10 Sources: Sign Ups > Active > Loans" subtitle="Conversion by acquisition source">
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={sources.funnel || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="source" tick={{ fontSize: 10, angle: -30 }} textAnchor="end" height={70} />
                <YAxis tickFormatter={(v) => formatIndian(v)} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [formatIndian(v), name]} />
                <Legend />
                <Bar dataKey="signups" name="Sign Ups" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="active" name="Active" fill="#FFA723" radius={[4, 4, 0, 0]} />
                <Bar dataKey="loans" name="Loans" fill="#00457F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "source", label: "Source" },
              { key: "signups", label: "Sign Ups", render: (v) => formatIndian(v) },
              { key: "active", label: "Active", render: (v) => formatIndian(v) },
              { key: "loans", label: "Loans", render: (v) => formatIndian(v) },
              { key: "conv_active", label: "Active %", render: (v) => fmtPct(v) },
              { key: "conv_loan", label: "Loan Conv %", render: (v) => fmtPct(v) },
            ]}
            data={sources.funnel || []}
            maxHeight={400}
          />
        </>
      )}
    </div>
  );
}
