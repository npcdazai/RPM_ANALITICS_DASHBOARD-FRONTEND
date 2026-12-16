import { useState } from "react";
import {
  Activity, BarChart3, CheckCircle2, IndianRupee, Receipt, Sliders, Users,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from "recharts";
import { fmtCompact, formatCurrency, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmFilters, useRpmForecast } from "@/features/rpm/api";

export default function RpmForecastPage() {
  const filtersQ = useRpmFilters();
  const [lender, setLender] = useState("");
  const [horizon, setHorizon] = useState(14);
  const [supplyAdj, setSupplyAdj] = useState(0);
  const [priceAdj, setPriceAdj] = useState(0);

  const q = useRpmForecast({
    lender: lender || undefined,
    horizon,
    supply_adj: supplyAdj,
    price_adj: priceAdj,
  });

  if (q.isPending) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const s = d.summary || {};
  const a = d.assumptions || {};
  const daily = d.daily || [];
  const scenarios = d.scenarios || [];
  const topSources = d.top_sources || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Forecast &amp; Planning</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Projects workflow supply, Assessment Fees, Disbursals &amp; Contribution using 56-day weekday baselines, empirical Start→AF→Disbursal lag curves, and the live open pipeline
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      {/* Simulation Controls */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-gray-600">Horizon:</span>
          {[7, 14, 30].map((h) => (
            <button key={h} type="button" onClick={() => setHorizon(h)}
              className={`px-3 py-1 rounded-lg font-semibold ${horizon === h ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
              {h} days
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 font-medium text-gray-600">
          Lender:
          <select value={lender} onChange={(e) => setLender(e.target.value)}
            className="border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold bg-white">
            <option value="">All lenders</option>
            {(filtersQ.data?.lenders || []).map((ln) => <option key={ln} value={ln}>{ln}</option>)}
          </select>
        </label>

        <label className="flex items-center gap-2 font-medium text-gray-600">
          <Sliders className="w-3.5 h-3.5 text-primary-600" />
          Lead supply adj: <b>{supplyAdj > 0 ? `+${supplyAdj}` : supplyAdj}%</b>
          <input type="range" min={-50} max={50} step={5} value={supplyAdj} onChange={(e) => setSupplyAdj(Number(e.target.value))} className="w-28 accent-primary-600" />
        </label>

        <label className="flex items-center gap-2 font-medium text-gray-600">
          AF price adj: <b>{priceAdj > 0 ? `+${priceAdj}` : priceAdj}%</b>
          <input type="range" min={-50} max={50} step={5} value={priceAdj} onChange={(e) => setPriceAdj(Number(e.target.value))} className="w-28 accent-primary-600" />
        </label>
      </div>

      {/* Headline Projected KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard label={`Expected leads (${horizon}d)`} value={formatIndian(s.leads)} theme="blue" icon={Users}
          sub={`Active pipeline: ${formatIndian(a.pipeline_pre_af)} pre-AF · ${formatIndian(a.pipeline_post_af)} post-AF`} />
        <KPICard label="Expected AF payments" value={formatIndian(s.af_total)} theme="teal" icon={Receipt}
          sub={`Includes ${formatIndian(s.af_from_pipeline)} from unpaid pipeline (${a.learned_af_rate_pct}% lag conv.)`} />
        <KPICard label="Expected AF net ₹" value={fmtCompact(s.af_net_amt)} theme="green" icon={IndianRupee}
          sub={`Avg gross AF ₹${a.avg_af_gross} (ex-GST)`} />
        <KPICard label="Expected disbursals" value={formatIndian(s.disbursed)} theme="green" icon={CheckCircle2}
          sub={`Principal ${fmtCompact(s.principal)} (Avg ₹${formatIndian(Math.round(a.avg_ticket || 0))})`} />
        <KPICard label="Expected contribution" value={fmtCompact(s.contribution)} theme="amber" icon={BarChart3}
          sub={`Commission ${fmtCompact(s.commission_net)} − Partner AF ${fmtCompact(s.partner_share)}`} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title={`Daily funnel forecast (next ${horizon} days)`} subtitle="Projected workflows, AF payments (new + pipeline), and disbursals">
          <ResponsiveContainer width="100%" height={290}>
            <ComposedChart data={daily}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="label" {...AXIS} />
              <YAxis yAxisId="left" {...AXIS} />
              <YAxis yAxisId="right" orientation="right" {...AXIS} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend />
              <Bar yAxisId="left" dataKey="af_new" name="AF from new leads" stackId="af" fill={RPM.applications} />
              <Bar yAxisId="left" dataKey="af_pipeline" name="AF from existing pipeline" stackId="af" fill={RPM.amount} radius={[4, 4, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="disbursed" name="Disbursals" stroke={RPM.disbursals} strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={`Expected revenue & contribution (${horizon} days)`} subtitle="Daily net AF, net commission, and contribution before fixed OpEx">
          <ResponsiveContainer width="100%" height={290}>
            <ComposedChart data={daily}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="label" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={(v) => fmtCompact(v)} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => formatCurrency(v)} />
              <Legend />
              <Bar dataKey="af_net_amt" name="AF Net ₹" stackId="m" fill={RPM.applications} />
              <Bar dataKey="commission_net" name="Commission Net ₹" stackId="m" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="contribution" name="Contribution" stroke={RPM.amount} strokeWidth={2.5} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Scenarios & Source Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
          <SectionHeader icon={Activity} title="Volume sensitivity scenarios" />
          <table className="w-full text-xs text-right border-collapse mt-2">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-3 text-left">Scenario</th>
                <th className="py-2 px-2">Leads</th>
                <th className="py-2 px-2">AF Payments</th>
                <th className="py-2 px-2">AF Net ₹</th>
                <th className="py-2 px-2">Disbursals</th>
                <th className="py-2 px-2">Principal</th>
                <th className="py-2 px-2">Contribution</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((sc) => (
                <tr key={sc.scenario} className={`border-b border-gray-100 ${sc.multiplier === 1 ? "bg-primary-50/60 font-bold" : ""}`}>
                  <td className="py-2 px-3 text-left">{sc.scenario}</td>
                  <td className="py-2 px-2">{formatIndian(sc.leads)}</td>
                  <td className="py-2 px-2">{formatIndian(sc.af_payments)}</td>
                  <td className="py-2 px-2">{formatCurrency(sc.af_net_amt)}</td>
                  <td className="py-2 px-2">{formatIndian(sc.disbursed)}</td>
                  <td className="py-2 px-2">{formatCurrency(sc.principal)}</td>
                  <td className="py-2 px-2 text-primary-700">{formatCurrency(sc.contribution)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
          <SectionHeader icon={Users} title="Projected lead volume by source" />
          <table className="w-full text-xs text-right border-collapse mt-2">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
                <th className="py-2 px-3 text-left">Source</th>
                <th className="py-2 px-2">Expected Leads ({horizon}d)</th>
                <th className="py-2 px-2">Avg Leads / Day</th>
              </tr>
            </thead>
            <tbody>
              {topSources.map((src) => (
                <tr key={src.source} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-2 px-3 text-left font-medium">{src.source}</td>
                  <td className="py-2 px-2 font-semibold">{formatIndian(Math.round(src.expected_leads))}</td>
                  <td className="py-2 px-2 text-gray-600">{src.avg_per_day}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Forecast Schedule */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm overflow-x-auto">
        <h3 className="text-sm font-bold text-gray-800 mb-3">Daily forecast schedule</h3>
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="border-b border-gray-200 text-[11px] uppercase text-gray-500">
              <th className="py-2 px-3 text-left">Date</th>
              <th className="py-2 px-2">Leads</th>
              <th className="py-2 px-2">AF (New)</th>
              <th className="py-2 px-2">AF (Pipeline)</th>
              <th className="py-2 px-2">AF Total</th>
              <th className="py-2 px-2">AF Net ₹</th>
              <th className="py-2 px-2">Disbursals</th>
              <th className="py-2 px-2">Principal ₹</th>
              <th className="py-2 px-2">Commission Net ₹</th>
              <th className="py-2 px-2">Contribution ₹</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((r) => (
              <tr key={r.date} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-1.5 px-3 text-left font-medium">{r.label}</td>
                <td className="py-1.5 px-2">{formatIndian(Math.round(r.leads))}</td>
                <td className="py-1.5 px-2">{r.af_new}</td>
                <td className="py-1.5 px-2 text-amber-700">{r.af_pipeline}</td>
                <td className="py-1.5 px-2 font-semibold">{r.af_total}</td>
                <td className="py-1.5 px-2">{formatCurrency(r.af_net_amt)}</td>
                <td className="py-1.5 px-2 font-semibold text-primary-700">{r.disbursed}</td>
                <td className="py-1.5 px-2">{formatCurrency(r.principal)}</td>
                <td className="py-1.5 px-2">{formatCurrency(r.commission_net)}</td>
                <td className="py-1.5 px-2 font-bold">{formatCurrency(r.contribution)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
