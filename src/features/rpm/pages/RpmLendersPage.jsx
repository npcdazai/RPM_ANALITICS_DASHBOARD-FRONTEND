import { useState } from "react";
import { Building2, Banknote, GitCompare, Plug, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact, formatCurrency } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmBiLenderCompare, useRpmLenderScorecard, useRpmLenderTrend } from "@/features/rpm/api";
import { useRpmFilter, PRESETS } from "@/features/rpm/filters";

/* Stacked lender colours: the brand ramp, darkest for the biggest book. */
const LENDER_COLOUR = ["#258A20", "#7DC400", "#A8D96C", "#D3E8A8"];

/** A rate cell that turns red past a threshold, so a bad number is visible. */
function Rate({ value, warnAbove, suffix = "%" }) {
  if (value === null || value === undefined) return <span className="text-gray-400">—</span>;
  const bad = warnAbove !== undefined && value > warnAbove;
  return <span className={bad ? "font-semibold text-red-700" : ""}>{value}{suffix}</span>;
}

export default function RpmLendersPage() {
  const { range, setRange, filter } = useRpmFilter();
  const [selectedLenders, setSelectedLenders] = useState([]);
  const score = useRpmLenderScorecard(filter);
  const trend = useRpmLenderTrend(filter);
  const comp = useRpmBiLenderCompare({
    dateFrom: filter.dateFrom,
    dateTo: filter.dateTo,
    lenders: selectedLenders,
  });

  if (score.isPending) return <LoadingSpinner />;
  if (score.isError && !score.data)
    return <ErrorState error={score.error} onRetry={score.refetch} />;

  const toggleCompare = (name) => {
    setSelectedLenders((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };
  const compRows = comp.data?.lenders || [];
  const apiWin = comp.data?.api_window;

  /* 'Not assigned' is an unrouted application, not a lender — it would sit in
     every comparison at zero and say nothing. */
  const rows = (score.data || []).filter(
    (r) => r.lender !== "Not assigned" && r.applications > 0);
  const trendRows = trend.data || [];
  const names = rows.map((r) => r.lender);

  const totalApps = rows.reduce((n, r) => n + r.applications, 0);
  const totalGross = rows.reduce((n, r) => n + r.gross_amount, 0);
  const worstSync = rows.reduce(
    (w, r) => (w === null || (r.sync_error_pct ?? 0) > (w.sync_error_pct ?? 0) ? r : w), null);
  const bestCollect = rows.reduce(
    (b, r) => (b === null || (r.on_time_pct ?? 0) > (b.on_time_pct ?? 0) ? r : b), null);

  const short = (n) => n.split(" ")[0];

  return (
    <div className="space-y-6">
      <h1 className="page-title">Lender Performance</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveBadge lastUpdated={score.lastUpdated} onRefresh={score.refetch} />
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map(([label, from, to]) => (
            <button
              key={label}
              onClick={() => setRange({ label, from, to })}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                range.label === label
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Lenders" value={rows.length} theme="blue" icon={Building2}
                 subtitle={`${formatIndian(totalApps)} applications routed`} />
        <KPICard label="Disbursed" value={fmtCompact(totalGross)} theme="green" icon={Banknote}
                 subtitle="across all lenders" />
        <KPICard label="Worst Integration" value={`${worstSync?.sync_error_pct ?? 0}%`}
                 theme="red" icon={Plug}
                 subtitle={worstSync ? `${short(worstSync.lender)} · sync errors` : "—"} />
        <KPICard label="Best Collections" value={`${bestCollect?.on_time_pct ?? 0}%`}
                 theme="light-blue" icon={TrendingUp}
                 subtitle={bestCollect ? `${short(bestCollect.lender)} · paid on time` : "—"} />
      </div>

      <SectionHeader icon={Building2} title="Scorecard" />
      <ChartCard title="Lender comparison"
                 subtitle="Funnel, money, integration and collections — the three live in different tables and are assembled, not joined">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Lender</th>
                <th className="py-2 pr-3 font-medium text-right">Apps</th>
                <th className="py-2 pr-3 font-medium text-right">Disbursed</th>
                <th className="py-2 pr-3 font-medium text-right">Disb %</th>
                <th className="py-2 pr-3 font-medium text-right">Rej %</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 pr-3 font-medium text-right">Avg ticket</th>
                <th className="py-2 pr-3 font-medium text-right">Sync err %</th>
                <th className="py-2 pr-3 font-medium text-right">Overdue %</th>
                <th className="py-2 pr-3 font-medium text-right">On time %</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.lender} className="border-b border-gray-100">
                  <td className="py-2 pr-4">{r.lender}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.applications)}</td>
                  <td className="py-2 pr-3 text-right">{formatIndian(r.disbursed)}</td>
                  <td className="py-2 pr-3 text-right">{r.disbursal_pct ?? 0}%</td>
                  <td className="py-2 pr-3 text-right"><Rate value={r.rejection_pct} warnAbove={10} /></td>
                  <td className="py-2 pr-3 text-right">{fmtCompact(r.gross_amount)}</td>
                  <td className="py-2 pr-3 text-right">{formatCurrency(r.avg_ticket)}</td>
                  <td className="py-2 pr-3 text-right"><Rate value={r.sync_error_pct} warnAbove={8} /></td>
                  <td className="py-2 pr-3 text-right"><Rate value={r.overdue_pct} warnAbove={10} /></td>
                  <td className="py-2 pr-3 text-right">{r.on_time_pct ?? 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Conversion by lender" subtitle="Applications routed vs funded">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={rows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="lender" tickFormatter={short} {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]}
                       labelFormatter={short} />
              <Legend />
              <Bar dataKey="applications" name="Applications" fill={RPM.applications} />
              <Bar dataKey="disbursed" name="Disbursals" fill={RPM.disbursals} radius={[4, 4, 0, 0]}>
                <LabelList dataKey="disbursal_pct" position="top" formatter={(v) => `${v}%`}
                           style={{ fontSize: 11 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Integration health"
                   subtitle="Share of KYC leads where the lender's API errored — an integration fault, not a credit call">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={rows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="lender" tickFormatter={short} {...AXIS} />
              <YAxis unit="%" {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE}
                       formatter={(v, n, p) => [`${v}% (${formatIndian(p.payload.sync_errors)} of ${formatIndian(p.payload.kyc_sent)})`, "Sync errors"]}
                       labelFormatter={short} />
              <Bar dataKey="sync_error_pct" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="sync_error_pct" position="top" formatter={(v) => `${v}%`}
                           style={{ fontSize: 11 }} />
                {rows.map((r) => (
                  <Cell key={r.lender}
                        fill={r.lender === worstSync?.lender ? RPM.rejected : RPM.amount} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Disbursals by Lender" />
      <ChartCard title="Volume share" subtitle={`${trendRows.length} days`}>
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={trendRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), short(n)]} />
            <Legend formatter={short} />
            {names.map((n, i) => (
              <Bar key={n} dataKey={n} name={n} stackId="l"
                   fill={LENDER_COLOUR[i % LENDER_COLOUR.length]} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={GitCompare} title="Side-by-Side Integration, Pricing & API Intelligence" />
      <ChartCard
        title="Full lender comparison matrix (integrations + loans + book + HTTP calls)"
        subtitle={`Toggle lenders below to compare · API calls window: ${apiWin?.from || "—"} to ${apiWin?.to || "—"}${apiWin?.clamped_to_31d ? " (clamped 31d)" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {names.map((n) => {
            const on = selectedLenders.includes(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => toggleCompare(n)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                  on ? "bg-primary-600 text-white border-primary-600" : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                }`}
              >
                {short(n)}
              </button>
            );
          })}
          {selectedLenders.length > 0 && (
            <button type="button" onClick={() => setSelectedLenders([])} className="text-xs font-semibold text-primary-700 hover:underline">
              Show all
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-3 font-semibold">Lender</th>
                <th className="py-2 pr-3 text-right font-semibold">Push Attempts</th>
                <th className="py-2 pr-3 text-right font-semibold">Apps Pushed</th>
                <th className="py-2 pr-3 text-right font-semibold">Integ Appr %</th>
                <th className="py-2 pr-3 text-right font-semibold">Avg Appr Limit</th>
                <th className="py-2 pr-3 text-right font-semibold">Disbursed</th>
                <th className="py-2 pr-3 text-right font-semibold">Gross / Net</th>
                <th className="py-2 pr-3 text-right font-semibold">Open Book</th>
                <th className="py-2 pr-3 text-right font-semibold">90+ NPA %</th>
                <th className="py-2 pr-3 text-right font-semibold">API Success %</th>
                <th className="py-2 pr-3 text-right font-semibold">4xx / 5xx</th>
              </tr>
            </thead>
            <tbody>
              {compRows.map((c) => (
                <tr key={c.lender} className="border-b border-gray-100 hover:bg-primary-50/40">
                  <td className="py-2 pr-3 font-semibold text-gray-800">{c.lender}</td>
                  <td className="py-2 pr-3 text-right font-mono">{formatIndian(c.push_attempts)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{formatIndian(c.unique_apps_pushed)}</td>
                  <td className="py-2 pr-3 text-right font-semibold">{c.integ_approval_pct ?? "—"}%</td>
                  <td className="py-2 pr-3 text-right font-mono">{c.avg_approved_amt ? formatCurrency(c.avg_approved_amt) : "—"}</td>
                  <td className="py-2 pr-3 text-right font-mono font-semibold text-primary-800">{formatIndian(c.disbursed)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{fmtCompact(c.gross)} / {fmtCompact(c.net)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{fmtCompact(c.open_book)}</td>
                  <td className="py-2 pr-3 text-right"><Rate value={c.npa_90_pct} warnAbove={15} /></td>
                  <td className="py-2 pr-3 text-right font-semibold">{c.api_success_pct ?? "—"}%</td>
                  <td className="py-2 pr-3 text-right font-mono text-gray-600">
                    {formatIndian(c.api_4xx)} / <span className={c.api_5xx > 0 ? "text-red-700 font-bold" : ""}>{formatIndian(c.api_5xx)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
