import { useState } from "react";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmProfile } from "@/features/rpm/api";

const DIMS = [["age", "Age"], ["gender", "Gender"], ["employment", "Employment"], ["income", "Monthly income"], ["crif", "CRIF score"]];
const COLS = [{ key: "applications", label: "Applications", fmt: "int" }, { key: "approved", label: "Approved", fmt: "int", pctOf: "applications", pctLabel: "Approved %" },
  { key: "disbursed", label: "Disbursed", fmt: "int", pctOf: "applications", pctLabel: "Disbursed %" }, { key: "amount", label: "Amount", fmt: "lakh" },
  { key: "avg_ticket", label: "Average ticket", fmt: "rupee", total: (_, t) => (t.disbursed ? t.amount / t.disbursed : null) },
  { key: "due", label: "EMIs due so far", fmt: "int" }, { key: "on_time_pct", label: "Paid on time %", fmt: "pct", total: "none" },
  { key: "overdue", label: "Overdue now", fmt: "int" }];

export default function RpmProfilePage() {
  const rpmF = useRpmFilter();
  const [dim, setDim] = useState("age");
  const q = useRpmProfile(rpmF.filter);
  const d = q.data;
  const st = { loading: q.isPending, error: q.error };
  const pick = "rounded-lg px-3 py-1.5 text-xs font-semibold";
  return (
    <ReportPage title="Customer profile" q={q} rpmF={rpmF} endpoints={["/rpm/reports/profile"]}
      intro="Who applies, and how each group is approved, disbursed and repays. By application date; no personal details are shown.">
      {DIMS.map(([k, label]) => (
        <ClassTable key={k} title={`By ${label === "CRIF score" ? label : label.toLowerCase()}`} {...st}
          columns={[{ key: "segment", label, fmt: "text" }, ...COLS]} rows={d?.dims?.[k]} rowKey={(r) => r.segment} />
      ))}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Compare sources by">
          <span className="mr-2 text-sm font-semibold text-gray-700">Compare sources by</span>
          {DIMS.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={dim === k} onClick={() => setDim(k)}
              className={`${pick} ${dim === k ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:text-gray-900"}`}>{label}</button>
          ))}
        </div>
        <ClassTable title={`Source and ${DIMS.find(([k]) => k === dim)[1]}`} subtitle="The 12 largest sources" totalRow={false} {...st} maxHeight={560}
          columns={[{ key: "source", label: "Source", fmt: "text" }, { key: "group", label: "Group", fmt: "text" }, ...COLS]}
          rows={d?.cross?.[dim]} rowKey={(r) => `${r.source}|${r.group}`} />
      </div>
    </ReportPage>
  );
}
