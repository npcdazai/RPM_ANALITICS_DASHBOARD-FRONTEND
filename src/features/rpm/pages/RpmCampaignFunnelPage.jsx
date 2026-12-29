import { useMemo, useState } from "react";
import { CreditCard, IndianRupee, MousePointerClick, Send } from "lucide-react";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import ClassTable from "@/features/rpm/components/ClassTable";
import { RangeNote, shareColumn } from "@/features/rpm/components/CampaignParts";
import { useRpmCampaignFeed } from "@/features/rpm/api";
import { PURPOSES, buildClickers, buildFeed, clampRange, pct, shortState } from "@/features/rpm/lib/campaigns";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const FUNNEL = [
  { key: "audience", label: "Audience", fmt: "int" },
  { key: "delivered", label: "Delivered", fmt: "int", pctOf: "audience", pctLabel: "Del %" },
  { key: "read", label: "Read", fmt: "int", pctOf: "delivered", pctLabel: "Read %" },
  { key: "clicked", label: "Clicked", fmt: "int", pctOf: "delivered", pctLabel: "Click %" },
  { key: "new_signups", label: "New sign-ups", fmt: "int" },
  { key: "af", label: "Paid AF after click", fmt: "int", pctOf: "clicked", pctLabel: "AF %" },
  { key: "cost", label: "Cost", fmt: "amt" },
  { key: "cost_click", label: "₹ per click", fmt: "dec", total: (_r, t) => (t.clicked ? t.cost / t.clicked : null) },
  { key: "cost_af", label: "₹ per AF", fmt: "dec", total: (_r, t) => (t.af ? t.cost / t.af : null) },
];
const tone = (s) => (s.startsWith("Rejected") ? "bad" : s.startsWith("Disbursed") ? "good" : s.startsWith("Already") ? "flat" : "wait");
const rate = (a, b, what) => (b ? `${pct(a, b).toFixed(1)}% of ${what}` : undefined);

/* Campaign funnel, as on the QuickMoney portal: messages sent to clicks to AF,
   with the purpose filter. Totals come from the campaign feed. */
export default function RpmCampaignFunnelPage() {
  const rpmF = useRpmFilter();
  const { filter, clamped } = clampRange(rpmF.filter);
  const q = useRpmCampaignFeed(filter);
  const [purpose, setPurpose] = useState("");
  const [picked, setPicked] = useState("");
  const feed = q.data;
  const m = useMemo(() => buildFeed(feed, purpose), [feed, purpose]);
  const stageDays = (feed?.days || []).filter((x) => x.stages?.where?.length).map((x) => x.day).reverse();
  const day = stageDays.includes(picked) ? picked : stageDays[0];
  const clickers = useMemo(
    () => buildClickers(feed?.days?.find((x) => x.day === day), purpose), [feed, day, purpose]);
  const busy = q.isPending && !feed;
  const state = { loading: q.isPending, error: q.error };
  const ready = feed?.available;
  const chips = PURPOSES.map(([v, label]) => [v, label,
    (v ? v.split(",") : Object.keys(m.counts)).reduce((a, p) => a + (m.counts[p] || 0), 0)]).filter(([v, , c]) => !v || c);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Campaign funnel</h1>
          <p className="text-sm text-gray-500 mt-1">
            WhatsApp campaigns by send date: delivered, read, clicked, and AF paid after the click.
            {m.updatedAt && ` Data as of ${m.updatedAt.slice(0, 16).replace("T", " ")}.`}
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/campaigns/feed"]} responses={[feed]} />
      <RangeNote clamped={clamped} filter={filter} />

      {feed && !ready ? (
        <div className="card p-6 text-sm text-gray-600" role="status">
          {feed.reason === "read_failed"
            ? "The campaign data could not be read just now. Try again in a few minutes."
            : "Campaign message data is not connected yet. Campaign stages already works."}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Purpose">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">Purpose</span>
            {chips.map(([v, label, c]) => (
              <button key={v} type="button" aria-pressed={purpose === v} onClick={() => setPurpose(v)}
                className={`rounded-lg border px-3 py-1 text-xs font-semibold ${purpose === v
                  ? "border-primary-600 bg-primary-600 text-white" : "border-gray-200 bg-white text-gray-600 hover:bg-primary-50"}`}>
                {label} <span className="font-normal opacity-75">{c}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard label="Delivered" value={formatIndian(m.total.delivered)} loading={busy} theme="green" icon={Send}
              subtitle={rate(m.total.delivered, m.total.audience, "audience")} />
            <KPICard label="Clicked" value={formatIndian(m.total.clicked)} loading={busy} theme="blue" icon={MousePointerClick}
              subtitle={rate(m.total.clicked, m.total.delivered, "delivered")} />
            <KPICard label="Paid AF after click" value={formatIndian(m.total.af)} loading={busy} theme="purple" icon={CreditCard}
              subtitle={rate(m.total.af, m.total.clicked, "clicked")} />
            <KPICard label="Campaign cost" value={`₹${formatIndian(Math.round(m.total.cost))}`} loading={busy} theme="sunset" icon={IndianRupee}
              subtitle={m.total.cost_af ? `₹${m.total.cost_af.toFixed(1)} per AF` : undefined} />
          </div>

          {!purpose && (
            <ClassTable title="By purpose" columns={[{ key: "purpose", label: "Purpose", fmt: "text" }, { key: "campaigns", label: "Campaigns", fmt: "int" }, ...FUNNEL]}
              rows={feed && m.byPurpose} {...state} rowKey={(r) => r.purpose} empty="No campaigns in this period." />
          )}

          <ClassTable title="By campaign" subtitle="Most clicked first" maxHeight={560}
            columns={[{ key: "name", label: "Campaign", fmt: "text" }, { key: "purpose", label: "Purpose", fmt: "text" }, ...FUNNEL]}
            rows={feed && m.byCampaign} {...state} rowKey={(r) => r.key} empty="No campaigns in this period." />

          <div className="space-y-3">
            {stageDays.length > 1 && (
              <label className="flex items-center gap-2 text-sm text-gray-600">
                Clicked people of the campaigns sent on
                <select value={day} onChange={(e) => setPicked(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm font-semibold text-gray-800">
                  {stageDays.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            )}
            <ClassTable title="Where the people who clicked are now" maxHeight={560}
              subtitle={day ? `Campaigns sent on ${day}${clickers?.builtAt ? `, as of ${clickers.builtAt}` : ""}. The % is the share of that campaign's clicked people.` : undefined}
              columns={[
                { key: "name", label: "Campaign group", fmt: "text" }, { key: "purpose", label: "Purpose", fmt: "text" },
                { key: "users", label: "Clicked", fmt: "int" },
                ...(clickers?.states || []).map((s) => shareColumn(s, shortState(s), tone(s))),
              ]}
              rows={feed && (clickers?.rows || [])} {...state} rowKey={(r) => r.key} empty="No stage report for these days." />
          </div>

          {!purpose && clickers?.rejections.length > 0 && (
            <ClassTable title="Top rejection reasons" subtitle={`People who clicked campaigns sent on ${day}`} totalRow={false}
              columns={[{ key: "Rejection reason", label: "Reason", fmt: "text" }, { key: "Category", label: "Rejected by", fmt: "text" }, { key: "Rejected", label: "People", fmt: "int" }]}
              rows={clickers.rejections} rowKey={(r) => `${r.Category}|${r["Rejection reason"]}`} />
          )}

          {m.byDay.length > 1 && (
            <ClassTable title="By send date" columns={[{ key: "day", label: "Send date", fmt: "date" }, { key: "campaigns", label: "Campaigns", fmt: "int" }, ...FUNNEL]}
              rows={m.byDay} rowKey={(r) => r.day} />
          )}
        </>
      )}
    </div>
  );
}
