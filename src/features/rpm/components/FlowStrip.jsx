import { Ban, Banknote, IndianRupee, UserPlus } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFlow, useRpmFlowByLender, useRpmFlowBySource } from "@/features/rpm/api";
import { flowCards } from "@/features/rpm/lib/flow";

const LOOK = {
  signups: [UserPlus, "purple"], af_paid: [IndianRupee, "amber"], disbursed: [Banknote, "green"], rejected: [Ban, "red"],
};

/**
 * Sign-ups -> AF paid -> Disbursed / Rejected, always in this order and always
 * from GET /rpm/flow, so every page shows the same four numbers for the same
 * dates. `prev` (a filter) adds the comparison period; `extra` adds lines per card.
 */
export default function FlowStrip({ filter, prev, prevLabel = "before", extra = {}, enabled = true }) {
  const q = useRpmFlow(filter, { enabled });
  const pq = useRpmFlow(prev || filter, { enabled: enabled && Boolean(prev) });
  const cards = flowCards(q.data, prev ? pq.data : null, { n: formatIndian, amt: fmtCompact, prevLabel });
  return (
    <section data-testid="flow-strip" className="space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const [Icon, theme] = LOOK[c.key];
          return (
            <KPICard key={c.key} label={c.label} value={c.value} icon={Icon} theme={theme} loading={!q.data && !q.isError}
              testId={`flow-${c.key}`} subtitle={[...c.lines, ...(extra[c.key] || [])]} />
          );
        })}
      </div>
      <p className="text-xs text-gray-500">
        Counted on the day each step happened, so AF paid, disbursed and rejected also include people who signed up earlier.
      </p>
    </section>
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
        { key: "signups", label: "Sign-ups", fmt: "int" },
        { key: "af_paid", label: "AF paid", fmt: "int" },
        { key: "disbursed", label: "Disbursed", fmt: "int" },
        { key: "rejected", label: "Rejected", fmt: "int" },
        { key: "af_amount", label: "AF ₹", fmt: "amt" },
        { key: "disbursed_amount", label: "Disbursed ₹", fmt: "amt" },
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
