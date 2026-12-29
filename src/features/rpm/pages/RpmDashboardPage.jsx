import {
  Users, RefreshCw, Clock,
} from "lucide-react";
import { formatIndian, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import FlowStrip from "@/features/rpm/components/FlowStrip";
import SectionHeader from "@/components/SectionHeader";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import RpmHourlyCompare from "@/features/rpm/components/RpmHourlyCompare";
import LivePaceStrip from "@/features/rpm/components/LivePaceStrip";
import { daysBefore, isoToday } from "@/features/rpm/lib/dates";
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
  const su = d.signups || {}, fs = d.fees_split || {};
  const rp = d.repayments || {}, rfd = d.rfd || {};
  const pr = d.profiles || {};
  const sent = sentQ.data?.today;
  const row = Object.fromEntries((breakdown.data || []).map((r) => [r.metric, r]));
  const web = row["Fees Paid"], paid = row.Disbursals;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Live today</h1>
        <LiveBadge lastUpdated={snap.lastUpdated} onRefresh={snap.refetch} />
      </div>

      <FlowStrip filter={{ dateFrom: isoToday(), dateTo: isoToday() }}
        prev={{ dateFrom: daysBefore(isoToday(), 1), dateTo: daysBefore(isoToday(), 1) }} prevLabel="Yesterday, full day"
        extra={{
          af_paid: web?.app != null ? [`Web ${formatIndian(web.web)} \u00b7 App ${formatIndian(web.app)}`] : [],
          disbursed: [paid?.net != null ? `Net to customers ${fmtCompact(paid.net)}` : null, sent ? `Accepted by lender today: ${formatIndian(sent.sent)} \u00b7 ${fmtCompact(sent.amount)}` : null],
        }} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <KPICard eyebrow="Fees" label="AF paid: first time / again"
                 value={`${formatIndian(fs.first)} / ${formatIndian(fs.repeat)}`}
                 theme="light-blue" icon={Users}
                 meta={`Total: ${fmtCompact(fs.first_amount)} / ${fmtCompact(fs.repeat_amount)}`}
                 subtitle={`Yesterday: ${fmtCompact(fs.yesterday_first_amount)} / ${fmtCompact(fs.yesterday_repeat_amount)}`}
                 badge={`${fs.repeat_share_pct ?? 0}% repeat share`} />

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
          <strong>Disbursed</strong> counts loans that already have a disbursal date. Lenders accept
          payouts all day, but that date usually reaches the database later the same day or the next, so{" "}
          <strong>Accepted by lender today</strong> is the live figure.
        </p>
      )}

      <SectionHeader title="Live hourly" />
      <RpmHourlyCompare />

      <SectionHeader title="Pace against yesterday" />
      <LivePaceStrip />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          ["TODAY PROFILE SUBMITTED", formatIndian(pr.today), `Yesterday: ${formatIndian(pr.yesterday)}`, "text-blue-600"],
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
