import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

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
import { useRpmInFunnelNow } from "@/features/rpm/api";

export default function RpmInFunnelPage() {
  const rpmF = useRpmFilter();
  const inFunnel = useRpmInFunnelNow(rpmF.filter);

  if (inFunnel.isPending) return <LoadingSpinner />;
  if (inFunnel.isError && !inFunnel.data)
    return <ErrorState error={inFunnel.error} onRetry={inFunnel.refetch} />;

  const d = inFunnel.data || {};
  const active = d.active || 0;
  const biggest = d.biggest_step || {};
  const ageing = d.ageing_totals || [];
  const steps = d.steps || [];

  const bucketCount = (name) => ageing.find((b) => b.bucket === name)?.count || 0;
  const recentCount = bucketCount("< 1 day") + bucketCount("1–3 days") + bucketCount("3–7 days");
  const pctOfActive = (n) => (active ? ((n / active) * 100).toFixed(1) : "0.0");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">In-Funnel Now</h1>
        <p className="text-sm text-gray-500 mt-1">
          A live position, not filtered by date: journeys still open with activity in the last 30 days.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={inFunnel.lastUpdated} onRefresh={inFunnel.refetch} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium bg-primary-100 text-primary-800 px-3 py-2 rounded-xl">
            Live stock · ignores date filter
          </span>
          <RpmFilterBar f={rpmF} dates="A live position: not filtered by date." endpoints={["/rpm/journey/in-funnel"]} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="In Funnel Now"
          value={formatIndian(active)}
          theme="blue"
          icon={UserCheck}
          subtitle="open journeys with activity in the last 30 days"
        />
        <KPICard
          label="Biggest Stuck Step"
          value={biggest.label || "—"}
          theme="amber"
          icon={AlertTriangle}
          subtitle={`${formatIndian(biggest.count)} (${biggest.pct ?? 0}% of active journeys)`}
        />
        <KPICard
          label="Active (< 7 days)"
          value={formatIndian(recentCount)}
          theme="green"
          icon={Activity}
          subtitle={`${pctOfActive(recentCount)}% of active journeys`}
        />
        <KPICard
          label="Expired (30+ days idle)"
          value={formatIndian(d.expired)}
          theme="red"
          icon={Clock}
          subtitle={`${d.expired_pct ?? 0}% of all open journeys; not counted as in funnel`}
        />
      </div>

      <SectionHeader icon={Clock} title="Stuck Journeys by Step & Ageing" />
      <ChartCard
        title="Current step × time since last activity"
        subtitle="Active journeys only, in journey order. Expired ones are in the table below."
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
            <Legend itemSorter={null} />
            <Bar dataKey="lt_1d" name="< 1 day" stackId="a" fill={RPM.disbursals} />
            <Bar dataKey="d1_3" name="1–3 days" stackId="a" fill={RPM.brand} />
            <Bar dataKey="d3_7" name="3–7 days" stackId="a" fill={RPM.applications} />
            <Bar dataKey="d7_30" name="7–30 days" stackId="a" fill={RPM.amount} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ClassTable title="Step × ageing breakdown"
        subtitle="Steps in journey order; expired means no activity for 30+ days"
        columns={[
          { key: "label", label: "Step", fmt: "text", render: (r) => (
            <>
              <span className="font-medium text-gray-800">{r.label}</span>
              {r.legacy && (
                <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">legacy</span>
              )}
            </>
          ) },
          { key: "lt_1d", label: "< 1 day", fmt: "int", group: "Time since last activity" },
          { key: "d1_3", label: "1–3 days", fmt: "int", group: "Time since last activity" },
          { key: "d3_7", label: "3–7 days", fmt: "int", group: "Time since last activity" },
          { key: "d7_30", label: "7–30 days", fmt: "int", group: "Time since last activity" },
          { key: "active", label: "Active", fmt: "int", share: true, shareLabel: "Share of active" },
          { key: "gt_30d", label: "Expired", fmt: "int",
            render: (r) => <span className="text-red-700">{formatIndian(r.gt_30d)}</span> },
        ]}
        rows={steps} rowKey={(r) => r.step} loading={inFunnel.isPending} error={inFunnel.error}
        chart={{ x: "label", series: ["lt_1d", "d1_3", "d3_7", "d7_30"], stacked: true }} />

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          This page shows a <strong>live stock position</strong> (<code className="mx-1">overall_status = &apos;in_progress&apos;</code>)
          across all history and ignores the date range. Ageing buckets measure{" "}
          <code className="mx-1">NOW() - last_activity_at</code>. After 30 days without activity a journey is
          shown as <strong>Expired</strong> and left out of the headline. RapidMoney&apos;s database has no expired
          status, so its rows still say in progress.
        </p>
      </ChartCard>
    </div>
  );
}
