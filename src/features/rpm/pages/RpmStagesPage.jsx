import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { notifyError } from "@/lib/notify";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmFilter } from "@/features/rpm/filters";
import { ReportPage, days, mins } from "@/features/rpm/components/ReportPage";
import { saveRpmJourneyStages, useRpmJourneyStages, useRpmStageTime, useRpmWaiting } from "@/features/rpm/api";

const WAIT = [{ key: "waiting", label: "Waiting", fmt: "int" },
  { key: "h24", label: "Under 24 hrs", fmt: "int", group: "Waiting for" }, { key: "h48", label: "24–48 hrs", fmt: "int", group: "Waiting for" },
  { key: "d3", label: "2–3 days", fmt: "int", group: "Waiting for" }, { key: "d7", label: "3–7 days", fmt: "int", group: "Waiting for" },
  { key: "d7p", label: "Over 7 days", fmt: "int", group: "Waiting for", pctOf: "waiting", pctLabel: "Over 7 days %" },
  { key: "avg_days", label: "Average wait", fmt: "dec", total: "none", render: (r) => days(r.avg_days) },
  { key: "median_days", label: "Half wait over", fmt: "dec", total: "none", render: (r) => days(r.median_days) }];

/** Which steps make up each stage, per lender. */
function StageSettings() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "dash.standards.edit");
  const qc = useQueryClient();
  const q = useRpmJourneyStages();
  const [lender, setLender] = useState("default");
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  if (!q.data) return null;
  const saved = q.data.stages[lender] || q.data.stages.default;
  const stages = draft || saved;
  const stageOf = Object.fromEntries(stages.flatMap((s) => s.steps.map((c) => [c, s.stage])));
  const names = [...new Set(q.data.stages.default.map((s) => s.stage).concat(stages.map((s) => s.stage)))];
  const move = (step, name) => {
    const order = q.data.steps.map((s) => s.step);
    const next = names.map((n) => ({ stage: n, steps: order.filter((c) => (c === step ? name : stageOf[c]) === n) })).filter((s) => s.steps.length);
    setDraft(next.sort((a, b) => order.indexOf(a.steps[0]) - order.indexOf(b.steps[0])));
  };
  const save = async (value) => {
    setSaving(true);
    try {
      await saveRpmJourneyStages(lender, value);
      setDraft(null);
      qc.invalidateQueries({ queryKey: ["/rpm/reports/journey-stages"] });
      qc.invalidateQueries({ queryKey: ["/rpm/reports/stage-time"] });
      toast.success("Journey stages saved");
    } catch (err) {
      notifyError(err, "Could not save the stages");
    } finally {
      setSaving(false);
    }
  };
  const btn = "rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40";
  return (
    <details className="card p-5">
      <summary className="cursor-pointer text-sm font-semibold text-gray-700">Journey stages by lender</summary>
      <p className="mt-2 text-xs text-gray-500">Choose the stage each step belongs to. Each lender has one product today, so a lender’s list is also its product’s. A lender without its own list uses the default.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-xs text-gray-600">Lender{" "}
          <select className="ml-1 rounded-lg border border-gray-200 px-2 py-1 text-xs" value={lender}
            onChange={(e) => { setLender(e.target.value); setDraft(null); }}>
            <option value="default">Default</option>
            {q.data.lenders.map((l) => <option key={l} value={l}>{l}{q.data.stages[l] ? " (own list)" : ""}</option>)}
          </select>
        </label>
        {canEdit && <button type="button" className={btn} disabled={!draft || saving} onClick={() => save(draft)}>Save</button>}
        {canEdit && lender !== "default" && q.data.stages[lender] &&
          <button type="button" className={btn} disabled={saving} onClick={() => save(null)}>Use default</button>}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {q.data.steps.map((s) => (
          <label key={s.step} className="flex items-center justify-between gap-2 text-xs text-gray-700">
            <span>{s.label}</span>
            <select className="rounded-lg border border-gray-200 px-2 py-1 text-xs" disabled={!canEdit} value={stageOf[s.step] || ""}
              onChange={(e) => move(s.step, e.target.value)}>
              <option value="">Not in this journey</option>
              {names.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        ))}
      </div>
    </details>
  );
}

export default function RpmStagesPage() {
  const rpmF = useRpmFilter();
  const t = useRpmStageTime(rpmF.filter);
  const w = useRpmWaiting(rpmF.filter);
  const d = t.data;
  const when = d ? `Customers who paid the fee ${d.from === d.to ? `on ${d.to}` : `from ${d.from} to ${d.to}`}` : "";
  const ws = { loading: w.isPending, error: w.error, totalRow: false };
  return (
    <ReportPage title="Stages and waiting time" q={t} rpmF={rpmF} endpoints={["/rpm/reports/stage-time", "/rpm/reports/waiting"]}
      intro="How long each step takes, where customers leave, and who is waiting now.">
      <ClassTable title="By stage" totalRow={false} loading={t.isPending} error={t.error}
        subtitle={d ? `${when} · stages: ${d.stage_list === "default" ? "default list" : d.stage_list}` : ""}
        note="Covers the last 2 days of the range you pick, to keep the database load low."
        columns={[{ key: "stage", label: "Stage", fmt: "text" }, { key: "entered", label: "Entered", fmt: "int" },
          { key: "completed", label: "Completed", fmt: "int" }, { key: "pending", label: "Waiting", fmt: "int" },
          { key: "rejected", label: "Rejected", fmt: "int" }, { key: "conversion_pct", label: "Completed %", fmt: "pct" },
          { key: "minutes", label: "Usual time", fmt: "dec", render: (r) => mins(r.minutes) }]}
        rows={d?.stages} rowKey={(r) => r.stage} />
      <ClassTable title="By step" totalRow={false} loading={t.isPending} error={t.error} subtitle={when}
        note="Time since the step before it was finished. The average is pulled up by customers who left and came back days later; “Half within” is the usual time."
        columns={[{ key: "label", label: "Step", fmt: "text" }, { key: "entered", label: "Entered", fmt: "int" },
          { key: "completed", label: "Completed", fmt: "int" }, { key: "pending", label: "Waiting", fmt: "int" },
          { key: "rejected", label: "Rejected", fmt: "int" }, { key: "dropout_pct", label: "Did not finish %", fmt: "pct" },
          { key: "p50", label: "Half within", fmt: "dec", group: "Time taken", render: (r) => mins(r.p50) },
          { key: "avg", label: "Average", fmt: "dec", group: "Time taken", render: (r) => mins(r.avg) },
          { key: "p90", label: "90% within", fmt: "dec", group: "Time taken", render: (r) => mins(r.p90) }]}
        rows={d?.rows} rowKey={(r) => r.step} />
      <ClassTable title="Waiting now" {...ws} subtitle="As of now, not filtered by the dates above"
        note="Journeys with activity in the last 30 days. Rejected and expired journeys are left out."
        columns={[{ key: "stage", label: "Between", fmt: "text" }, ...WAIT]} rows={w.data?.stages} rowKey={(r) => r.key} />
      <ClassTable title="Waiting now, by lender" {...ws}
        columns={[{ key: "stage", label: "Between", fmt: "text" }, { key: "lender", label: "Lender", fmt: "text" }, ...WAIT]}
        rows={w.data?.by_lender} rowKey={(r) => `${r.key}|${r.lender}`} />
      <ClassTable title="Waiting now, by source" {...ws} subtitle="The 8 largest sources of each stage"
        columns={[{ key: "stage", label: "Between", fmt: "text" }, { key: "source", label: "Source", fmt: "text" }, ...WAIT]}
        rows={w.data?.by_source} rowKey={(r) => `${r.key}|${r.source}`} />
      <StageSettings />
    </ReportPage>
  );
}
