import { Activity, AlertOctagon, AlertTriangle, CheckCircle2, PhoneCall } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, Line, ComposedChart, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmApiMonitoring } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { CallFailuresTable } from "@/features/rpm/components/InsightTables";

const fmtPct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);

const STATUS_BADGE = {
  OK: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Degraded: "bg-amber-50 text-amber-800 border-amber-200",
  Down: "bg-red-50 text-red-700 border-red-200",
  "No traffic": "bg-gray-100 text-gray-500 border-gray-200",
};

export default function RpmApiMonitoringPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const q = useRpmApiMonitoring({ date_from: filter.dateFrom || undefined, date_to: filter.dateTo || undefined, lender: filter.lender || undefined });

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const k = d.kpis || {};
  const lenderApis = d.lender_apis || [];
  const thirdParty = d.third_party || [];
  const daily = d.daily_trend || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">API Monitoring</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Live lender call health from <code>rapidmoney_lender_response_calls_table</code> + gateway &amp; KYC signals ({d.from} to {d.to}
            {d.clamped_to_31d ? " · clamped to max 31d" : ""})
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* No Channel Partner control: integration health is per lender API, not per partner. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/ops/api"]} />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Lender APIs monitored" value={k.apis_monitored ?? 0} theme="blue" icon={Activity}
          subtitle={`${k.lenders_count ?? 0} lenders · ${k.ok_count ?? 0} OK`} />
        <KPICard label="Down APIs" value={k.down_count ?? 0} theme={(k.down_count || 0) > 0 ? "red" : "green"} icon={AlertOctagon}
          sub="No recent success & failing now" />
        <KPICard label="Degraded APIs" value={k.degraded_count ?? 0} theme={(k.degraded_count || 0) > 0 ? "amber" : "green"} icon={AlertTriangle}
          sub="Under 80% success, 15 points below normal, or over 5% server errors" />
        <KPICard label="Calls in period" value={formatIndian(k.total_calls)} theme="green" icon={PhoneCall}
          subtitle={`${fmtPct(k.success_rate_pct)} success · 4xx: ${formatIndian(k.e4_total)} · 5xx: ${formatIndian(k.e5_total)}`} />
      </div>

      {/* Daily Trend */}
      <ChartCard title="Daily lender API call volume & success rate" subtitle="Succeeded vs failed calls per day">
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={daily}>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="date" {...AXIS} />
            <YAxis yAxisId="cnt" {...AXIS} tickFormatter={(v) => formatIndian(v)} />
            <YAxis yAxisId="pct" orientation="right" {...AXIS} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend itemSorter={null} />
            <Bar yAxisId="cnt" dataKey="ok" name="Success Calls" stackId="a" fill={RPM.disbursals} />
            <Bar yAxisId="cnt" dataKey="fail" name="Failed Calls" stackId="a" fill={RPM.rejected} radius={[4, 4, 0, 0]} />
            <Line yAxisId="pct" type="monotone" dataKey="success_pct" name="Success %" stroke={RPM.amount} strokeWidth={2.5} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Lender APIs Table */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <SectionHeader icon={Activity} title="Lender API endpoints (compared against 7-day normal)" />
        <table className="w-full text-xs text-right border-collapse mt-2">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Lender</th>
              <th className="py-2 px-3 text-left">API Endpoint</th>
              <th className="py-2 px-2 text-center">Status</th>
              <th className="py-2 px-2">Calls</th>
              <th className="py-2 px-2">Success %</th>
              <th className="py-2 px-2">7d Normal %</th>
              <th className="py-2 px-2">4xx</th>
              <th className="py-2 px-2">5xx</th>
              <th className="py-2 px-2 text-left">Last Call (IST)</th>
              <th className="py-2 px-2 text-left">Last Failure</th>
            </tr>
          </thead>
          <tbody>
            {lenderApis.map((r, i) => (
              <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 px-3 text-left font-semibold">{r.lender}</td>
                <td className="py-2 px-3 text-left font-mono text-gray-700">{r.api_name}</td>
                <td className="py-2 px-2 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[r.status] || STATUS_BADGE.OK}`}>
                    {r.status}
                  </span>
                </td>
                <td className="py-2 px-2">{formatIndian(r.calls)}</td>
                <td className="py-2 px-2 font-bold">{fmtPct(r.success_pct)}</td>
                <td className="py-2 px-2 text-gray-500">{fmtPct(r.baseline_7d_pct)}</td>
                <td className="py-2 px-2 text-amber-700">{formatIndian(r.e4)}</td>
                <td className="py-2 px-2 text-red-700">{formatIndian(r.e5)}</td>
                <td className="py-2 px-2 text-left text-gray-500">{r.last_call || "—"}</td>
                <td className="py-2 px-2 text-left text-gray-500">{r.last_fail || "—"}</td>
              </tr>
            ))}
            {!lenderApis.length && (
              <tr><td colSpan={10} className="py-8 text-center text-gray-400">No lender API calls recorded in this range.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <CallFailuresTable lender={filter.lender} />

      {/* Third-Party & Gateway Signals */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <SectionHeader icon={CheckCircle2} title="Third-party & payment gateway signals" />
        <table className="w-full text-xs text-right border-collapse mt-2">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Service</th>
              <th className="py-2 px-2 text-left">Category</th>
              <th className="py-2 px-2 text-center">Status</th>
              <th className="py-2 px-2">Volume</th>
              <th className="py-2 px-2">Success / Pass %</th>
              <th className="py-2 px-2 text-left">Last Event</th>
              <th className="py-2 px-3 text-left">How measured</th>
            </tr>
          </thead>
          <tbody>
            {thirdParty.map((t) => (
              <tr key={t.api} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-2 px-3 text-left font-semibold">{t.api}</td>
                <td className="py-2 px-2 text-left text-gray-500">{t.category}</td>
                <td className="py-2 px-2 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[t.status] || STATUS_BADGE.OK}`}>
                    {t.status}
                  </span>
                </td>
                <td className="py-2 px-2">{formatIndian(t.calls)}</td>
                <td className="py-2 px-2 font-bold">{fmtPct(t.success_pct)}</td>
                <td className="py-2 px-2 text-left text-gray-500">{t.last_event || "—"}</td>
                <td className="py-2 px-3 text-left text-gray-500">{t.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
