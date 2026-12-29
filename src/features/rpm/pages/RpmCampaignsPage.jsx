import { useMemo } from "react";
import { Banknote, CreditCard, Users, XCircle } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import ClassTable from "@/features/rpm/components/ClassTable";
import { RangeNote, shareColumn } from "@/features/rpm/components/CampaignParts";
import { useRpmCampaignStages } from "@/features/rpm/api";
import { clampRange, pct } from "@/features/rpm/lib/campaigns";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const TONE = { rejected_own: "bad", rejected_lender: "bad", disbursed_after: "good", disbursed_before: "flat" };
const NAME = [
  { key: "partner", label: "Partner", fmt: "text" },
  { key: "campaign", label: "Campaign tag", fmt: "text" },
];
const share = (a, b) => (b ? `${pct(a, b).toFixed(1)}% of people` : undefined);

/* Campaign stages, as on the QuickMoney portal: a row per campaign, and how far
   the people it brought in have got. Live from the RapidMoney database. */
export default function RpmCampaignsPage() {
  const rpmF = useRpmFilter();
  const { filter, clamped } = clampRange(rpmF.filter);
  const q = useRpmCampaignStages(filter);
  const d = q.data;
  const t = d?.totals || {};
  const rows = d?.campaigns;

  const stageCols = useMemo(() => [
    ...NAME,
    { key: "medium", label: "Sent on", fmt: "text" },
    { key: "users", label: "People", fmt: "int" },
    { key: "new_users", label: "New", fmt: "int", hint: "Registered on the day they came" },
    { key: "returning", label: "Returning", fmt: "int", hint: "Already registered, brought back by the campaign" },
    ...(d?.stages || []).map((s) => shareColumn(s.key, s.label, TONE[s.key])),
    { key: "af_after", label: "Paid AF after visit", fmt: "int", pctOf: "users", pctLabel: "AF %" },
    { key: "amount", label: "Disbursed", fmt: "lakh" },
  ], [d]);

  const stepRows = useMemo(() => (rows || []).map((r) => ({
    key: r.key, partner: r.partner, campaign: r.campaign, ...r.steps,
    open: Object.values(r.steps).reduce((a, b) => a + b, 0),
  })).filter((r) => r.open), [rows]);
  const stepCols = [
    ...NAME,
    { key: "open", label: "Still open", fmt: "int" },
    ...(d?.steps || []).map((s) => shareColumn(s.key, s.label, "wait", "open")),
  ];
  const state = { loading: q.isPending, error: q.error };
  const busy = q.isPending && !d;
  const rejected = (t.rejected_own || 0) + (t.rejected_lender || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Campaign stages</h1>
          <p className="text-sm text-gray-500 mt-1">
            Everyone who came through a tagged link in the period, and where they are right now.
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/campaigns/stages"]} />
      <RangeNote clamped={clamped} filter={filter} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="People from campaigns" value={formatIndian(t.users || 0)} loading={busy} theme="green" icon={Users}
          subtitle={`${formatIndian(t.new_users || 0)} new, ${formatIndian(t.returning || 0)} returning`} />
        <KPICard label="Paid AF after visit" value={formatIndian(t.af_after || 0)} loading={busy} theme="purple" icon={CreditCard}
          subtitle={share(t.af_after, t.users)} />
        <KPICard label="Disbursed after visit" value={formatIndian(t.disbursed_after || 0)} loading={busy} theme="navy" icon={Banknote}
          subtitle={fmtCompact(t.amount || 0)} />
        <KPICard label="Rejected" value={formatIndian(rejected)} loading={busy} theme="red" icon={XCircle}
          subtitle={`${formatIndian(t.rejected_own || 0)} by RapidMoney, ${formatIndian(t.rejected_lender || 0)} by lender`} />
      </div>

      <ClassTable title="Where each campaign's people are now" subtitle="Busiest first. The % is the share of that campaign's people."
        columns={stageCols} rows={rows} {...state} rowKey={(r) => r.key} maxHeight={620}
        empty="Nobody came through a tagged link in this period." filename={`rpm_campaign_stages_${filter.dateFrom}_${filter.dateTo}.xlsx`} />

      <ClassTable title="Which step they are stuck at" subtitle="Applications still open. The % is the share of that campaign's open applications."
        columns={stepCols} rows={d ? stepRows : undefined} {...state} rowKey={(r) => r.key} maxHeight={620}
        empty="No open applications." filename={`rpm_campaign_steps_${filter.dateFrom}_${filter.dateTo}.xlsx`} />

      <ClassTable title="Top rejection reasons" subtitle="People from campaigns who were rejected"
        columns={[
          { key: "reason", label: "Reason", fmt: "text" },
          { key: "by", label: "Rejected by", fmt: "text" },
          { key: "users", label: "People", fmt: "int" },
          { key: "pct", label: "% of rejected", fmt: "pct" },
        ]}
        rows={d?.rejections} {...state} totalRow={false} rowKey={(r) => `${r.by}|${r.reason}`} empty="No rejections." />

      <p className="text-xs text-gray-500">
        Each person counts once a day, on their latest tagged visit. A new campaign visit replaces the earlier tag, so
        past days lose the people who have since come back through another campaign.
      </p>
    </div>
  );
}
