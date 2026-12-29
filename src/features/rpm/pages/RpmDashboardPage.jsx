import {
  UserPlus, IndianRupee, Users, Banknote, RefreshCw, Clock,
} from "lucide-react";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import RpmHourlyCompare from "@/features/rpm/components/RpmHourlyCompare";
import LivePaceStrip from "@/features/rpm/components/LivePaceStrip";
import {
  useRpmSentToLender, useRpmTodaySnapshot, useRpmTodayBreakdown,
} from "@/features/rpm/api";

/* The live day. Deliberately has no date filter: the page IS today, and a
   date control would turn it into a worse copy of the period pages. Every
   figure carries yesterday beside it, because a count alone cannot tell you
   whether the day is going well. */

export default function RpmDashboardPage() {
  const snap = useRpmTodaySnapshot();
  const breakdown = useRpmTodayBreakdown();
  const sentQ = useRpmSentToLender();

  if (snap.isPending && !snap.data) return <LoadingSpinner />;
  if (snap.isError && !snap.data) return <ErrorState error={snap.error} onRetry={snap.refetch} />;

  const d = snap.data || {};
  const su = d.signups || {}, fe = d.fees || {}, fs = d.fees_split || {};
  const di = d.disbursals || {}, rp = d.repayments || {}, rfd = d.rfd || {};
  const pr = d.profiles || {};
  const sent = sentQ.data?.today;
  const rows = breakdown.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Dashboard</h1>
        <LiveBadge lastUpdated={snap.lastUpdated} onRefresh={snap.refetch} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <KPICard eyebrow="Sign ups" label="Today Sign Ups" value={formatIndian(su.today)}
                 theme="purple" icon={UserPlus}
                 subtitle={`Yesterday: ${formatIndian(su.yesterday)}${su.as_of ? ` \u00b7 as of ${su.as_of}` : ""}`} />

        <KPICard eyebrow="Fees" label="Today Fees" value={formatIndian(fe.today)}
                 theme="amber" icon={IndianRupee}
                 subtitle={[`Yesterday: ${formatIndian(fe.yesterday)}`,
                            `${fmtCompact(fe.today_amount)} | Yest: ${fmtCompact(fe.yesterday_amount)}`]} />

        <KPICard eyebrow="Fees Split" label="First-time / Repeat"
                 value={`${formatIndian(fs.first)} / ${formatIndian(fs.repeat)}`}
                 theme="light-blue" icon={Users}
                 meta={`Total: ${fmtCompact(fs.first_amount)} / ${fmtCompact(fs.repeat_amount)}`}
                 subtitle={`Yesterday: ${fmtCompact(fs.yesterday_first_amount)} / ${fmtCompact(fs.yesterday_repeat_amount)}`}
                 badge={`${fs.repeat_share_pct ?? 0}% repeat share`} />

        <KPICard eyebrow="Disbursement" label="Disbursed today" value={formatIndian(di.today)}
                 theme="red" icon={Banknote}
                 meta={sent ? `Accepted by lender today: ${formatIndian(sent.sent)} · ${fmtCompact(sent.amount)}`
                   : `Total: ${fmtCompact(di.today_amount)}`}
                 subtitle={`Yesterday: ${formatIndian(di.yesterday)} | ${fmtCompact(di.yesterday_amount)}`} />

        <KPICard eyebrow="Repayments" label="Today Repayments" value={formatIndian(rp.today)}
                 theme="navy" icon={RefreshCw}
                 subtitle={[`Yesterday: ${formatIndian(rp.yesterday)}`,
                            `${fmtCompact(rp.today_amount)} | Yest: ${fmtCompact(rp.yesterday_amount)}`]} />

        {/* Ready for disbursement is the ACTIONABLE queue -- applied within
            seven days and still ready. More than half of everything sitting
            in that state is 90+ days old and will not disburse; headlining it
            would read as crores about to leave the door. The stale tail is
            shown underneath rather than hidden, because a backlog frozen in a
            "ready" state is worth chasing. */}
        <KPICard eyebrow="RFD" label="Ready for Disbursement" value={formatIndian(rfd.queued)}
                 theme="sunset" icon={Clock}
                 subtitle={[`${fmtCompact(rfd.queued_amount)} queued \u00b7 last ${rfd.window_days ?? 14} days`,
                            rfd.stale ? `${formatIndian(rfd.stale)} stale (90+ days, ${fmtCompact(rfd.stale_amount)})` : null]}
                 badge={rfd.all_queued ? `${formatIndian(rfd.all_queued)} in state overall` : null} />
      </div>

      {sent?.sent > 0 && (
        <p className="text-xs text-gray-500">
          <strong>Disbursed today</strong> counts loans that already have a disbursal date. Lenders accept
          payouts all day, but that date usually reaches the database later the same day or the next, so{" "}
          <strong>Accepted by lender today</strong> is the live figure.
        </p>
      )}

      <ChartCard title="Today's Breakdown" subtitle="All = Web + App, where the platform is recorded">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">METRIC</th>
                <th className="py-2 pr-4 font-medium text-right">ALL</th>
                <th className="py-2 pr-4 font-medium text-right">AMOUNT</th>
                <th className="py-2 pr-4 font-medium text-right text-blue-600">WEB</th>
                <th className="py-2 pr-4 font-medium text-right text-primary-600">APP</th>
                <th className="py-2 pr-4 font-medium text-right">APP %</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.metric} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium text-gray-800">{r.metric}</td>
                  <td className="py-2 pr-4 text-right font-semibold">{formatIndian(r.all)}</td>
                  {/* A count of disbursals without the rupees answers half
                      the question; net is shown where it differs from gross. */}
                  <td className="py-2 pr-4 text-right">
                    {r.amount != null ? fmtCompact(r.amount) : <span className="text-gray-300">—</span>}
                    {r.net != null && r.net !== r.amount && (
                      <span className="block text-[11px] text-gray-500">net {fmtCompact(r.net)}</span>
                    )}
                  </td>
                  {/* A metric with no platform column says so, rather than
                      filing everything under web and reading as "the app
                      brings in nobody". */}
                  {r.web == null ? (
                    <td colSpan={3} className="py-2 pr-4 text-right text-xs text-gray-400 italic">
                      {r.note}
                    </td>
                  ) : (
                    <>
                      <td className="py-2 pr-4 text-right text-blue-600">{formatIndian(r.web)}</td>
                      <td className="py-2 pr-4 text-right text-primary-600">{formatIndian(r.app)}</td>
                      <td className="py-2 pr-4 text-right">{r.app_pct ?? 0}%</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionHeader title="Live hourly" />
      <RpmHourlyCompare />

      <SectionHeader title="Pace against yesterday" />
      <LivePaceStrip />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          ["TODAY SIGN UPS", formatIndian(su.today), `Yesterday: ${formatIndian(su.yesterday)}`, "text-primary-600"],
          ["TODAY PROFILE SUBMITTED", formatIndian(pr.today), `Yesterday: ${formatIndian(pr.yesterday)}`, "text-blue-600"],
          ["TODAY FEES", formatIndian(fe.today), `Yesterday: ${formatIndian(fe.yesterday)}`, "text-amber-600"],
          ["TOTAL SIGN UPS", formatIndian(su.all_time), "All time registrations", "text-violet-600"],
        ].map(([label, value, sub, tone]) => (
          <div key={label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold tracking-wide text-gray-500">{label}</p>
            <p className={`text-3xl font-bold mt-1 ${tone}`}>{value}</p>
            <p className="text-xs text-gray-500 mt-1">{sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
