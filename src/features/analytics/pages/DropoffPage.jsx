import { useState } from "react";
import {
  DoorOpen, Activity, CheckCircle, AlertTriangle, Clock, BarChart3, PieChart as PieIcon,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, PieChart, Pie, Cell, ComposedChart, Line,
} from "recharts";
import { formatIndian, fmtPct } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import StatsCard from "@/components/StatsCard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE, CHART_COLORS } from "@/constants/charts";
import { useDropoffSummary } from "../api";

const COLORS = CHART_COLORS;

export default function DropoffPage() {
  const [tab, setTab] = useState("dropoff");

  const summary = useDropoffSummary();
  const data = summary.data;

  if (summary.isPending) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  const totalWorkflows = data.total_workflows || 0;
  const completed = data.completed || 0;
  const dropped = data.dropped || 0;
  const dropRate = totalWorkflows > 0 ? (dropped / totalWorkflows * 100) : 0;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Drop-off Analysis</h1>
      <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ProductCard title="Total Workflows" value={formatIndian(totalWorkflows)} subtitle="All user journeys" bgColor="#EDF5FA" iconColor="#1A70BE" icon={Activity} />
        <ProductCard title="Completed" value={formatIndian(completed)} subtitle="Finished journeys" bgColor="#DCEBF8" iconColor="#00457F" icon={CheckCircle} />
        <ProductCard title="Dropped Off" value={formatIndian(dropped)} subtitle="Abandoned journeys" bgColor="#fce4ec" iconColor="#D32F2F" icon={DoorOpen} />
        <ProductCard title="Drop-off Rate" value={`${dropRate.toFixed(1)}%`} subtitle="Of all workflows" bgColor="#FFF3DE" iconColor="#C24D05" icon={AlertTriangle} />
      </div>

      {/* Tab Toggle */}
      <div className="flex gap-2">
        <button onClick={() => setTab("dropoff")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "dropoff" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Drop-off Steps
        </button>
        <button onClick={() => setTab("current")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "current" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Current Step
        </button>
        <button onClick={() => setTab("time")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${tab === "time" ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          Time Analysis
        </button>
      </div>

      {tab === "dropoff" && (
        <>
          {/* Drop-off by Step */}
          <SectionHeader icon={DoorOpen} title="Drop-off by Step" />
          <ChartCard title="Where Users Abandon" subtitle="Steps with highest drop-off counts">
            <ResponsiveContainer width="100%" height={Math.max(400, (data.dropoff_steps?.length || 10) * 32)}>
              <BarChart data={(data.dropoff_steps || []).slice(0, 15)} layout="vertical" margin={{ left: 30, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                <YAxis type="category" dataKey="step" width={180} tick={{ fontSize: 11 }} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Drop-offs"]} />
                <Bar dataKey="cnt" radius={[0, 4, 4, 0]}>
                  {(data.dropoff_steps || []).slice(0, 15).map((entry, i) => {
                    const pct = dropped > 0 ? entry.cnt / dropped : 0;
                    return <Cell key={i} fill={pct > 0.15 ? "#D32F2F" : pct > 0.05 ? "#EC6206" : "#FFA723"} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Drop-off Pie Chart */}
          <ChartCard title="Drop-off Proportions" subtitle="Relative share of each drop-off step">
            <ResponsiveContainer width="100%" height={380}>
              <PieChart>
                <Pie
                  data={(data.dropoff_steps || []).slice(0, 10)}
                  dataKey="cnt"
                  nameKey="step"
                  cx="50%" cy="50%"
                  innerRadius={70} outerRadius={140}
                  paddingAngle={2}
                  label={({ step, percent }) => `${step.substring(0, 15)}... ${(percent * 100).toFixed(0)}%`}
                >
                  {(data.dropoff_steps || []).slice(0, 10).map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "step", label: "Step" },
              { key: "cnt", label: "Drop-offs", render: (v) => formatIndian(v) },
              { key: "pct", label: "Share %", render: (_, row) => fmtPct(dropped > 0 ? row.cnt / dropped * 100 : 0) },
            ]}
            data={data.dropoff_steps || []}
            maxHeight={400}
          />
        </>
      )}

      {tab === "current" && (
        <>
          {/* Users by Current Step */}
          <SectionHeader icon={Activity} title="Users by Current Step" />
          <ChartCard title="Where Users Currently Are" subtitle="Current step in the user journey">
            <ResponsiveContainer width="100%" height={Math.max(400, (data.current_steps?.length || 10) * 32)}>
              <BarChart data={(data.current_steps || []).slice(0, 15)} layout="vertical" margin={{ left: 30, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tickFormatter={(v) => formatIndian(v)} />
                <YAxis type="category" dataKey="step" width={180} tick={{ fontSize: 11 }} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Users"]} />
                <Bar dataKey="cnt" fill="#2F8EE0" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Workflow Status Pie */}
          <SectionHeader icon={PieIcon} title="Workflow Status" />
          <ChartCard title="Workflow Status Distribution" subtitle="Overall status breakdown">
            <ResponsiveContainer width="100%" height={380}>
              <PieChart>
                <Pie
                  data={data.status_distribution || []}
                  dataKey="cnt"
                  nameKey="status"
                  cx="50%" cy="50%"
                  innerRadius={70} outerRadius={140}
                  paddingAngle={3}
                  label={({ status, cnt }) => `${status}: ${formatIndian(cnt)}`}
                >
                  {(data.status_distribution || []).map((entry, i) => {
                    const c = entry.status === "completed" ? "#2F8EE0" : entry.status === "in_progress" ? "#00457F" : entry.status === "failed" ? "#D32F2F" : "#FFA723";
                    return <Cell key={i} fill={c} />;
                  })}
                </Pie>
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Count"]} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </>
      )}

      {tab === "time" && (
        <>
          {/* Avg Time per Step */}
          <SectionHeader icon={Clock} title="Average Time Spent per Step" />
          <ChartCard title="Time Analysis" subtitle="Steps where users spend the most time (seconds)">
            <ResponsiveContainer width="100%" height={Math.max(400, (data.time_analysis?.length || 10) * 35)}>
              <BarChart data={data.time_analysis || []} layout="vertical" margin={{ left: 30, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="step" width={180} tick={{ fontSize: 11 }} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [`${Number(v).toFixed(0)}s`, name]} />
                <Legend />
                <Bar dataKey="avg_time" name="Avg Time (s)" fill="#00457F" radius={[0, 4, 4, 0]} />
                <Bar dataKey="median_time" name="Median Time (s)" fill="#FFA723" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Step Completion Rate */}
          <SectionHeader icon={CheckCircle} title="Step Completion Rate" />
          <ChartCard title="Completion vs Failure" subtitle="Per-step success and failure rates">
            <ResponsiveContainer width="100%" height={Math.max(400, (data.step_completion?.length || 10) * 30)}>
              <BarChart data={data.step_completion || []} layout="vertical" margin={{ left: 30, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="step_name" width={180} tick={{ fontSize: 11 }} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${Number(v).toFixed(1)}%`]} />
                <Legend />
                <Bar dataKey="comp_rate" name="Completed %" fill="#2F8EE0" stackId="a" radius={[0, 0, 0, 0]} />
                <Bar dataKey="fail_rate" name="Failed %" fill="#D32F2F" stackId="a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <DataTable
            columns={[
              { key: "step_name", label: "Step" },
              { key: "total", label: "Total", render: (v) => formatIndian(v) },
              { key: "completed", label: "Completed", render: (v) => formatIndian(v) },
              { key: "failed", label: "Failed", render: (v) => formatIndian(v) },
              { key: "comp_rate", label: "Completion %", render: (v) => fmtPct(v) },
            ]}
            data={data.step_completion || []}
            maxHeight={400}
          />
        </>
      )}
    </div>
  );
}
