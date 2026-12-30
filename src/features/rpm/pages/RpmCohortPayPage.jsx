import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Wallet } from "lucide-react";
import { fmtCompact, formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import InfoTip from "@/components/InfoTip";
import ClassTable from "@/features/rpm/components/ClassTable";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmCohortPay } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { shortRange } from "@/features/rpm/lib/flow";
import { VIEWS, crossTable, extremes, shortLender } from "@/features/rpm/lib/cohortPay";

const pc = (v) => (v == null ? "–" : `${Number(v).toFixed(1)}%`);

function Group({ title, rows, tone, metric, onPick }) {
  return (
    <div className={`card p-4 ${tone}`}>
      <h3 className="mb-2 text-sm font-semibold text-gray-800">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={`${r.dim}|${r.group}`}>
            <button type="button" onClick={() => onPick(r.dim)} className="flex w-full justify-between gap-3 text-left text-sm hover:underline">
              <span className="text-gray-700">{r.label}: <b>{r.group}</b></span>
              <span className="whitespace-nowrap tabular-nums text-gray-600">{pc(r.value)} {metric} · {formatIndian(r.due)} loans</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Loans that fell due in the dates, by customer group. view: "pay" (Collections) | "risk". */
export default function RpmCohortPayPage({ view = "pay" }) {
  const rpmF = useRpmFilter();
  const [dim, setDim] = useState("age");
  const ok = shortRange(rpmF.filter);
  const q = useRpmCohortPay(rpmF.filter, ok);
  const d = ok ? q.data : null;
  const t = d?.total || {};
  const v = VIEWS[view];
  const risk = view === "risk";
  const best = extremes(d, view);
  const dims = Object.entries(d?.dims || {});
  const cur = d?.dims?.[dim];
  const sections = [...new Set(dims.map(([, x]) => x.section))];
  const st = { loading: ok && q.isPending, error: q.error };
  const metric = risk ? "overdue" : "on time";
  const cross = (by) => {
    const c = crossTable(cur, by, v.cross);
    return (
      <ClassTable title={`${cur.label} by ${by}`} totalRow={false}
        subtitle={`${v.crossLabel}. A dash means fewer than 20 loans.`} rows={c.rows} rowKey={(r) => r.group}
        columns={[{ key: "group", label: cur.label, fmt: "text" }, { key: "all", label: "All", fmt: "pct" },
          ...c.whos.map((w) => ({ key: w, label: by === "lender" ? shortLender(w) : w, hint: w, fmt: "pct" }))]} />
    );
  };

  return (
    <ReportPage title={risk ? "Good and bad customer groups" : "Who pays on time"} q={q} rpmF={rpmF} endpoints={["/rpm/cohorts/repayment"]}
      intro={risk ? "Loans whose due date fell in these dates: which customers, sources and lenders go overdue or NPA."
        : "Loans whose due date fell in these dates: who pays before, on or after the due date."}>
      {!ok && <p className="card p-5 text-sm text-gray-600">Pick up to 93 days to see customer groups.</p>}
      {ok && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard label="Loans due" icon={Wallet} theme="purple" loading={!d} value={formatIndian(t.due)}
              subtitle={[`fresh ${formatIndian(t.fresh)} · repeat ${formatIndian(t.repeat)}`, `${fmtCompact(t.due_amount)} to be paid`]} />
            <KPICard label="Paid on time" icon={CheckCircle2} theme="green" loading={!d} value={pc(t.on_time_pct)}
              subtitle={[`${formatIndian(t.early)} before · ${formatIndian(t.on_due)} on the due date`, `${pc(t.on_time_amt_pct)} of the amount`]} />
            <KPICard label="Paid late" icon={Clock} theme="amber" loading={!d} value={pc(t.late_pct)} subtitle={`${formatIndian(t.late)} loans`} />
            <KPICard label="Overdue now" icon={AlertTriangle} theme="red" loading={!d} value={pc(t.overdue_pct)}
              subtitle={[`${formatIndian(t.overdue)} loans · ${fmtCompact(t.overdue_amount)} (${pc(t.overdue_amt_pct)} of the amount)`, `NPA (75+ days): ${formatIndian(t.npa)} · ${fmtCompact(t.npa_amount)}`]} />
          </div>
          {d && t.due === 0 && <p className="card p-5 text-sm text-gray-600">No loan fell due in these dates. Pick a longer range.</p>}
          {t.due > 0 && (
            <>
              {best.best.length > 0 && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Group title="Pay best" rows={best.best} tone="border-l-4 border-emerald-500" metric={metric} onPick={setDim} />
                  <Group title="Need attention" rows={best.worst} tone="border-l-4 border-red-500" metric={metric} onPick={setDim} />
                </div>
              )}
              <div className="card p-4">
                <div className="flex items-center gap-2 pb-2 text-sm font-semibold text-gray-700">
                  Split by
                  <InfoTip>
                    Score, enquiries and overdue accounts are from the bureau check made before the loan was given; loans without
                    one show as Not given. NPA = {d.npa_days} or more days overdue, so recent months have none yet.
                  </InfoTip>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-3" role="radiogroup" aria-label="Split by">
                  {sections.map((s) => (
                    <div key={s}>
                      <p className="mb-1 text-xs text-gray-500">{s}</p>
                      <div className="flex flex-wrap gap-1">
                        {dims.filter(([, x]) => x.section === s).map(([k, x]) => (
                          <button key={k} type="button" role="radio" aria-checked={dim === k} onClick={() => setDim(k)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${dim === k ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                            {x.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <ClassTable key={`${dim}-${view}`} title={`By ${cur.label}`} {...st} rows={cur.rows} rowKey={(r) => r.group} maxHeight={560}
                columns={[{ key: "group", label: cur.label, fmt: "text" }, ...v.columns]} filename={`rpm_${view}_${dim}.xlsx`}
                chart={{ x: "group", series: [v.cross], type: "bar" }} />
              {cur.cross.length > 0 && <>{cross("lender")}{cross("source")}</>}
            </>
          )}
        </>
      )}
    </ReportPage>
  );
}
