import { Handshake, Percent, IndianRupee, Wallet, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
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
import { useRpmPartnerSummary, useRpmPartnerDaily, useRpmPartnerPayouts } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import ClassTable from "@/features/rpm/components/ClassTable";

/* Channel partners: who sources business, and what it is worth.

   The table is ordered by fees brought in, but the column that matters is
   AF -> disbursal. Volume and quality come apart sharply here -- a partner
   can be the largest by fees and among the weakest by conversion -- so both
   are shown side by side rather than ranking on either alone. */

const conversionTone = (pct) => {
  if (pct == null) return "text-gray-400";
  if (pct >= 25) return "text-primary-800 font-semibold";
  if (pct >= 12) return "text-gray-700";
  return "text-amber-700";
};

export default function RpmPartnersPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const summary = useRpmPartnerSummary(filter);
  const daily = useRpmPartnerDaily(filter);
  const payouts = useRpmPartnerPayouts(filter);

  if (summary.isPending && !summary.data) return <LoadingSpinner />;
  if (summary.isError && !summary.data) {
    return <ErrorState error={summary.error} onRetry={summary.refetch} />;
  }

  const s = summary.data || {};
  const p = payouts.data || {};
  const rows = p.rows || [];
  const dayRows = daily.data || [];
  // 24-Dec backend: payout only on AF paid within the rule's window of the lead.
  const hasWindow = rows.some((r) => r.window_days != null) || p.total_payout_without_window != null;
  const best = [...rows].filter((r) => r.af_payments >= 50)
    .sort((a, b) => (b.af_to_disbursal_pct || 0) - (a.af_to_disbursal_pct || 0))[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader title="Channel partners"
                       subtitle="Who sources the business, and what those leads return" />
        <LiveBadge />
      </div>

      {/* No lender control: a partner is not a lender, and filtering the
          league by one would answer a different question. */}
      <RpmFilterBar f={rpmF}
        endpoints={["/rpm/partners/daily", "/rpm/partners/payouts", "/rpm/partners/summary"]} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Active Partners" value={formatIndian(s.partners)} theme="purple" icon={Handshake}
                 subtitle={best ? `best converter: ${best.partner}` : "no partner traffic"} />
        <KPICard label="Partner Share" value={`${s.partner_share_pct ?? 0}%`} theme="light-blue" icon={Percent}
                 subtitle={`${formatIndian(s.partner_af_payments)} of ${formatIndian(s.af_payments)} fees`} />
        <KPICard label="Partner Fees" value={fmtCompact(s.partner_af_amount)} theme="sunset" icon={IndianRupee}
                 subtitle={`direct ${fmtCompact(s.direct_af_amount)}`} />
        <KPICard label="Payout Due" value={fmtCompact(p.total_payout)} theme="green" icon={Wallet}
                 subtitle={p.payout_days ? `settled in ${p.payout_days} days` : "estimate from rules"} />
      </div>

      {hasWindow && p.total_payout_without_window != null && (
        <p className="rounded-xl border border-primary-100 bg-primary-50/60 px-4 py-2.5 text-xs text-primary-900">
          Payout counts only fees paid within each rule&apos;s window of the lead
          {p.windows_days?.length ? ` (${p.windows_days.join(" / ")} days)` : ""}:{" "}
          <strong>{fmtCompact(p.total_payout)}</strong> due, against{" "}
          <strong>{fmtCompact(p.total_payout_without_window)}</strong> without the window
          ({fmtCompact((p.total_payout_without_window || 0) - (p.total_payout || 0))} less).
        </p>
      )}

      {p.unset_count > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 mt-px shrink-0" />
          <p className="text-sm text-amber-900">
            <strong>{p.unset_count}</strong> partner(s) have no AF share configured and no default
            rule to fall back on. Their payout shows as <em>not set</em>, not as zero — nothing here
            says they are owed nothing. Set a share under <strong>Records → Commercial rules</strong>.
          </p>
        </div>
      )}

      <SectionHeader icon={Handshake} title="Partner vs direct" />
      <ChartCard title="Fees paid per day" subtitle="partner-sourced against RapidMoney's own traffic">
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={dayRows}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
            <XAxis dataKey="day" {...AXIS} />
            <YAxis yAxisId="l" {...AXIS} />
            <YAxis yAxisId="r" orientation="right" {...AXIS} />
            <Tooltip {...TOOLTIP_STYLE} />
            <Legend itemSorter={null} />
            <Bar yAxisId="l" dataKey="partner_af" name="Partner" stackId="a" fill={RPM.disbursals} />
            <Bar yAxisId="l" dataKey="direct_af" name="Direct" stackId="a" fill={RPM.baseline} />
            <Line yAxisId="r" type="monotone" dataKey="partner_amount" name="Partner fees ₹"
                  stroke={RPM.amount} strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Wallet} title="League" />
      <ClassTable title="By partner" subtitle={`${rows.length} partners · ordered by fees brought in. Loans here belong to these fees, whenever they were paid out; loans paid out in the dates are on the Channels tab`}
        columns={[
          { key: "partner", label: "Partner", fmt: "text" },
          { key: "af_payments", label: "AF paid", fmt: "int", group: "Fees" },
          { key: "af_amount", label: "AF amount", fmt: "lakh", group: "Fees" },
          { key: "customers", label: "Customers", fmt: "int", group: "What those customers did next" },
          { key: "repeat_pct", label: "Repeat %", fmt: "pct", group: "What those customers did next", total: "none" },
          { key: "rejected", label: "Rejected", fmt: "int", group: "What those customers did next" },
          { key: "disbursed", label: "Disbursals", fmt: "int", group: "What those customers did next" },
          { key: "af_to_disbursal_pct", label: "AF → disbursal", fmt: "pct", group: "What those customers did next", total: "none",
            render: (r) => <span className={conversionTone(r.af_to_disbursal_pct)}>{r.af_to_disbursal_pct ?? 0}%</span> },
          { key: "disb_amount", label: "Disbursed", fmt: "lakh", group: "What those customers did next" },
          { key: "avg_ticket", label: "ATS", fmt: "rupee", group: "What those customers did next", total: "none" },
          { key: "share_pct", label: "Share", fmt: "pct", group: "Payout", total: "none" },
          ...(hasWindow ? [
            { key: "window_days", label: "Window (days)", fmt: "int", group: "Payout", total: "none" },
            { key: "af_amount_in_window", label: "AF in window", fmt: "lakh", group: "Payout" },
            { key: "payout_without_window", label: "Payout w/o window", fmt: "lakh", group: "Payout" },
          ] : []),
          { key: "payout", label: "Payout", fmt: "lakh", group: "Payout",
            render: (r) => (r.payout != null ? fmtCompact(r.payout) : <span className="text-amber-600 text-xs">not set</span>) },
        ]}
        rows={rows} rowKey={(r) => r.partner} loading={summary.isPending} error={summary.error}
        empty="No partner-sourced fees in this range." />

      <ChartCard title="How this is counted" subtitle="">
        <p className="text-xs text-gray-500 leading-relaxed">
          A partner is read from <code className="mx-1">sourcing</code> on the assessment-fee
          report. That tag is per lead, shaped <code>Partner_SubId_LeadId</code>, so only the part
          before the first underscore names the partner — grouped raw it yields thousands of
          one-off values. Spellings differing only by case are merged; names differing by more
          (ValueLeaf and ValueLeafDisb) are kept apart, because nothing in the data says they are
          the same party. Disbursal follows each partner&apos;s own fee rows through
          <code className="mx-1">application_id</code>, so it is what that partner&apos;s leads
          drew. Payout applies the AF share from the commercial rules
          {p.rules_version ? ` (version ${p.rules_version})` : ""} and is an estimate of a
          liability, not a settled figure.
        </p>
      </ChartCard>
    </div>
  );
}
