import { Ban, CheckCircle2, CircleDashed, Banknote, Send, Users, ShieldX, ShieldCheck, Forward } from "lucide-react";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmCreadyBre } from "@/features/rpm/api";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { funnelBars, reasonColumns } from "@/features/rpm/lib/cready";

const fmtN = (n) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("en-IN"));
const fmtP = (n) => (n === null || n === undefined ? "" : `${Number(n).toFixed(1)}%`);

/*
 * BRE funnel (24-Dec-2026, spec C): stage 1 our CRIF bureau rules, stage 2 Credeau
 * (rapidmoney_crif_bureau_checks_table). Who was sent to it, what it decided
 * (pass / proceed without bureau / reject / no result) and why, and how far
 * the cleared ones got. Unit = application (its latest check in the dates).
 * Four tabs share one cached call: GET /api/rpm/bre/cready.
 */
function useCready() {
  const rpmF = useRpmFilter("MTD");
  const q = useRpmCreadyBre(rpmF.filter);
  return { rpmF, q, d: q.data || {} };
}

function Shell({ title, sub, rpmF, q, children }) {
  const notReady = q.isError && [404, 405, 501].includes(q.error?.response?.status);
  const d = q.data || {};
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="text-sm text-gray-500 mt-1">{sub}</p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>
      <RpmFilterBar f={rpmF} endpoints={["/rpm/bre/cready"]} responses={[q.data]} />
      {q.isFetching && rpmF.channels.length > 0 && !q.data && (
        <p className="text-xs text-gray-400">With a channel filter this takes up to ~20 s the first time.</p>
      )}
      {notReady ? (
        <div className="card p-6 text-sm text-gray-500">
          Not available yet: the server does not provide /api/rpm/bre/cready. This page fills in once the backend
          change is deployed.
        </div>
      ) : q.isError && !q.data ? (
        <div className="card p-6 text-sm text-gray-500">Could not load the BRE figures. <button type="button"
          className="font-semibold text-primary-600 hover:underline" onClick={() => q.refetch()}>Retry</button></div>
      ) : (
        <>
          {children}
          {d.kpis?.units_with_multiple_checks > 0 && (
            <p className="text-xs text-gray-400">
              {fmtN(d.kpis.units_with_multiple_checks)} applications were checked more than once in these dates;
              each counts once, by its latest check.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Tab 1 (default): the funnel. */
export default function RpmCreadyFunnelTab() {
  const { rpmF, q, d } = useCready();
  const k = d.kpis || {};
  const loading = q.isPending;
  const bars = funnelBars(d.funnel);
  const top = Math.max(1, ...bars.map((b) => b.n || 0));
  return (
    <Shell title="BRE: funnel" rpmF={rpmF} q={q}
      sub="Stage 1: our CRIF bureau rules. Stage 2: Credeau, on the applications CRIF cleared. Then lender decision and disbursal.">
      <div className="kpi-grid kpi-grid--thirds">
        <KPICard label="Checked by CRIF BRE (ours)" value={loading ? null : fmtN(k.sent)} loading={loading} theme="blue" icon={Send}
          subtitle={k.users !== undefined ? `${fmtN(k.users)} distinct users` : undefined} />
        <KPICard label="CRIF passed" value={loading ? null : fmtN(k.passed)} loading={loading} theme="green" icon={CheckCircle2}
          subtitle={k.pass_pct !== undefined ? `${fmtP(k.pass_pct)} of checked` : undefined} />
        <KPICard label="CRIF rejected" value={loading ? null : fmtN(k.rejected)} loading={loading} theme="red" icon={Ban}
          subtitle={k.reject_pct !== undefined ? `${fmtP(k.reject_pct)} of checked` : undefined} />
        <KPICard label="Sent to Credeau" value={loading ? null : fmtN(k.credeau_sent)} loading={loading} theme="blue" icon={Forward}
          subtitle="CRIF passed + not checked (bureau down)" />
        <KPICard label="Credeau rejected" value={loading ? null : fmtN(k.credeau_rejected)} loading={loading} theme="red" icon={ShieldX}
          subtitle={k.credeau_reject_pct !== undefined ? `${fmtP(k.credeau_reject_pct)} of sent to Credeau` : undefined} />
        <KPICard label="Credeau cleared" value={loading ? null : fmtN(k.credeau_cleared)} loading={loading} theme="green" icon={ShieldCheck}
          subtitle="sent to Credeau minus Credeau rejected" />
        <KPICard label="Not checked: bureau down" value={loading ? null : fmtN(k.proceeded)} loading={loading} theme="amber"
          icon={CircleDashed} subtitle="CRIF report did not come back, so CRIF could not reject; sent on to Credeau and the lender unchecked" />
        <KPICard label="No result yet" value={loading ? null : fmtN(k.no_result)} loading={loading} theme="neutral" icon={Users} />
        <KPICard label="Disbursed" value={loading ? null : fmtN(k.disbursed)} loading={loading} theme="navy" icon={Banknote}
          subtitle={k.sent_to_disbursed_pct !== undefined ? `${fmtP(k.sent_to_disbursed_pct)} of checked` : undefined} />
      </div>
      {d.credeau_note && <p className="text-xs text-gray-500">{d.credeau_note}</p>}

      {bars.length > 0 && (
        <div className="card">
          <div className="px-5 py-3 border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-700">Funnel</span>
          </div>
          <ol className="p-5 space-y-2" aria-label="BRE funnel">
            {bars.map((b) => (
              <li key={b.step} className={b.branch ? "pl-8" : ""}>
                <div className="flex items-center gap-3">
                  <div className={`${b.shade} text-white rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap`}
                    style={{ width: `${Math.max(0, (100 * (b.n || 0)) / top)}%`, minWidth: "13rem" }}>
                    {b.branch ? "↳ " : ""}{b.label} {fmtN(b.n)}
                  </div>
                  <span className="text-xs text-gray-500 whitespace-nowrap">
                    {b.pct_sent !== null && b.pct_sent !== undefined ? `${fmtP(b.pct_sent)} of sent` : ""}
                    {!b.branch && b.pct_prev !== null && b.pct_prev !== undefined && b.step !== "sent"
                      ? ` · ${fmtP(b.pct_prev)} of previous` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <ClassTable
        title="Funnel steps"
        subtitle="Indented rows are outcomes: CRIF's outcomes of Checked, then Credeau's rejections of Sent to Credeau."
        columns={[
          { key: "label", label: "Step", fmt: "text", render: (r) => `${r.branch ? "↳ " : ""}${r.label}` },
          { key: "n", label: "Applications", fmt: "int" },
          { key: "pct_prev", label: "% of previous", fmt: "pct" },
          { key: "pct_sent", label: "% of sent", fmt: "pct" },
        ]}
        rows={loading ? null : d.funnel || []}
        totalRow={false}
        loading={loading}
        error={q.error}
        rowKey={(r) => r.step}
        filename="rpm_credeau_bre_funnel.xlsx"
      />
    </Shell>
  );
}

/** Tab 2: reject reasons, with a column per lender. */
export function RpmCreadyReasonsTab() {
  const { rpmF, q, d } = useCready();
  const rows = (d.reasons || []).map((r) => ({ ...r, ...Object.fromEntries(
    Object.entries(r.by_lender || {}).map(([l, n]) => [`l:${l}`, n])) }));
  return (
    <Shell title="BRE: reasons" rpmF={rpmF} q={q}
      sub="Credeau rejections first, then every CRIF decision code (rejects first, largest first).">
      <ClassTable
        title="Credeau rejection reasons"
        columns={reasonColumns(d.lenders || [], d.kpis?.credeau_sent)}
        rows={q.isPending ? null : (d.credeau_reasons || []).map((r) => ({ ...r, ...Object.fromEntries(
          Object.entries(r.by_lender || {}).map(([l, n]) => [`l:${l}`, n])) }))}
        loading={q.isPending}
        error={q.error}
        rowKey={(r) => r.code}
        chart={{ x: "label", series: ["n"], type: "bar" }}
        filename="rpm_credeau_reasons.xlsx"
        note="% of sent = share of applications sent to Credeau (CRIF passed + proceeded)."
      />
      <ClassTable
        title="CRIF BRE decision codes (ours)"
        columns={reasonColumns(d.lenders || [], d.kpis?.sent)}
        rows={q.isPending ? null : rows}
        loading={q.isPending}
        error={q.error}
        rowKey={(r) => r.code || r.label}
        chart={{ x: "label", series: ["n"], type: "bar" }}
        filename="rpm_credeau_bre_reasons.xlsx"
        note="% of rejects is shown for reject codes only. The Total row adds every code, so its count equals Sent."
      />
    </Shell>
  );
}

const OUTCOME_COLS = [
  { key: "sent", label: "Sent", fmt: "int" },
  { key: "passed", label: "Passed", fmt: "int", group: "Outcome" },
  { key: "proceeded", label: "Not checked (bureau down)", fmt: "int", group: "Outcome" },
  { key: "rejected", label: "Rejected", fmt: "int", group: "Outcome" },
  { key: "no_result", label: "No result", fmt: "int", group: "Outcome" },
  { key: "pass_pct", label: "Pass %", fmt: "pct", ratio: ["passed", "sent"], group: "Rate" },
  { key: "reject_pct", label: "Reject %", fmt: "pct", ratio: ["rejected", "sent"], group: "Rate" },
];

const CREDEAU_COLS = [
  { key: "credeau_sent", label: "Sent to Credeau", fmt: "int", group: "Credeau" },
  { key: "credeau_rejected", label: "Credeau rejected", fmt: "int", group: "Credeau" },
  { key: "credeau_reject_pct", label: "Credeau reject %", fmt: "pct", ratio: ["credeau_rejected", "credeau_sent"], group: "Credeau" },
];

/** Tab 3: day by day. */
export function RpmCreadyDaysTab() {
  const { rpmF, q, d } = useCready();
  return (
    <Shell title="BRE: day-wise" rpmF={rpmF} q={q} sub="Per day of the CRIF check: CRIF outcome, then Credeau on the cleared ones.">
      <ClassTable
        title="By day"
        columns={[
          { key: "date", label: "Date", fmt: "text" },
          ...OUTCOME_COLS,
          ...CREDEAU_COLS,
          { key: "top_reject_label", label: "Top CRIF reject reason", fmt: "text",
            render: (r) => (r.top_reject_label ? `${r.top_reject_label} (${fmtN(r.top_reject_n)})` : "–") },
        ]}
        rows={q.isPending ? null : d.days || []}
        loading={q.isPending}
        error={q.error}
        rowKey={(r) => r.date}
        chart={{ x: "date", series: ["passed", "proceeded", "rejected", "no_result"], type: "bar", stacked: true }}
        filename="rpm_credeau_bre_days.xlsx"
      />
    </Shell>
  );
}

/** Tab 4: bureau score bands × outcome. */
export function RpmCreadyScoreTab() {
  const { rpmF, q, d } = useCready();
  return (
    <Shell title="BRE: score bands" rpmF={rpmF} q={q} sub="CRIF bureau score band against what our CRIF rules decided.">
      <ClassTable
        title="By bureau score"
        columns={[{ key: "band", label: "Score band", fmt: "text" }, ...OUTCOME_COLS]}
        rows={q.isPending ? null : d.score_bands || []}
        loading={q.isPending}
        error={q.error}
        rowKey={(r) => r.band}
        chart={{ x: "band", series: ["passed", "proceeded", "rejected", "no_result"], type: "bar", stacked: true }}
        filename="rpm_credeau_bre_score_bands.xlsx"
      />
    </Shell>
  );
}
