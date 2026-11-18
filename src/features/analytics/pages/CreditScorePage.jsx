import { useState } from "react";
import {
  CreditCard, BarChart3, TrendingUp, ShieldCheck, Award, PieChart as PieIcon,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, PieChart, Pie, Cell, ComposedChart, Line,
} from "recharts";
import { formatIndian, fmtPct, fmtMonth } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useCreditSummary } from "../api";

const COLORS = CHART_COLORS;
const BUCKET_COLORS = ["#D32F2F", "#D32F2F", "#EC6206", "#FFA723", "#FFA723", "#2F8EE0", "#2F8EE0", "#00457F"];

export default function CreditScorePage() {
  const [tab, setTab] = useState("distribution");

  const summary = useCreditSummary();
  const data = summary.data;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Credit Score Distribution</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Credit Checks" value={formatIndian(data.total_checks)} subtitle="All bureau inquiries" bgColor="#EDF5FA" iconColor="#1A70BE" icon={CreditCard} />
        <ProductCard title="Avg Score" value={`${(data.avg_score || 0).toFixed(0)}`} subtitle="Mean credit score" bgColor="#DCEBF8" iconColor="#00457F" icon={BarChart3} />
        <ProductCard title="Median Score" value={`${(data.median_score || 0).toFixed(0)}`} subtitle="50th percentile" bgColor="#E3EAF2" iconColor="#003663" icon={Award} />
        <ProductCard title="Score >= 700" value={`${formatIndian(data.good_count)} (${fmtPct(data.good_pct)})`} subtitle="Good credit scores" bgColor="#FFF3DE" iconColor="#C24D05" icon={ShieldCheck} />
      </div>

      {/* Tab Toggle */}
      <div className="flex gap-2">
        <button onClick={() => setTab("distribution")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "distribution" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Score Distribution
        </button>
        <button onClick={() => setTab("trends")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "trends" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Score Trends
        </button>
      </div>

      {tab === "distribution" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Score Histogram */}
            <ChartCard title="Score Distribution" subtitle="Histogram of all credit scores">
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={data.score_histogram || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => formatIndian(v)} />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="count" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Score Buckets */}
            <ChartCard title="Score Buckets" subtitle="Categorized score ranges">
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={data.score_buckets || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => formatIndian(v)} />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(data.score_buckets || []).map((_, i) => (
                      <Cell key={i} fill={BUCKET_COLORS[i % BUCKET_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bureau Pie */}
            <ChartCard title="Bureau Distribution" subtitle="Checks by credit bureau">
              <ResponsiveContainer width="100%" height={340}>
                <PieChart>
                  <Pie
                    data={data.bureau_distribution || []}
                    dataKey="cnt"
                    nameKey="bureau"
                    cx="50%" cy="50%"
                    innerRadius={65} outerRadius={120}
                    paddingAngle={3}
                    label={({ bureau, cnt }) => `${bureau}: ${formatIndian(cnt)}`}
                  >
                    {(data.bureau_distribution || []).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Verification Status Pie */}
            <ChartCard title="Verification Status" subtitle="Credit check verification outcomes">
              <ResponsiveContainer width="100%" height={340}>
                <PieChart>
                  <Pie
                    data={data.verification_status || []}
                    dataKey="cnt"
                    nameKey="status"
                    cx="50%" cy="50%"
                    innerRadius={65} outerRadius={120}
                    paddingAngle={3}
                    label={({ status, cnt }) => `${status}: ${formatIndian(cnt)}`}
                  >
                    {(data.verification_status || []).map((entry, i) => {
                      const s = (entry.status || "").toLowerCase();
                      const c = s.includes("verified") ? "#2F8EE0" : s.includes("pending") ? "#FFA723" : s.includes("failed") ? "#D32F2F" : "#003663";
                      return <Cell key={i} fill={c} />;
                    })}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Bureau-wise Score Comparison */}
          <SectionHeader icon={BarChart3} title="Score by Bureau" />
          <ChartCard title="Bureau-wise Score Comparison" subtitle="Average scores across bureaus">
            <ResponsiveContainer width="100%" height={340}>
              <BarChart data={data.bureau_scores || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="bureau" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 900]} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [Number(v).toFixed(0), name]} />
                <Legend />
                <Bar dataKey="avg_score" name="Avg Score" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="median_score" name="Median Score" fill="#00457F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </>
      )}

      {tab === "trends" && (
        <>
          {/* Monthly Volume + Avg Score */}
          <SectionHeader icon={TrendingUp} title="Monthly Credit Check Volume" />
          <ChartCard title="Checks and Average Score by Month" subtitle="Bar = volume, Line = average score">
            <ResponsiveContainer width="100%" height={380}>
              <ComposedChart data={data.monthly_trend || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tickFormatter={(v) => formatIndian(v)} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 900]} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} />
                <Legend />
                <Bar yAxisId="left" dataKey="cnt" name="Checks" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="avg_score" name="Avg Score" stroke="#FFA723" strokeWidth={3} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Monthly Score Quality */}
          <SectionHeader icon={ShieldCheck} title="Monthly Score Quality" />
          <ChartCard title="Good vs Below 700" subtitle="Proportion of good scores each month">
            <ResponsiveContainer width="100%" height={360}>
              <BarChart data={data.monthly_quality || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => formatIndian(v)} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} formatter={(v, name) => [formatIndian(v), name]} />
                <Legend />
                <Bar dataKey="good" name="Good (>=700)" fill="#2F8EE0" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="below" name="Below 700" fill="#D32F2F" stackId="a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "month", label: "Month", render: (v) => fmtMonth(v) },
              { key: "cnt", label: "Checks", render: (v) => formatIndian(v) },
              { key: "avg_score", label: "Avg Score", render: (v) => Number(v).toFixed(0) },
              { key: "good", label: "Good (>=700)", render: (v) => formatIndian(v) },
              { key: "below", label: "Below 700", render: (v) => formatIndian(v) },
            ]}
            data={[...(data.monthly_trend || [])].reverse()}
            maxHeight={400}
          />
        </>
      )}
    </div>
  );
}
