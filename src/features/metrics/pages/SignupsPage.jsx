import {
  UserPlus, Calendar, TrendingUp, Radio, BarChart3, TableProperties,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, AreaChart, Area,
} from "recharts";
import { formatIndian, fmtMonth, fmtDate, fmtPct } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useSignupsSummary } from "@/features/metrics/api";

const COLORS = CHART_COLORS;

export default function SignupsPage() {
  const summary = useSignupsSummary();
  const data = summary.data;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  const momGrowth = data.mom_growth || 0;
  const momArrow = momGrowth >= 0 ? "+" : "";

  return (
    <div className="space-y-6">
      <h1 className="page-title">Sign Up Analytics</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Sign Ups" value={formatIndian(data.total_signups)} subtitle="All time registrations" bgColor="#EDF5FA" iconColor="#00457F" icon={UserPlus} />
        <ProductCard title="This Month" value={formatIndian(data.this_month)} subtitle={data.current_month_label || ""} bgColor="#DCEBF8" iconColor="#1A70BE" icon={Calendar} />
        <ProductCard title="Last Month" value={formatIndian(data.last_month)} subtitle={data.last_month_label || ""} bgColor="#FFF3DE" iconColor="#C24D05" icon={Calendar} />
        <ProductCard title="MoM Growth" value={`${momArrow}${momGrowth.toFixed(1)}%`} subtitle="vs previous month" bgColor={momGrowth >= 0 ? "#EDF5FA" : "#FDE8D7"} iconColor={momGrowth >= 0 ? "#00457F" : "#9A3D08"} icon={TrendingUp} />
      </div>

      {/* Monthly Sign Ups Bar Chart */}
      <SectionHeader icon={BarChart3} title="Monthly Sign Ups" />
      <ChartCard title="Monthly Registrations" subtitle={`${formatIndian(data.total_signups)} total across ${(data.monthly || []).length} months`}>
        <ResponsiveContainer width="100%" height={380}>
          <ComposedChart data={data.monthly || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={(v) => formatIndian(v)} />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} formatter={(v, name) => [formatIndian(v), name]} />
            <Legend />
            <Bar dataKey="cnt" name="Sign Ups" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
            <Line type="monotone" dataKey="cumulative" name="Cumulative" stroke="#FFA723" strokeWidth={2} dot={false} yAxisId="right" />
            <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => formatIndian(v)} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Daily Sign Ups */}
      <SectionHeader icon={Calendar} title="Daily Sign Ups Trend" />
      <ChartCard title="Day-by-day Registration Activity" subtitle="With area fill">
        <ResponsiveContainer width="100%" height={340}>
          <AreaChart data={data.daily || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="day" tickFormatter={fmtDate} tick={{ fontSize: 10 }} />
            <YAxis />
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate} formatter={(v) => [formatIndian(v), "Sign Ups"]} />
            <Area type="monotone" dataKey="cnt" stroke="#2F8EE0" fill="rgba(47,142,224,0.08)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Monthly Breakdown Table */}
      <SectionHeader icon={TableProperties} title="Monthly Breakdown" />
      <DataTable
        columns={[
          { key: "month", label: "Month", render: (v) => fmtMonth(v) },
          { key: "cnt", label: "Sign Ups", render: (v) => formatIndian(v) },
          { key: "mom_growth", label: "MoM Growth", render: (v) => v != null ? `${Number(v) >= 0 ? "+" : ""}${Number(v).toFixed(1)}%` : "--" },
        ]}
        data={[...(data.monthly || [])].reverse()}
        maxHeight={420}
      />

      {/* Sign Ups by Source */}
      {data.sources && data.sources.length > 0 && (
        <>
          <SectionHeader icon={Radio} title="Sign Ups by Source" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ChartCard title="Source Distribution" subtitle="UTM source breakdown">
              <ResponsiveContainer width="100%" height={380}>
                <PieChart>
                  <Pie
                    data={data.sources}
                    dataKey="cnt"
                    nameKey="source"
                    cx="50%" cy="50%"
                    innerRadius={70} outerRadius={130}
                    paddingAngle={2}
                    label={({ source, percent }) => `${source} ${(percent * 100).toFixed(0)}%`}
                  >
                    {data.sources.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Source Volume" subtitle="Top sources by sign up count">
              <ResponsiveContainer width="100%" height={380}>
                <BarChart data={data.sources} layout="vertical" margin={{ left: 20, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                  <YAxis type="category" dataKey="source" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="cnt" fill="#2F8EE0" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <DataTable
            columns={[
              { key: "source", label: "Source" },
              { key: "cnt", label: "Sign Ups", render: (v) => formatIndian(v) },
              { key: "share", label: "Share %", render: (v) => fmtPct(v) },
            ]}
            data={data.sources}
            maxHeight={350}
          />
        </>
      )}
    </div>
  );
}
