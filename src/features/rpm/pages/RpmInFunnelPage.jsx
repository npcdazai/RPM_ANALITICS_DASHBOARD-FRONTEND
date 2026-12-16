import { useState } from "react";
import { UserCheck, AlertTriangle, Clock, Activity } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, AXIS } from "@/features/rpm/theme";
import { useRpmFilters, useRpmInFunnelNow } from "@/features/rpm/api";

export default function RpmInFunnelPage() {
  const [lender, setLender] = useState("");
  const filters = useRpmFilters();
  const inFunnel = useRpmInFunnelNow({ lender });

  if (inFunnel.isPending) return <LoadingSpinner />;
  if (inFunnel.isError && !inFunnel.data)
    return <ErrorState error={inFunnel.error} onRetry={inFunnel.refetch} />;

  const d = inFunnel.data || {};
  const total = d.total || 0;
  const biggest = d.biggest_step || {};
  const ageing = d.ageing_totals || [];
  const steps = d.steps || [];

  const bucketCount = (name) => ageing.find((b) => b.bucket === name)?.count || 0;
  const recentCount = bucketCount("< 1 day") + bucketCount("1–3 days") + bucketCount("3–7 days");
  const staleCount = bucketCount("> 30 days");
  const pctOfTotal = (n) => (total ? ((n / total) * 100).toFixed(1) : "0.0");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">In-Funnel Now</h1>
        <p className="text-sm text-gray-500 mt-1">
          A live position — not filtered by date. Every workflow currently in <code className="text-xs">in_progress</code> across all time.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={inFunnel.lastUpdated} onRefresh={inFunnel.refetch} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium bg-primary-100 text-primary-800 px-3 py-2 rounded-xl">
            Live stock · ignores date filter
          </span>
          <select
            value={lender}
            onChange={(e) => setLender(e.target.value)}
            className="border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-medium text-gray-700"
          >
            <option value="">All lenders</option>
            {(filters.data?.lenders || []).map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="In Funnel Now"
          value={formatIndian(total)}
          theme="blue"
          icon={UserCheck}
          subtitle="overall_status = 'in_progress' (all time)"
        />
        <KPICard
          label="Biggest Stuck Step"
          value={biggest.label || "—"}
          theme="amber"
          icon={AlertTriangle}
          subtitle={`${formatIndian(biggest.count)} (${biggest.pct ?? 0}% of in-funnel)`}
        />
        <KPICard
          label="Active (< 7 days)"
          value={formatIndian(recentCount)}
          theme="green"
          icon={Activity}
          subtitle={`${pctOfTotal(recentCount)}% had activity within 7 days`}
        />
        <KPICard
          label="Stale (> 30 days)"
          value={formatIndian(staleCount)}
          theme="red"
          icon={Clock}
          subtitle={`${pctOfTotal(staleCount)}% inactive > 30 days (abandoned)`}
        />
      </div>

      <SectionHeader icon={Clock} title="Stuck Journeys by Step & Ageing" />
      <ChartCard
        title="Current step × time since last activity"
        subtitle="Ordered by journey progression, not by size — a large > 30 days bar at an early step means abandoned journeys, not active waiters"
      >
        <ResponsiveContainer width="100%" height={560}>
          <BarChart
            data={steps}
            layout="vertical"
            margin={{ top: 8, right: 32, bottom: 8, left: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={RPM.grid} />
            <XAxis type="number" tickFormatter={(v) => formatIndian(v)} {...AXIS} />
            <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 11 }} interval={0} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]} />
            <Legend />
            <Bar dataKey="lt_1d" name="< 1 day" stackId="a" fill={RPM.disbursals} />
            <Bar dataKey="d1_3" name="1–3 days" stackId="a" fill={RPM.brand} />
            <Bar dataKey="d3_7" name="3–7 days" stackId="a" fill={RPM.applications} />
            <Bar dataKey="d7_30" name="7–30 days" stackId="a" fill={RPM.amount} />
            <Bar dataKey="gt_30d" name="> 30 days" stackId="a" fill={RPM.rejected} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Step × ageing breakdown"
        subtitle="Steps ordered from Sign-up to Disbursement; stale (> 30 days) early steps are dead journeys"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Step</th>
                <th className="py-2 pr-3 font-medium text-right">&lt; 1 day</th>
                <th className="py-2 pr-3 font-medium text-right">1–3 days</th>
                <th className="py-2 pr-3 font-medium text-right">3–7 days</th>
                <th className="py-2 pr-3 font-medium text-right">7–30 days</th>
                <th className="py-2 pr-3 font-medium text-right text-red-700">&gt; 30 days</th>
                <th className="py-2 pr-3 font-medium text-right">Total</th>
                <th className="py-2 pr-3 font-medium text-right">Share</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((r) => (
                <tr key={r.step} className="border-b border-gray-100">
                  <td className="py-2 pr-4">
                    <span className="font-medium text-gray-800">{r.label}</span>
                    {r.legacy && (
                      <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                        legacy
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.lt_1d)}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.d1_3)}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.d3_7)}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.d7_30)}</td>
                  <td className="py-2 pr-3 text-right text-red-700">{formatIndian(r.gt_30d)}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{formatIndian(r.total)}</td>
                  <td className="py-2 pr-3 text-right">{r.pct ?? 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          This page shows a <strong>live stock position</strong> (<code className="mx-1">overall_status = &apos;in_progress&apos;</code>)
          across all history and ignores the date range. Ageing buckets measure{" "}
          <code className="mx-1">NOW() - last_activity_at</code>. A heavy concentration in{" "}
          <strong>&gt; 30 days</strong> at early steps (such as Assessment fee, Personal details, or retired steps
          <code className="mx-1">mPIN setup</code> / <code className="mx-1">Consent permission</code>) represents
          journeys that were abandoned rather than borrowers actively waiting.
        </p>
      </ChartCard>
    </div>
  );
}
