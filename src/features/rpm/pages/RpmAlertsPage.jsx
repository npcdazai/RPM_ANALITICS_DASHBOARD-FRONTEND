import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { formatIndian } from "@/lib/format";
import { notifyError } from "@/lib/notify";
import { hasAnyPermission, hasPermission, useAuth } from "@/features/auth/AuthContext";
import ClassTable from "@/features/rpm/components/ClassTable";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { saveRpmAlertLimits, useRpmAlerts, useRpmDataChecks, useRpmExceptions } from "@/features/rpm/api";

const TONE = { Alert: "bg-red-50 text-red-700", Normal: "bg-green-50 text-green-700", Agrees: "bg-green-50 text-green-700", Check: "bg-amber-50 text-amber-800" };
const Tag = ({ v }) => <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[v] || "bg-gray-100 text-gray-600"}`}>{v}</span>;

export default function RpmAlertsPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.standards.edit");
  const qc = useQueryClient();
  const al = useRpmAlerts();
  const ex = useRpmExceptions();
  const canCheck = hasAnyPermission(user, ["dash.api", "dash.standards", "dash.rules"]);
  const ck = useRpmDataChecks(canCheck);
  const [open, setOpen] = useState(null);
  const [draft, setDraft] = useState({});
  const cur = (ex.data || []).find((e) => e.key === open);
  const save = async () => {
    try {
      await saveRpmAlertLimits(draft);
      setDraft({});
      qc.invalidateQueries({ queryKey: ["/rpm/reports/alerts"] });
      toast.success("Alert limits saved");
    } catch (err) {
      notifyError(err, "Could not save the limits");
    }
  };
  const limit = (r) => (canEdit
    ? <input type="number" min="1" max="500" aria-label={`Limit for ${r.alert}`} className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-right text-xs"
        value={draft[r.key] ?? r.limit_pct} onChange={(e) => setDraft((d) => ({ ...d, [r.key]: e.target.value }))} />
    : `${r.limit_pct}%`);
  return (
    <ReportPage title="Alerts and checks" q={al} intro="What moved more than it should, which cases need action, and whether the numbers agree.">
      <ClassTable title="Alerts" totalRow={false} loading={al.isPending} error={al.error}
        subtitle="The latest settled day against the average of the same weekday in the four weeks before"
        note="Shown on the dashboard only; alerts are not sent by email or WhatsApp yet."
        columns={[{ key: "status", label: "Status", fmt: "text", render: (r) => <Tag v={r.status} /> }, { key: "alert", label: "Alert", fmt: "text" },
          { key: "day", label: "Day", fmt: "date" }, { key: "value", label: "That day", fmt: "dec" }, { key: "usual", label: "Usual", fmt: "dec" },
          { key: "change_pct", label: "Change", fmt: "pct" }, { key: "limit_pct", label: "Limit %", fmt: "dec", render: limit }]}
        rows={al.data && [...al.data].sort((a, b) => (b.status === "Alert") - (a.status === "Alert"))} rowKey={(r) => r.key} />
      {canEdit && Object.keys(draft).length > 0 && (
        <button type="button" onClick={save} className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white">Save limits</button>
      )}
      <ClassTable title="Cases that need action" totalRow={false} loading={ex.isPending} error={ex.error} subtitle="Choose a row to see the oldest 100 cases"
        columns={[{ key: "title", label: "Case", fmt: "text" }, { key: "count", label: "Customers or loans", fmt: "int" }, { key: "note", label: "What is counted", fmt: "text" }]}
        rows={ex.data} rowKey={(r) => r.key} onRowClick={(r) => setOpen(r.key === open ? null : r.key)} />
      {cur && (
        <ClassTable title={cur.title} totalRow={false} maxHeight={480}
          subtitle={cur.count > cur.rows.length ? `Oldest ${cur.rows.length} of ${formatIndian(cur.count)}` : `${formatIndian(cur.count)} cases`}
          columns={[{ key: "customer", label: "Customer ID", fmt: "text" }, { key: "ref", label: "Application", fmt: "text" }, { key: "lender", label: "Lender", fmt: "text" },
            { key: "since", label: "Since", fmt: "text" }, { key: "detail", label: "Where", fmt: "text" }]}
          rows={cur.rows} rowKey={(r) => `${r.customer}|${r.ref}|${r.since}`} />
      )}
      {canCheck && (
        <ClassTable title="Do the numbers agree?" totalRow={false} loading={ck.isPending} error={ck.error}
          subtitle="Two independent counts of the same thing, and duplicates that should not exist"
          columns={[{ key: "ok", label: "Result", fmt: "text", render: (r) => <Tag v={r.ok ? "Agrees" : "Check"} /> }, { key: "check", label: "Check", fmt: "text" },
            { key: "a", label: "Count", fmt: "int" }, { key: "b", label: "Compared with", fmt: "int" }, { key: "diff", label: "Difference", fmt: "int" }, { key: "note", label: "Covers", fmt: "text" }]}
          rows={ck.data} rowKey={(r) => r.check} />
      )}
    </ReportPage>
  );
}
