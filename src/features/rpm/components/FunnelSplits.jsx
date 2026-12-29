import { useMemo } from "react";
import ClassTable from "@/features/rpm/components/ClassTable";
import {
  FUNNEL_SPLIT_PATH, useRpmFilterSupportMap, useRpmFilters, useRpmFunnelSplit, useRpmJourneyFunnelPerLender,
} from "@/features/rpm/api";
import { byLenderColumns, endpointListed, pivotFunnelByLender } from "@/features/rpm/lib/funnelSplit";

/* Funnel page switch (gap batch 5, round 2): Overall | Fresh vs Repeat | By lender. */
const FUNNEL_VIEWS = [
  ["overall", "Overall"],
  ["fresh-repeat", "Fresh vs Repeat"],
  ["lender", "By lender"],
];

export function FunnelViewSwitch({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Funnel view" className="inline-flex rounded-xl bg-gray-100 p-1">
      {FUNNEL_VIEWS.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            value === k ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function NotAvailable({ children }) {
  return (
    <div className="card px-5 py-6 text-sm text-gray-500" data-testid="not-available">
      {children}
    </div>
  );
}

/* The round-2 split endpoint, when the server has it: {steps: [{step, label, overall, fresh, repeat, ...}]}
   or {rows: [...]}; shown as one table with whatever count columns come back. */
function SplitTable({ data, title, groups }) {
  const rows = data?.steps || data?.rows || [];
  const cols = [{ key: "label", label: "Step", fmt: "text" }];
  for (const [key, label] of groups) {
    if (!rows.some((r) => r[key] !== undefined)) continue;
    cols.push({ key, label: "Reached", fmt: "int", group: label, total: "none" });
    if (rows.some((r) => r[`${key}_pct_first`] !== undefined)) {
      cols.push({ key: `${key}_pct_first`, label: "% of start", fmt: "pct", group: label, total: "none" });
    }
    if (rows.some((r) => r[`${key}_pct_prev`] !== undefined)) {
      cols.push({ key: `${key}_pct_prev`, label: "% of previous", fmt: "pct", group: label, total: "none" });
    }
  }
  return <ClassTable title={title} subtitle="Everyone who started a journey in these dates, including people who signed up earlier and came back, so it is more than sign-ups." columns={cols} rows={rows} rowKey={(r) => r.step} totalRow={false}
    filename="rpm_funnel_fresh_repeat.xlsx" />;
}

export function FunnelFreshRepeat({ filter }) {
  const supportQ = useRpmFilterSupportMap();
  const listed = endpointListed(supportQ.data, FUNNEL_SPLIT_PATH);
  const q = useRpmFunnelSplit(filter, "fresh_repeat", listed === true);
  if (listed !== true) {
    return (
      <NotAvailable>
        Not available yet: Fresh vs Repeat needs a split the server does not serve today
        ({FUNNEL_SPLIT_PATH}). Fresh = the customer&apos;s first disbursed loan, Repeat = they had one before.
        Until then, the repeat customers&apos; own funnel is under Overall (&quot;Repeated customer funnel&quot;).
      </NotAvailable>
    );
  }
  if (q.isError && !q.data) return <NotAvailable>Could not load the Fresh vs Repeat funnel.</NotAvailable>;
  if (!q.data) return <NotAvailable>Loading…</NotAvailable>;
  return <SplitTable data={q.data} title="Funnel: Fresh | Repeat | Overall"
    groups={[["fresh", "Fresh"], ["repeat", "Repeat"], ["overall", "Overall"]]} />;
}

export function FunnelByLender({ filter, selectedLenders = [] }) {
  const filtersQ = useRpmFilters();
  const lenders = selectedLenders.length ? selectedLenders : filtersQ.data?.lenders || [];
  const qs = useRpmJourneyFunnelPerLender(filter, lenders);
  const loading = qs.some((q) => q.isPending);
  const results = lenders.map((lender, i) => ({ lender, data: qs[i]?.data }));
  const { rows, lenders: ls } = useMemo(() => pivotFunnelByLender(results),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [qs.map((q) => q.dataUpdatedAt).join(","), lenders.join(",")]);
  const failed = lenders.filter((_, i) => qs[i]?.isError && !qs[i]?.data);

  return (
    <div className="space-y-4">
      <ClassTable title="Lenders at a glance"
        subtitle="People who signed up in these dates and were given this lender. People with no lender yet are not here."
        columns={[
          { key: "lender", label: "Lender", fmt: "text" },
          { key: "started", label: "Sign-ups", fmt: "int" },
          { key: "af_reached", label: "AF paid", fmt: "int", pctOf: "started", pctLabel: "AF %" },
          { key: "completed", label: "Disbursed", fmt: "int", pctOf: "started", pctLabel: "Disbursed %" },
          { key: "rejected", label: "Rejected", fmt: "int", pctOf: "started", pctLabel: "Rejected %" },
          { key: "in_progress", label: "In progress", fmt: "int" },
        ]}
        rows={ls} rowKey={(r) => r.lender} loading={loading && !ls.length}
        chart={{ x: "lender", series: ["started", "af_reached", "completed"], type: "bar" }}
        filename="rpm_funnel_lenders.xlsx" />

      <ClassTable title="Funnel by lender"
        subtitle="Each step counts people who reached it or went further, per lender."
        columns={byLenderColumns(ls)} rows={rows} rowKey={(r) => r.step} totalRow={false}
        loading={loading && !rows.length} filename="rpm_funnel_by_lender.xlsx"
        note={failed.length ? `Could not load: ${failed.join(", ")}.` : undefined} />
    </div>
  );
}
