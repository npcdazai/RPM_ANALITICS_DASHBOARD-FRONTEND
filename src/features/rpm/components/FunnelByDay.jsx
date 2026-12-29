import { useState } from "react";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFunnelDaily } from "@/features/rpm/api";

/** One row per sign-up day: how many signed up, paid, got a loan or were rejected. */
export default function FunnelByDay({ filter }) {
  const [dview, setDview] = useState("reached");
  const cohortQ = useRpmFunnelDaily(filter, dview, true);
  const steps = cohortQ.data?.steps || [];
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="Step count" className="inline-flex rounded-xl bg-gray-100 p-1">
        {[["reached", "Reached the step"], ["current", "Waiting at the step now"]].map(([v, l]) => (
          <button key={v} type="button" role="tab" aria-selected={dview === v} onClick={() => setDview(v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              dview === v ? "bg-white text-primary-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
            {l}
          </button>
        ))}
      </div>

      <ClassTable title="Sign-ups of each day and what they did till now"
        subtitle={dview === "reached" ? "Each step = people who reached it or went further" : "Each step = people waiting there now"}
        columns={[
          { key: "date", label: "Day", fmt: "date" },
          { key: "applications", label: "Sign-ups", fmt: "int" },
          { key: "af_paid", label: "AF paid", fmt: "int", pctOf: "applications", pctLabel: "AF %" },
          { key: "disbursed", label: "Disbursed", fmt: "int", pctOf: "applications", pctLabel: "Disbursed %" },
          { key: "rejected_internal", label: "By us", fmt: "int", group: "Rejected" },
          { key: "rejected_lender", label: "By lender", fmt: "int", group: "Rejected" },
          ...steps.filter((st) => !st.legacy).map((st) => ({ key: st.step || st.key, label: st.label, fmt: "int", group: "Steps" })),
        ]}
        rows={cohortQ.data?.rows} rowKey={(r) => r.date} loading={cohortQ.isPending} error={cohortQ.error}
        filename="rpm_funnel_by_day.xlsx" />
    </div>
  );
}
