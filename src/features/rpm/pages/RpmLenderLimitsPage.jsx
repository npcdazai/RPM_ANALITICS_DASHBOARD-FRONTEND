import { Gauge, AlertTriangle, Banknote, Settings } from "lucide-react";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { useRpmLenderLimits } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

/* How much of each lender's agreed limit is left.

   The limit is a commercial arrangement, not something RapidMoney's database
   records, so it is configured in the commercial rules and compared here
   against money actually disbursed. A lender with no limit set is shown as
   "not set" rather than as 0% used or as breached -- an unconfigured lender
   is a gap in the rules, and dressing it up as a number invites someone to
   act on a limit nobody agreed. */

const bar = (pct) => {
  if (pct == null) return "bg-gray-200";
  if (pct >= 100) return "bg-red-500";
  if (pct >= 85) return "bg-amber-500";
  return "bg-primary-500";
};

export default function RpmLenderLimitsPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const q = useRpmLenderLimits(filter);

  if (q.isPending && !q.data) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const d = q.data || {};
  const rows = d.rows || [];
  const anyConfigured = (d.configured_count || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader title="Lender limits"
                       subtitle="How much of each lender's limit is left for disbursal" />
        <LiveBadge />
      </div>

      {/* Lender is deliberately absent: this page is the comparison. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/lending/limits"]} />

      {!anyConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Settings className="w-5 h-5 text-amber-600 mt-px shrink-0" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">No limits configured yet.</p>
            <p className="mt-0.5 text-amber-800">
              Disbursal is shown below, but there is nothing to measure it against. Set a limit per
              lender under <strong>Records → Commercial rules</strong> (<code>lender_limits</code>)
              and this page starts reporting headroom and utilisation.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Total Limit" value={d.total_limit ? fmtCompact(d.total_limit) : "Not set"}
                 theme="blue" icon={Gauge}
                 subtitle={`${d.configured_count ?? 0} of ${rows.length} lenders configured`} />
        <KPICard label="Disbursed" value={fmtCompact(d.total_used)} theme="navy" icon={Banknote}
                 subtitle="completed, in this period" />
        <KPICard label="Headroom" value={d.total_headroom != null ? fmtCompact(d.total_headroom) : "—"}
                 theme="green" icon={Gauge}
                 subtitle={d.utilisation_pct != null ? `${d.utilisation_pct}% of limit used` : "set a limit to see this"} />
        <KPICard label="Over Limit" value={formatIndian(d.breached_count ?? 0)}
                 theme={d.breached_count ? "red" : "light-blue"} icon={AlertTriangle}
                 subtitle={d.breached_count ? "lender(s) past their ceiling" : "none past their ceiling"} />
      </div>

      <ClassTable title="By lender" subtitle={`${rows.length} lenders · most utilised first`}
        columns={[
          { key: "lender", label: "Lender", fmt: "text", render: (r) => (
            <>
              {r.lender}
              {r.breached && (
                <span className="ml-2 px-2 py-0.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold">over</span>
              )}
            </>
          ) },
          { key: "limit", label: "Limit", fmt: "lakh",
            render: (r) => (r.limit != null ? fmtCompact(r.limit) : <span className="text-gray-400">not set</span>) },
          { key: "disbursals", label: "Disbursals", fmt: "int" },
          { key: "used", label: "Disbursed", fmt: "lakh" },
          { key: "headroom", label: "Headroom", fmt: "lakh", render: (r) => (r.headroom != null
            ? <span className={r.headroom < 0 ? "text-red-600 font-semibold" : ""}>{fmtCompact(r.headroom)}</span>
            : <span className="text-gray-400">—</span>) },
          { key: "utilisation_pct", label: "Utilisation", fmt: "pct", align: "left",
            total: (rs) => {
              const lim = rs.filter((r) => r.limit != null);
              const l = lim.reduce((a, r) => a + Number(r.limit || 0), 0);
              return l ? (100 * lim.reduce((a, r) => a + Number(r.used || 0), 0)) / l : null;
            },
            render: (r) => (r.utilisation_pct == null ? (
              <span className="text-gray-400 text-xs">no limit set</span>
            ) : (
              <div className="flex items-center gap-2 w-48">
                <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div className={`h-full ${bar(r.utilisation_pct)}`} style={{ width: `${Math.min(100, r.utilisation_pct)}%` }} />
                </div>
                <span className="text-xs tabular-nums w-12 text-right">{r.utilisation_pct}%</span>
              </div>
            )) },
        ]}
        rows={rows} rowKey={(r) => r.lender} loading={q.isPending} error={q.error}
        empty="No disbursal in this period, and no limits configured." />

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          Limits come from the commercial rules
          {d.rules_version ? ` (version ${d.rules_version})` : ""}, not from RapidMoney&apos;s
          database — no system records what a lender has agreed to fund, so this page is only as
          current as the last rules update. Disbursed is gross completed disbursal in the selected
          period, counted on <code className="mx-1">disbursed_at</code>, so it matches the
          Disbursals page. A lender with a limit but nothing drawn still appears: nothing drawn is
          a fact about the lender, not a missing row.
        </p>
      </ChartCard>
    </div>
  );
}
