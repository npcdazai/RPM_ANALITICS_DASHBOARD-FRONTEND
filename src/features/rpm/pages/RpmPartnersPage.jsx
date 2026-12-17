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
  const { range, setRange, reset, selectPreset, setCustomRange, filter } = useRpmFilter();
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
      <RpmFilterBar reset={reset} range={range} setRange={setRange} selectPreset={selectPreset}
                    setCustomRange={setCustomRange} lender="" setLender={() => {}} lenders={[]} />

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
            <Legend />
            <Bar yAxisId="l" dataKey="partner_af" name="Partner" stackId="a" fill={RPM.disbursals} />
            <Bar yAxisId="l" dataKey="direct_af" name="Direct" stackId="a" fill={RPM.baseline} />
            <Line yAxisId="r" type="monotone" dataKey="partner_amount" name="Partner fees ₹"
                  stroke={RPM.amount} strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <SectionHeader icon={Wallet} title="League" />
      <ChartCard title="By partner"
                 subtitle={`${rows.length} partners · ordered by fees brought in`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">Partner</th>
                <th className="py-2 pr-4 font-medium text-right">AF paid</th>
                <th className="py-2 pr-4 font-medium text-right">AF amount</th>
                <th className="py-2 pr-4 font-medium text-right">Customers</th>
                <th className="py-2 pr-4 font-medium text-right">Disbursals</th>
                <th className="py-2 pr-4 font-medium text-right">AF → disbursal</th>
                <th className="py-2 pr-4 font-medium text-right">Disbursed</th>
                <th className="py-2 pr-4 font-medium text-right">Share</th>
                <th className="py-2 pr-4 font-medium text-right">Payout</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={9} className="py-8 text-center text-gray-400">
                  No partner-sourced fees in this range.
                </td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.partner} className="border-b border-gray-100 hover:bg-primary-50/40">
                  <td className="py-2 pr-4 max-w-[200px] truncate" title={r.partner}>{r.partner}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.af_payments)}</td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(r.af_amount)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.customers)}</td>
                  <td className="py-2 pr-4 text-right">{formatIndian(r.disbursed)}</td>
                  <td className={`py-2 pr-4 text-right ${conversionTone(r.af_to_disbursal_pct)}`}>
                    {r.af_to_disbursal_pct ?? 0}%
                  </td>
                  <td className="py-2 pr-4 text-right">{fmtCompact(r.disb_amount)}</td>
                  <td className="py-2 pr-4 text-right text-gray-500">
                    {r.share_pct != null ? `${r.share_pct}%` : "—"}
                  </td>
                  <td className="py-2 pr-4 text-right font-medium">
                    {r.payout != null ? fmtCompact(r.payout)
                      : <span className="text-amber-600 text-xs">not set</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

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
