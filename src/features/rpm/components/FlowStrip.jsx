import { useState } from "react";
import { Ban, Banknote, IndianRupee, UserPlus } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import ClassTable from "@/features/rpm/components/ClassTable";
import InfoTip from "@/components/InfoTip";
import FlowBreakdown from "@/features/rpm/components/FlowBreakdown";
import { useRpmFlow, useRpmFlowByLender, useRpmFlowBySource, useRpmFlowMix } from "@/features/rpm/api";
import { byLeadType, flowCards, shortRange } from "@/features/rpm/lib/flow";

const LOOK = {
  signups: [UserPlus, "purple"], af_paid: [IndianRupee, "amber"], disbursed: [Banknote, "green"], rejected: [Ban, "red"],
};

/**
 * Sign-ups -> AF paid -> Disbursed / Rejected, always in this order and always
 * from GET /rpm/flow, so every page shows the same four numbers for the same
 * dates. Click a card to see what is behind it. `prev` (a filter) adds the comparison period; `extra` adds lines per card.
 */
export default function FlowStrip({ filter, prev, prevLabel = "before", extra = {}, enabled = true }) {
  const q = useRpmFlow(filter, { enabled });
  const pq = useRpmFlow(prev || filter, { enabled: enabled && Boolean(prev) });
  const mq = useRpmFlowMix(filter, enabled && shortRange(filter));
  const [open, setOpen] = useState(null);
  const cards = flowCards(q.data, prev ? pq.data : null,
    { n: formatIndian, amt: fmtCompact, prevLabel, mix: shortRange(filter) && !mq.isPlaceholderData ? mq.data : null });
  return (
    <section data-testid="flow-strip" className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const [Icon, theme] = LOOK[c.key];
          return (
            <KPICard key={c.key} label={c.label} value={c.value} icon={Icon} theme={theme} loading={!q.data && !q.isError}
              testId={`flow-${c.key}`} subtitle={[...c.lines, ...(extra[c.key] || [])]}
              onClick={() => setOpen(c.key)} title={`See what is behind ${c.label}`} />
          );
        })}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-gray-500">
        Click a card to see what is behind it.
        <InfoTip>
          Each step is counted on the day it happened, so AF paid, disbursed and rejected also include people who signed up
          earlier. The fee is paid before an application is made. Fresh = no loan paid out to the customer before; repeat = one or more.
        </InfoTip>
      </p>
      {open && <FlowBreakdown step={open} filter={filter} total={q.data} mix={mq.data} onClose={() => setOpen(null)} />}
    </section>
  );
}

const NOTE = "A dash: more than 100%, because these customers signed up earlier, came through another source, or pay no fee.";
const RATES = [
  { key: "af_rate", label: "AF paid ÷ sign-ups", fmt: "pct", ratio: ["af_paid", "signups"], group: "Conversion", hint: NOTE },
  { key: "disb_rate", label: "Disbursed ÷ AF paid", fmt: "pct", ratio: ["disbursed", "af_paid"], group: "Conversion", hint: NOTE },
  { key: "all_rate", label: "Disbursed ÷ sign-ups", fmt: "pct", ratio: ["disbursed", "signups"], group: "Conversion", hint: NOTE },
];
/* More payments than sign-ups means those customers signed up earlier or through
   another source; a rate over 100% would mislead, so it is left empty. */
const rate = (a, b) => (b && a <= b ? (100 * a) / b : null);
export const withRates = (rows) => rows?.map((r) => ({ ...r, af_rate: rate(r.af_paid, r.signups),
  disb_rate: rate(r.disbursed, r.af_paid), all_rate: rate(r.disbursed, r.signups) }));
export const FLOW_COLS = [
  { key: "signups", label: "Sign-ups", fmt: "int" }, { key: "af_paid", label: "AF paid", fmt: "int" }, { key: "af_amount", label: "AF ₹", fmt: "amt" },
  { key: "disbursed", label: "Disbursed", fmt: "int" }, { key: "disbursed_amount", label: "Disbursed ₹", fmt: "amt" },
  { key: "rejected", label: "Rejected", fmt: "int" },
];
export const FLOW_RATE_COLS = RATES;

/** In-house, channel partner, organic: who brought the customers. */
export function FlowByLeadType({ filter }) {
  const q = useRpmFlowBySource(filter);
  return (
    <ClassTable title="In-house or channel partner"
      subtitle="In-house: Cready, Infunnel, CreadyLandingPage, Website, CreadyCampaign, CreadyApp, CreadyWeb, MetaAds. Organic: tagged organic, or no source."
      columns={[{ key: "lead_type", label: "Brought by", fmt: "text" }, ...FLOW_COLS, ...FLOW_RATE_COLS]}
      rows={q.data && withRates(byLeadType(q.data.rows))} rowKey={(r) => r.lead_type} loading={q.isPending} error={q.error}
      chart={{ x: "lead_type", series: ["signups", "af_paid", "disbursed", "rejected"] }} filename="rpm_in_house_or_partner.xlsx" />
  );
}

/** The same four numbers for every source, in one table that adds up to the strip. */
export function FlowBySource({ filter }) {
  const q = useRpmFlowBySource(filter);
  return (
    <ClassTable title="By source"
      subtitle="Sign-ups, AF paid, disbursed and rejected for every source. The total equals the cards above."
      maxHeight={560}
      columns={[
        { key: "source", label: "Source", fmt: "text" },
        { key: "lead_type", label: "Brought by", fmt: "text", nowrap: true },
        ...FLOW_COLS,
      ]}
      rows={q.data?.rows} rowKey={(r) => r.source} loading={q.isPending} error={q.error}
      filename="rpm_by_source.xlsx" />
  );
}

/** Every lender in journey order: fee, rejected before applying, applications, refused after, paid out. */
export function FlowByLender({ filter }) {
  const q = useRpmFlowByLender(filter);
  return (
    <ClassTable title="By lender"
      subtitle="Left to right in journey order. AF paid, total rejected and disbursed add up to the cards above."
      note="The fee is paid before an application is made. Most people who pay are rejected by our checks or the lender's before they reach the application, so AF paid is much higher than applications. Each number is counted on its own day; one person can pay or apply more than once."
      columns={[
        { key: "lender", label: "Lender", fmt: "text" },
        { key: "af_paid", label: "AF paid", fmt: "int", group: "1. Assessment fee" },
        { key: "af_amount", label: "AF ₹", fmt: "amt", group: "1. Assessment fee" },
        { key: "rejected_before", label: "Before application", fmt: "int", group: "2. Rejected" },
        { key: "rejected_after", label: "After application", fmt: "int", group: "2. Rejected" },
        { key: "rejected", label: "Total", fmt: "int", group: "2. Rejected" },
        { key: "applications", label: "Applications", fmt: "int", group: "3. Sent to lender" },
        { key: "disbursed", label: "Disbursed", fmt: "int", group: "4. Paid out" },
        { key: "disbursed_amount", label: "Disbursed ₹", fmt: "amt", group: "4. Paid out" },
        { key: "outstanding", label: "Outstanding now", fmt: "lakh" },
      ]}
      rows={q.data?.rows} rowKey={(r) => r.lender} loading={q.isPending} error={q.error}
      chart={{ x: "lender", series: ["af_paid", "rejected", "applications", "disbursed"] }}
      filename="rpm_by_lender.xlsx" />
  );
}
