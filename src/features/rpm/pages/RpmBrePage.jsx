import { useState } from "react";
import { CheckCircle, Clock, Shield, ShieldAlert, Workflow } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell,
  ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, formatRupees } from "@/lib/format";
import { moneyAxis } from "@/lib/moneyUnit";
import KPICard from "@/components/common/KPICard";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmBre } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

export default function RpmBrePage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const [tab, setTab] = useState("decisions");

  const q = useRpmBre({ date_from: filter.dateFrom || undefined, date_to: filter.dateTo || undefined, lender: filter.lender || undefined });
  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const sev = d.severity || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">BRE Performance</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            RapidMoney Business Rule Engine evaluations, assigned credit limits, latency &amp; rule failure triggers ({d.from} to {d.to})
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* No Channel Partner control: the BRE evaluation tables carry no partner dimension. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/ops/bre"]} />

      {/* Headline KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard label="BRE Evaluations" value={formatIndian(d.total)} theme="blue" icon={Workflow}
          subtitle={`${formatIndian(d.approved)} approved · ${formatIndian(d.rejected)} rejected`} />
        <KPICard label="Approval rate" value={fmtPct(d.approval_rate)} theme="green" icon={CheckCircle}
          subtitle={`${formatIndian(d.manual_review)} manual review`} />
        <KPICard label="Avg processing time" value={`${Math.round(d.avg_processing_ms || 0)} ms`} theme="amber" icon={Clock}
          sub="Per BRE evaluation" />
        <KPICard label="Avg assigned limit" value={formatRupees(d.avg_limit || 0)} theme="teal" icon={Shield}
          sub="Across approved evaluations" />
        <KPICard label="High-risk rule failures" value={formatIndian(sev.high_risk_failures)} theme="red" icon={ShieldAlert}
          subtitle={`Critical ${formatIndian(sev.critical_failures)} · Avg red flags ${d.avg_red_flags}`} />
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2">
        {[
          ["decisions", "Decision Analysis"],
          ["rules", "Rules & Red Flags"],
          ["trends", "Monthly Trends"],
        ].map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              tab === k ? "bg-primary-600 text-white shadow-sm" : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}>
            {lbl}
          </button>
        ))}
      </div>

      {tab === "decisions" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard title="Decision status split" subtitle="Approved vs Rejected BRE outcomes">
              <ResponsiveContainer width="100%" height={290}>
                <PieChart>
                  <Pie data={d.decision_distribution || []} dataKey="cnt" nameKey="status" cx="50%" cy="50%"
                    innerRadius={65} outerRadius={110} paddingAngle={3}
                    label={({ status, cnt }) => `${status}: ${formatIndian(cnt)}`}>
                    {(d.decision_distribution || []).map((entry, i) => (
                      <Cell key={i} fill={entry.status === "approved" ? RPM.disbursals : entry.status === "rejected" ? RPM.rejected : RPM.amount} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [formatIndian(v), "Evaluations"]} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Top BRE rejection reasons" subtitle="Most frequent denial reasons">
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={(d.rejection_reasons || []).slice(0, 10)} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid {...GRID} horizontal={false} />
                  <XAxis type="number" {...AXIS} tickFormatter={(v) => formatIndian(v)} />
                  <YAxis type="category" dataKey="reason" width={190} tick={{ fontSize: 10, fill: "#4B5563" }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatIndian(v)} />
                  <Bar dataKey="cnt" name="Rejections" fill={RPM.rejected} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard title="Assigned credit limit distribution" subtitle="Ticket slabs for approved BRE decisions">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={d.limit_distribution || []}>
                  <CartesianGrid {...GRID} vertical={false} />
                  <XAxis dataKey="bucket" {...AXIS} />
                  <YAxis {...AXIS} tickFormatter={moneyAxis} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatIndian(v)} />
                  <Bar dataKey="count" name="Evaluations" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Processing latency buckets" subtitle="Execution time per evaluation">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={d.processing_time_distribution || []}>
                  <CartesianGrid {...GRID} vertical={false} />
                  <XAxis dataKey="bucket" {...AXIS} />
                  <YAxis {...AXIS} tickFormatter={(v) => formatIndian(v)} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatIndian(v)} />
                  <Bar dataKey="count" name="Evaluations" fill={RPM.amount} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>
      )}

      {tab === "rules" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard title="Top failed BRE rules" subtitle="Extracted from rapidmoney_bre_summary_table">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={d.failed_rules || []} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid {...GRID} horizontal={false} />
                  <XAxis type="number" {...AXIS} tickFormatter={(v) => formatIndian(v)} />
                  <YAxis type="category" dataKey="rule" width={170} tick={{ fontSize: 11, fill: "#4B5563" }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatIndian(v)} />
                  <Bar dataKey="cnt" name="Failures" fill={RPM.rejected} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Red flags distribution" subtitle="Number of risk flags raised per evaluation">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={d.red_flags_distribution || []}>
                  <CartesianGrid {...GRID} vertical={false} />
                  <XAxis dataKey="red_flags_count" {...AXIS} />
                  <YAxis {...AXIS} tickFormatter={(v) => formatIndian(v)} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatIndian(v)} />
                  <Bar dataKey="cnt" name="Evaluations" fill={RPM.amount} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
              <h3 className="text-sm font-bold text-gray-800 mb-3">Average rules passed / failed by outcome</h3>
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                    <th className="py-2 px-3 text-left">Decision</th>
                    <th className="py-2 px-2">Evaluations</th>
                    <th className="py-2 px-2">Avg Rules Passed</th>
                    <th className="py-2 px-2">Avg Rules Failed</th>
                    <th className="py-2 px-2">Avg Red Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.rules_summary || []).map((r) => (
                    <tr key={r.status} className="border-b border-gray-100">
                      <td className="py-2 px-3 text-left font-semibold capitalize">{r.status}</td>
                      <td className="py-2 px-2">{formatIndian(r.cnt)}</td>
                      <td className="py-2 px-2 text-emerald-700 font-semibold">{r.avg_passed}</td>
                      <td className="py-2 px-2 text-red-700 font-semibold">{r.avg_failed}</td>
                      <td className="py-2 px-2">{r.avg_red_flags}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
              <h3 className="text-sm font-bold text-gray-800 mb-3">BRE performance by lender &amp; product</h3>
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                    <th className="py-2 px-3 text-left">Lender</th>
                    <th className="py-2 px-2">Runs</th>
                    <th className="py-2 px-2">Approved</th>
                    <th className="py-2 px-2">Approval %</th>
                    <th className="py-2 px-2">Avg Limit</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.by_lender || []).map((l) => (
                    <tr key={l.lender} className="border-b border-gray-100">
                      <td className="py-2 px-3 text-left font-semibold">{l.lender}</td>
                      <td className="py-2 px-2">{formatIndian(l.cnt)}</td>
                      <td className="py-2 px-2 text-emerald-700">{formatIndian(l.approved)}</td>
                      <td className="py-2 px-2">{fmtPct(l.approval_rate)}</td>
                      <td className="py-2 px-2">{formatRupees(l.avg_limit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "trends" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCard title="Monthly BRE volume & approval rate" subtitle="Approved vs rejected evaluations by month">
            <ResponsiveContainer width="100%" height={290}>
              <ComposedChart data={d.monthly_trend || []}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="month" {...AXIS} />
                <YAxis yAxisId="cnt" {...AXIS} tickFormatter={(v) => formatIndian(v)} />
                <YAxis yAxisId="pct" orientation="right" {...AXIS} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend itemSorter={null} />
                <Bar yAxisId="cnt" dataKey="approved" name="Approved" stackId="b" fill={RPM.disbursals} />
                <Bar yAxisId="cnt" dataKey="rejected" name="Rejected" stackId="b" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
                <Line yAxisId="pct" type="monotone" dataKey="approval_rate" name="Approval %" stroke={RPM.amount} strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Monthly average BRE latency (ms)" subtitle="Average engine execution latency over time">
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={d.monthly_trend || []}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="month" {...AXIS} />
                <YAxis {...AXIS} unit=" ms" />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="avg_processing_ms" name="Avg Processing ms" fill={RPM.brand} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}
    </div>
  );
}
