import { useState } from "react";
import { Building2, Banknote, GitCompare, Plug, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell, LabelList,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmBiLenderCompare, useRpmLenderScorecard, useRpmLenderTrend, useRpmRejectionReasons,
} from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

/* Stacked lender colours: the brand ramp, darkest for the biggest book. */
const LENDER_COLOUR = ["#258A20", "#7DC400", "#A8D96C", "#D3E8A8"];

/** A rate cell that turns red past a threshold, so a bad number is visible. */
function Rate({ value, warnAbove, suffix = "%" }) {
  if (value === null || value === undefined) return <span className="text-gray-400">—</span>;
  const bad = warnAbove !== undefined && value > warnAbove;
  return <span className={bad ? "font-semibold text-red-700" : ""}>{value}{suffix}</span>;
}

/* Why one lender refused: /rejections/reasons narrowed to that lender (the
   scorecard and compare endpoints carry no reasons). Same dates and channel. */
function LenderReasons({ lender, filter }) {
  const q = useRpmRejectionReasons({ dateFrom: filter.dateFrom, dateTo: filter.dateTo, channel: filter.channel, lender });
  return (
    <ClassTable title={lender} subtitle="Top refusal reasons (lender sync error, first 60 characters)"
      columns={[
        { key: "reason", label: "Reason", fmt: "text" },
        { key: "n", label: "Rejections", fmt: "int", share: true, shareLabel: "% of shown" },
      ]}
      rows={q.isPending ? null : q.data || []} loading={q.isPending} error={q.error}
      rowKey={(r) => r.reason} empty="No lender rejections in these dates."
      filename={`rpm_rejection_reasons_${lender.replace(/\W+/g, "_")}.xlsx`} />
  );
}

export default function RpmLendersPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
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
      </div>

      <RpmFilterBar f={rpmF}

        endpoints={["/rpm/bi/lenders/compare", "/rpm/lenders/scorecard", "/rpm/lenders/trend"]} />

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
                 subtitle={bestCollect ? `${short(bestCollect.lender)} · of paid EMIs, on time` : "—"} />
      </div>

      <SectionHeader icon={Building2} title="Scorecard" />
      <ClassTable title="Lender comparison"
        subtitle="Applications by application date, loans and amounts by payout date"
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "applications", label: "Apps", fmt: "int", group: "Funnel" },
          { key: "approved", label: "Approved", fmt: "int", group: "Funnel", pctOf: "applications", pctLabel: "Appr %", hint: "Applications the lender did not reject" },
          { key: "disbursed", label: "Disbursed", fmt: "int", group: "Funnel", pctOf: "applications", pctLabel: "Disb %" },
          { key: "rejection_pct", label: "Rej %", fmt: "pct", group: "Funnel", total: "none", render: (r) => <Rate value={r.rejection_pct} warnAbove={10} /> },
          { key: "gross_amount", label: "Amount", fmt: "lakh", group: "Money" },
          { key: "avg_ticket", label: "Avg ticket", fmt: "rupee", group: "Money",
            total: (_rows, t) => (t.disbursed ? t.gross_amount / t.disbursed : null) },
          { key: "sync_error_pct", label: "Sync err %", fmt: "pct", group: "Integration & collections", total: "none", render: (r) => <Rate value={r.sync_error_pct} warnAbove={8} /> },
          { key: "on_time_pct", label: "On time, % of paid EMIs", hint: "Only EMIs already paid. For all loans due, see Who pays on time.", fmt: "pct", group: "Integration & collections", total: "none" },
        ]}
        rows={rows?.map((r) => ({ ...r, approved: r.applications - r.rejected }))} rowKey={(r) => r.lender} loading={score.isPending} error={score.error} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <ChartCard title="Conversion by lender" subtitle="Applications routed vs funded">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={rows} margin={{ top: 20, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="lender" tickFormatter={short} {...AXIS} />
              <YAxis {...AXIS} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), n]}
                       labelFormatter={short} />
              <Legend itemSorter={null} />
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

      <SectionHeader icon={Building2} title="Why each lender rejects" />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {names.map((n) => <LenderReasons key={n} lender={n} filter={filter} />)}
      </div>

      <SectionHeader icon={TrendingUp} title="Daily Disbursals by Lender" />
      <ChartCard title="Volume share" subtitle={`${trendRows.length} days`}>
        <ResponsiveContainer width="100%" height={340}>
          <BarChart data={trendRows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [formatIndian(v), short(n)]} />
            <Legend itemSorter={null} formatter={short} />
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

        <ClassTable
          columns={[
            { key: "lender", label: "Lender", fmt: "text" },
            { key: "push_attempts", label: "Push Attempts", fmt: "int" },
            { key: "unique_apps_pushed", label: "Apps Pushed", fmt: "int" },
            { key: "integ_approval_pct", label: "Integ Appr %", fmt: "pct", total: "none" },
            { key: "avg_approved_amt", label: "Avg Appr Limit", fmt: "rupee", total: "none" },
            { key: "disbursed", label: "Disbursed", fmt: "int" },
            { key: "gross", label: "Gross", fmt: "lakh" },
            { key: "net", label: "Net", fmt: "lakh" },
            { key: "open_book", label: "Open Book", fmt: "lakh" },
            { key: "npa_pct", label: "NPA % (75+ days)", fmt: "pct", total: "none", render: (c) => <Rate value={c.npa_pct} warnAbove={15} /> },
            { key: "api_success_pct", label: "API Success %", fmt: "pct", total: "none" },
            { key: "api_4xx", label: "4xx", fmt: "int" },
            { key: "api_5xx", label: "5xx", fmt: "int", render: (c) => (
              <span className={c.api_5xx > 0 ? "text-red-700 font-bold" : ""}>{formatIndian(c.api_5xx)}</span>) },
          ]}
          rows={compRows} rowKey={(c) => c.lender} loading={comp.isPending} error={comp.error} />
      </ChartCard>
    </div>
  );
}
