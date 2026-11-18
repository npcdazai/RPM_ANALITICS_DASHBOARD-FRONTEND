import { useState } from "react";
import {
  Settings, CheckCircle, XCircle, AlertTriangle, Clock, Shield, BarChart3, TrendingUp,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, PieChart, Pie, Cell, ComposedChart, Line, AreaChart, Area,
} from "recharts";
import { formatIndian, formatCurrency, fmtPct, fmtMonth } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useBreSummary } from "../api";

const COLORS = CHART_COLORS;

export default function BrePage() {
  const [tab, setTab] = useState("decisions");

  const summary = useBreSummary();
  const data = summary.data;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  return (
    <div className="space-y-6">
      <h1 className="page-title">BRE Performance</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Evaluations" value={formatIndian(data.total)} subtitle="BRE runs" bgColor="#EDF5FA" iconColor="#1A70BE" icon={Settings} />
        <ProductCard title="Approval Rate" value={fmtPct(data.approval_rate)} subtitle={`${formatIndian(data.approved)} approved`} bgColor="#DCEBF8" iconColor="#00457F" icon={CheckCircle} />
        <ProductCard title="Avg Processing Time" value={`${(data.avg_processing_ms || 0).toFixed(0)} ms`} subtitle="Per evaluation" bgColor="#FFF3DE" iconColor="#C24D05" icon={Clock} />
        <ProductCard title="Avg Assigned Limit" value={formatCurrency(data.avg_limit)} subtitle="For approved loans" bgColor="#E3EAF2" iconColor="#003663" icon={Shield} />
      </div>

      {/* Tab Toggle */}
      <div className="flex gap-2">
        <button onClick={() => setTab("decisions")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "decisions" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Decision Analysis
        </button>
        <button onClick={() => setTab("rules")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "rules" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Rules & Red Flags
        </button>
        <button onClick={() => setTab("trends")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "trends" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Trends
        </button>
      </div>

      {tab === "decisions" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Decision Status Pie */}
            <ChartCard title="Decision Status" subtitle="Approval, rejection and review distribution">
              <ResponsiveContainer width="100%" height={360}>
                <PieChart>
                  <Pie
                    data={data.decision_distribution || []}
                    dataKey="cnt"
                    nameKey="status"
                    cx="50%" cy="50%"
                    innerRadius={75} outerRadius={130}
                    paddingAngle={3}
                    label={({ status, cnt }) => `${status}: ${formatIndian(cnt)}`}
                  >
                    {(data.decision_distribution || []).map((entry, i) => {
                      const c = entry.status === "approved" ? "#2F8EE0" : entry.status === "rejected" ? "#D32F2F" : entry.status === "pending" ? "#FFA723" : "#EC6206";
                      return <Cell key={i} fill={c} />;
                    })}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Top Rejection Reasons */}
            <ChartCard title="Top Rejection Reasons" subtitle="Most common reasons for denial">
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={(data.rejection_reasons || []).slice(0, 10)} layout="vertical" margin={{ left: 20, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                  <YAxis type="category" dataKey="reason" width={180} tick={{ fontSize: 10 }} />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="cnt" fill="#D32F2F" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Assigned Limit Distribution */}
            <ChartCard title="Assigned Limit Distribution" subtitle="Limits set by BRE for approved loans">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={data.limit_distribution || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="count" fill="#00457F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Processing Time Distribution */}
            <ChartCard title="Processing Time Distribution" subtitle="BRE evaluation duration">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={data.processing_time_distribution || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="count" fill="#FFA723" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}

      {tab === "rules" && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Rules Passed vs Failed */}
            <ChartCard title="Rules Passed vs Failed" subtitle="Average per evaluation">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={[
                    { name: "Avg Rules Passed", value: data.avg_rules_passed || 0 },
                    { name: "Avg Rules Failed", value: data.avg_rules_failed || 0 },
                  ]}
                  margin={{ top: 10, right: 20, bottom: 0, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [Number(v).toFixed(1)]} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    <Cell fill="#2F8EE0" />
                    <Cell fill="#D32F2F" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {/* Red Flags Distribution */}
            <ChartCard title="Red Flags Distribution" subtitle="Number of red flags per evaluation">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={data.red_flags_distribution || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="flags" tick={{ fontSize: 11 }} />
                  <YAxis />
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(data.red_flags_distribution || []).map((entry, i) => (
                      <Cell key={i} fill={entry.flags === "0 flags" ? "#2F8EE0" : Number(entry.flags) <= 2 ? "#FFA723" : "#D32F2F"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          {/* Rules by Decision */}
          <SectionHeader icon={BarChart3} title="Rules by Decision Status" />
          <ChartCard title="Average Rules per Decision Outcome" subtitle="Passed, failed, and red flags by decision">
            <ResponsiveContainer width="100%" height={360}>
              <BarChart data={data.rules_by_decision || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="decision_status" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [Number(v).toFixed(1), name]} />
                <Legend />
                <Bar dataKey="avg_passed" name="Avg Passed" fill="#2F8EE0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avg_failed" name="Avg Failed" fill="#D32F2F" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avg_red_flags" name="Avg Red Flags" fill="#FFA723" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Product & Lender Pies */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ChartCard title="By Product" subtitle="BRE evaluations by product">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={data.product_distribution || []} dataKey="cnt" nameKey="product" cx="50%" cy="50%" innerRadius={55} outerRadius={110} paddingAngle={2} label={({ product, percent }) => `${product} ${(percent * 100).toFixed(0)}%`}>
                    {(data.product_distribution || []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="By Lender" subtitle="BRE evaluations by lender">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={data.lender_distribution || []} dataKey="cnt" nameKey="lender" cx="50%" cy="50%" innerRadius={55} outerRadius={110} paddingAngle={2} label={({ lender, percent }) => `${lender} ${(percent * 100).toFixed(0)}%`}>
                    {(data.lender_distribution || []).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <DataTable
            columns={[
              { key: "decision_status", label: "Decision" },
              { key: "avg_passed", label: "Avg Passed", render: (v) => Number(v).toFixed(1) },
              { key: "avg_failed", label: "Avg Failed", render: (v) => Number(v).toFixed(1) },
              { key: "avg_red_flags", label: "Avg Red Flags", render: (v) => Number(v).toFixed(1) },
              { key: "cnt", label: "Count", render: (v) => formatIndian(v) },
            ]}
            data={data.rules_by_decision || []}
            maxHeight={300}
          />
        </>
      )}

      {tab === "trends" && (
        <>
          {/* Monthly BRE Evaluations */}
          <SectionHeader icon={TrendingUp} title="Monthly BRE Evaluations" />
          <ChartCard title="Approved vs Rejected by Month" subtitle="With approval rate line">
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart data={data.monthly_trend || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tickFormatter={(v) => formatIndian(v)} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} />
                <Legend />
                <Bar yAxisId="left" dataKey="approved" name="Approved" fill="#2F8EE0" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar yAxisId="left" dataKey="rejected" name="Rejected" fill="#D32F2F" stackId="a" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="approval_rate" name="Approval %" stroke="#00457F" strokeWidth={3} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Processing Time Trend */}
          <ChartCard title="Processing Time Trend" subtitle="Average BRE processing time by month">
            <ResponsiveContainer width="100%" height={340}>
              <AreaChart data={data.processing_time_trend || []} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tickFormatter={fmtMonth} tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${v}ms`} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtMonth} formatter={(v) => [`${Number(v).toFixed(0)}ms`, "Avg Time"]} />
                <Area type="monotone" dataKey="avg_time" stroke="#FFA723" fill="rgba(255,167,35,0.1)" strokeWidth={2.5} dot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "month", label: "Month", render: (v) => fmtMonth(v) },
              { key: "total", label: "Total", render: (v) => formatIndian(v) },
              { key: "approved", label: "Approved", render: (v) => formatIndian(v) },
              { key: "rejected", label: "Rejected", render: (v) => formatIndian(v) },
              { key: "approval_rate", label: "Approval %", render: (v) => fmtPct(v) },
            ]}
            data={[...(data.monthly_trend || [])].reverse()}
            maxHeight={400}
          />
        </>
      )}
    </div>
  );
}
