import { useEffect, useState } from "react";
import {
  Calendar, RotateCcw, TrendingDown, Users, AlertTriangle, BarChart3, MapPin, X, ChevronRight,
} from "lucide-react";
import { formatIndian, fmtMonth } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { useFunnelStages, useFunnelMonthly, useFunnelStanding } from "../api";

// Local-date formatter. toISOString() emits the UTC date, which in IST
// (UTC+5:30) is the *previous* day between 00:00 and 05:30 — that would make
// the Today/Yesterday presets select the wrong day every morning.
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));
const monthStartStr = () => {
  const d = new Date();
  return toDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
};

/* A.F. paid cohort funnel table (02-Dec-2026). */
function CohortCell({ value, pct, tone = "text-gray-900" }) {
  if (value === null || value === undefined) return <span className="text-gray-300">—</span>;
  if (value === 0) return <span className="text-gray-300">—</span>;
  return (
    <span className="tabular-nums">
      <span className={`font-semibold ${tone}`}>{formatIndian(value)}</span>
      {pct !== null && pct !== undefined && <span className="ml-1.5 text-xs text-gray-400">{pct}%</span>}
    </span>
  );
}

/* Cohort funnel table. Used for the A.F. paid cohort (standing) and, with
   `title` / `caption` / `baseLabel` / `note`, for the sign-up cohort (02-Dec-2026). */
function AfCohortFunnel({ funnel, rangeLabel, title = "A.F. Paid Cohort Funnel", caption, baseLabel = "AF Base", note }) {
  const th = "px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide";
  const last = funnel.rows.length - 1;
  return (
    <>
      <SectionHeader icon={TrendingDown} title={title} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="caption-top bg-primary-50 border-b border-primary-100 px-5 py-2.5 text-sm font-semibold text-primary-900">
            {caption ?? <>A.F. paid {rangeLabel} · {formatIndian(funnel.total)} applications</>}
            <span className="ml-2 font-normal text-primary-700">· {funnel.disbursed_pct ?? 0}% disbursed</span>
          </caption>
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className={`text-left ${th}`}>Stage</th>
              <th className={`text-right ${th}`}>{baseLabel}</th>
              <th className={`text-right ${th}`}>Passed Forward</th>
              <th className={`text-right ${th}`}>WIP</th>
              <th className={`text-right ${th}`}>Rejected</th>
              <th className={`text-right ${th}`}>Completed</th>
            </tr>
          </thead>
          <tbody>
            {funnel.rows.map((r, i) => (
              <tr key={r.stage} className="border-b border-gray-50 hover:bg-gray-50/60">
                <td className={`px-5 py-3 ${i === last ? "font-semibold text-emerald-700" : "text-gray-700"}`}>{r.stage}</td>
                <td className="px-5 py-3 text-right font-semibold text-gray-900 tabular-nums">{formatIndian(r.base)}</td>
                <td className="px-5 py-3 text-right">
                  {i === last ? <span className="text-gray-300">—</span> : <CohortCell value={r.passed} pct={r.passed_pct} />}
                </td>
                <td className="px-5 py-3 text-right"><CohortCell value={r.wip} pct={r.wip_pct} tone="text-primary-700" /></td>
                <td className="px-5 py-3 text-right"><CohortCell value={r.rejected} pct={r.rejected_pct} tone="text-red-600" /></td>
                <td className="px-5 py-3 text-right"><CohortCell value={r.completed} pct={r.completed_pct} tone="text-emerald-600" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-400 -mt-3">
        {note ?? <>A cohort funnel over the A.F. paid population. Each stage's AF Base is the previous stage's Passed
        Forward: WIP and Rejected drop out, Passed carries down. Percentages are a share of total A.F.
        paid, not of the previous stage, so the whole table reads against one denominator. It cannot
        exceed 100% and cannot climb back up, which makes it the right view for a strict "how many of
        these A.F. payers actually disbursed" question. WIP + Rejected + Completed across all stages
        add up to the total. Only the date range affects it.</>}
      </p>
    </>
  );
}

const USER_TYPES = [
  { key: "total",  label: "Total Users" },
  { key: "fresh",  label: "Fresh Users" },
  { key: "repeat", label: "Repeat Users" },
];

// Two different questions. Activity counts what happened in the range from
// the same tables as the KPI cards, so its numbers tie to the dashboard.
// Cohort counts the users who signed up in the range and how far they got,
// from the Total Application Report, so it ties to the ops export.
const MODES = [
  { key: "activity", label: "Activity in range", hint: "matches the KPI cards" },
  { key: "cohort",   label: "By sign-up cohort", hint: "matches the application report" },
];

// 13 stages, dark -> light down the journey.
const STAGE_COLORS = [
  "#001A31", "#00284A", "#003663", "#00457F", "#1A70BE", "#2F8EE0",
  "#54A2E5", "#7FB8EA", "#FFBE5C", "#FFA723", "#F68A12", "#EC6206", "#C24D05",
];

const pct = (n) => (n == null ? "—" : `${n.toFixed(1)}%`);
const NO_CONVERSION_HINT =
  "Activity counts include earlier sign-ups, so this stage is not a subset of the previous one. Use By sign-up cohort for conversion.";

// Each preset returns the [from, to] pair it selects, so the same definition
// both applies the range and decides whether the button is highlighted.
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
};

const DATE_PRESETS = [
  { label: "Today",        range: () => [todayStr, todayStr] },
  { label: "Yesterday",    range: () => [yesterdayStr, yesterdayStr] },
  { label: "Last 7 Days",  range: () => [daysAgo(6), todayStr] },
  { label: "Last 30 Days", range: () => [daysAgo(29), todayStr] },
  { label: "MTD",          range: () => [monthStartStr(), todayStr] },
  { label: "All Time",     range: () => ["", ""] },
];

/**
 * Stage breakdown for one status row of the standing table. Rendered as a
 * dialog rather than expanded rows so the status table keeps its report shape.
 */
function StageBreakdownModal({ title, subtitle, tone, rows, total, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const max = Math.max(...rows.map((r) => r.count), 1);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-8 overflow-y-auto"
      role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative card w-full max-w-xl my-4 overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-gray-100">
          <div>
            <h3 className={`font-semibold ${tone}`}>{title}</h3>
            <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>
          </div>
          <button onClick={onClose} aria-label="Close"
            className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">
            No stage breakdown available for this range.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stage</th>
                <th className="text-right px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Count</th>
                <th className="text-right px-5 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Share</th>
                <th className="px-5 py-2.5 w-1/3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.step_code} className="border-b border-gray-50">
                  <td className="px-5 py-2.5 text-gray-700">{r.stage}</td>
                  <td className="px-5 py-2.5 text-right font-semibold text-gray-900 tabular-nums">
                    {formatIndian(r.count)}
                  </td>
                  <td className="px-5 py-2.5 text-right text-gray-500 tabular-nums">
                    {total ? `${((r.count / total) * 100).toFixed(1)}%` : "—"}
                  </td>
                  <td className="px-5 py-2.5">
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-current opacity-70"
                        style={{ width: `${(r.count / max) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-200 bg-gray-50 font-bold text-gray-900">
                <td className="px-5 py-3">Total</td>
                <td className="px-5 py-3 text-right tabular-nums">{formatIndian(total)}</td>
                <td className="px-5 py-3 text-right">100%</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </div>
    </div>
  );
}

export default function FunnelPage() {
  const [userType, setUserType] = useState("total");
  const [mode, setMode] = useState("activity");
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);
  // Which standing status row has its stage breakdown open, if any.
  const [breakdown, setBreakdown] = useState(null);
  const isCohort = mode === "cohort";

  // 300s, not the 30s default — polling faster than the query runs is waste.
  const stagesQuery = useFunnelStages(dateFrom, dateTo, mode);
  const monthlyQuery = useFunnelMonthly();
  // Snapshot of where A.F. paid applications stand now. Shares the page's date
  // range but not its mode — "where is it now" has no activity/cohort reading.
  const standingQuery = useFunnelStanding(dateFrom, dateTo);
  const funnel = stagesQuery.data;
  const monthly = monthlyQuery.data || [];
  const standing = standingQuery.data;

  const refresh = () => {
    stagesQuery.refetch();
    monthlyQuery.refetch();
    standingQuery.refetch();
  };

  if (!funnel && stagesQuery.isError) {
    return (
      <div className="space-y-4">
        <h1 className="page-title">Conversion Funnel</h1>
        <ErrorState error={stagesQuery.error} onRetry={stagesQuery.refetch} />
      </div>
    );
  }

  if (!funnel) {
    return (
      <div className="space-y-4">
        <h1 className="page-title">Conversion Funnel</h1>
        <LoadingSpinner />
        <p className="text-center text-xs text-gray-400">
          Building the funnel from the Total Application Report — usually under ten seconds.
        </p>
      </div>
    );
  }

  const isSplit = userType !== "total";
  const anchorIdx = funnel.stages.findIndex((s) => s.splittable);

  // Rows for the selected user type. Stages above A.F. Paid have no split, so
  // in Fresh/Repeat they show the total and are flagged rather than faked.
  const rows = funnel.stages.map((s, i) => {
    const notSplit = isSplit && !s.splittable;
    return {
      ...s,
      value: isSplit && s.splittable ? s[userType] : s.journeys,
      notSplit,
      idx: i,
    };
  });

  // Conversions are recomputed for the selected type. In Fresh/Repeat the
  // denominator is A.F. Paid, since sign-ups cannot be split.
  const base = isSplit ? rows[anchorIdx]?.value : rows[0]?.value;
  // Activity mode counts events in the range, including people who signed up
  // earlier, so a stage is not a subset of the one before it (Today: A.F. Paid
  // 1,584 vs Sign-ups 1,039). A conversion % there is not a conversion: show
  // "—" and point to cohort mode, where every stage is <= the previous one.
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    const comparable = isCohort && !r.notSplit && prev && !prev.notSplit;
    r.stagePct = comparable && prev.value ? (r.value / prev.value) * 100 : null;
    r.overallPct =
      isCohort && !r.notSplit && base ? (r.value / base) * 100 : null;
  });

  const rangeLabel = !dateFrom || !dateTo ? "All Time"
    : dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;

  // Standing table, grouped the way the ops report reads it: Rejected and
  // Disbursement as one line each, In Progress broken out by the step the
  // application is waiting on. Stages stay in journey order, and a step with
  // nobody on it is dropped rather than shown as a zero.
  const standingRangeLabel = !dateFrom || !dateTo ? "(all time)"
    : dateFrom === dateTo ? `on ${dateFrom}` : `from ${dateFrom} to ${dateTo}`;

  // Per-stage detail behind the collapsed status rows. Rejected is the one that
  // matters operationally — it says where applications are dying.
  const byStatus = (field) => (!standing ? [] : standing.stages
    .filter((s) => s[field] > 0)
    .map((s) => ({ stage: s.stage, step_code: s.step_code, count: s[field] })));

  const standingGroups = !standing ? [] : [
    {
      key: "rejected",
      label: "Rejected",
      tone: "text-red-600",
      rows: [{ stage: null, count: standing.summary.rejected }],
      // Clicking the collapsed row opens this breakdown.
      detail: byStatus("rejected"),
      detailTotal: standing.summary.rejected,
    },
    {
      key: "in_progress",
      label: "In Progress",
      tone: "text-primary-700",
      rows: byStatus("in_progress"),
    },
    {
      key: "completed",
      label: "Disbursement",
      tone: "text-emerald-600",
      rows: [{ stage: null, count: standing.summary.completed }],
      detail: byStatus("completed"),
      detailTotal: standing.summary.completed,
    },
  ].filter((g) => g.rows.length > 0);

  const openGroup = standingGroups.find((g) => g.key === breakdown);

  const anchorLabel = isSplit ? "A.F. Paid" : "Sign-ups";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Conversion Funnel</h1>
        <LiveBadge lastUpdated={stagesQuery.lastUpdated} onRefresh={refresh} />
      </div>

      {/* Date Range Filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">From</span>
          <input type="date" value={dateFrom} max={dateTo}
            onChange={e => setDateFrom(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">To</span>
          <input type="date" value={dateTo} min={dateFrom} max={todayStr}
            onChange={e => setDateTo(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        {DATE_PRESETS.map((p) => {
          const [from, to] = p.range();
          const active = dateFrom === from && dateTo === to;
          return (
            <button
              key={p.label}
              onClick={() => { setDateFrom(from); setDateTo(to); }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? "bg-primary-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {p.label}
            </button>
          );
        })}
        <button onClick={() => { setDateFrom(todayStr); setDateTo(todayStr); }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200">
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <span className="text-xs text-primary-600 font-medium bg-primary-50 px-3 py-1.5 rounded-lg">Showing: {rangeLabel}</span>
        {stagesQuery.isFetching && <span className="text-xs text-gray-400">Refreshing…</span>}
      </div>

      {/* Funnel mode: what a stage count means */}
      <div className="flex items-center gap-2 flex-wrap">
        <TrendingDown className="w-4 h-4 text-gray-400" />
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mr-1">Count</span>
        {MODES.map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            title={m.hint}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === m.key
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {m.label}
          </button>
        ))}
        <span className="text-xs text-gray-400">
          {isCohort
            ? "Users who signed up in the range, and how far their latest application got."
            : "Sign-ups, fees and disbursals that happened in the range — same numbers as the KPI cards."}
        </span>
      </div>

      {/* Sign-up cohort funnel (02-Dec-2026): same table as the A.F. paid cohort
          funnel, over the users who signed up in the range. */}
      {isCohort && funnel?.cohort_table?.rows?.length > 0 && (
        <AfCohortFunnel
          funnel={funnel.cohort_table}
          rangeLabel={rangeLabel}
          title="Sign-up Cohort Funnel"
          baseLabel="Base"
          caption={<>Signed up {rangeLabel} · {formatIndian(funnel.cohort_table.total)} users</>}
          note={<>The users who signed up in the range, walked down the journey to where their latest
            application is now. Each stage's Base is the previous stage's Passed Forward; WIP (still at
            that stage, or not yet placed on a step) and Rejected drop out. Percentages are a share of
            everyone who signed up, so the table cannot exceed 100% or climb back up, and WIP + Rejected
            + Completed add up to the sign-ups.</>}
        />
      )}

      {/* Global User Type filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <Users className="w-4 h-4 text-gray-400" />
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider mr-1">User Type</span>
        {USER_TYPES.map((t) => (
          <button
            key={t.key}
            onClick={() => setUserType(t.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              userType === t.key
                ? "bg-primary-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {t.label}
          </button>
        ))}
        {isSplit && (
          <span className="text-xs text-accent-700 bg-accent-50 border border-accent-200 px-3 py-1.5 rounded-lg">
            Split available from A.F. Paid onward
          </span>
        )}
      </div>

      {/* Table 1 — user type comparison */}
      <SectionHeader icon={Users} title="User Type Comparison" />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {["User Type", "Sign-ups", "A.F Paid", "KYC/Offer", "Disbursed", "Overall Conversion"].map((h, i) => (
                <th key={h} className={`px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {USER_TYPES.map((t, i) => {
              const s = funnel.summary[t.key];
              return (
                <tr key={t.key}
                  className={`${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"} ${userType === t.key ? "ring-1 ring-inset ring-primary-200 bg-primary-50/40" : ""}`}>
                  <td className="px-5 py-3 font-semibold text-gray-800">{t.label}</td>
                  <td className="px-5 py-3 text-right text-gray-900">
                    {s.signups != null ? formatIndian(s.signups)
                      : <span className="text-gray-300" title="Sign-ups cannot be split — repeat status is only known once the assessment fee is paid">—</span>}
                  </td>
                  <td className="px-5 py-3 text-right text-gray-900">{formatIndian(s.af_paid)}</td>
                  <td className="px-5 py-3 text-right text-gray-900">{formatIndian(s.kyc)}</td>
                  <td className="px-5 py-3 text-right font-semibold text-gray-900">{formatIndian(s.disbursed)}</td>
                  <td className="px-5 py-3 text-right">
                    <span className="font-bold text-gray-900">{pct(s.overall)}</span>
                    <span className="block text-[11px] text-gray-400">of {s.anchor}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-400 -mt-3">
        Fresh + Repeat equals Total at every stage where the split exists. Repeat means the user
        already had a loan when this application began, which is only known from A.F. Paid onward,
        so Fresh/Repeat conversion is measured from there.
        {isCohort && (
          <>
            {" "}In cohort mode a repeat user sits in the cohort of their <em>original</em> sign-up
            day, so for a recent range Repeat will be near zero; use a wide range to see it.
          </>
        )}
      </p>

      {/* Stage table */}
      <SectionHeader icon={TrendingDown} title="Funnel Stage Metrics" />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Funnel Stage</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Users</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide"
                title="Users whose latest application was rejected at this stage. They completed every earlier stage and are counted there.">
                Rejected Here
              </th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stage Conversion</th>
              <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Overall Conversion</th>
              <th className="px-5 py-3 w-1/4" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.step_code} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}>
                <td className="px-5 py-3 font-medium text-gray-700">
                  {r.stage}
                  {r.notSplit && (
                    <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                      TOTAL ONLY
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right font-bold text-gray-900">{formatIndian(r.value)}</td>
                <td className="px-5 py-3 text-right">
                  {r.rejected_here > 0
                    ? <span className="font-semibold text-red-600">{formatIndian(r.rejected_here)}</span>
                    : <span className="text-gray-300">—</span>}
                </td>
                <td className="px-5 py-3 text-right">
                  {r.stagePct == null ? <span className="text-gray-300 cursor-help" {...(isCohort ? {} : { title: NO_CONVERSION_HINT, "aria-label": NO_CONVERSION_HINT })}>—</span> : (
                    <span className={r.stagePct > 100 ? "text-accent-700 font-semibold" : "text-gray-700"}>
                      {pct(r.stagePct)}
                      {r.stagePct > 100 && (
                        <AlertTriangle className="inline w-3 h-3 ml-1 -mt-0.5"
                          aria-label="Higher than the preceding stage — these steps are not strictly sequential" />
                      )}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-right text-gray-700"
                  title={isCohort ? undefined : NO_CONVERSION_HINT}>{pct(r.overallPct)}</td>
                <td className="px-5 py-3">
                  <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div className="h-full rounded-full"
                      style={{
                        width: `${Math.min((r.value / (base || 1)) * 100, 100)}%`,
                        background: STAGE_COLORS[r.idx % STAGE_COLORS.length],
                      }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-400 -mt-3">
        Overall Conversion is measured against {anchorLabel}.{" "}
        {isCohort ? (
          <>
            Source: the Total Application Report, cohorted by sign-up day (IST). A user is counted as
            having passed every stage before the one they are currently on; "Rejected Here" shows
            where rejected users stopped. The drop from one stage to the next is rejections at that
            stage plus users still pending or abandoned there. Because this counts who <em>signed up</em>{" "}
            in the range, Disbursed will be lower than the KPI card, which counts disbursals that{" "}
            <em>happened</em> in the range — switch to "Activity in range" to match the cards.
          </>
        ) : (
          <>
            Each stage counts events that happened in the range: Sign-ups, A.F. Paid and Disbursed
            come from the same tables as the KPI cards and match them exactly; the other stages come
            from journey step completions. This is throughput, not a cohort, so a stage can exceed the
            one before it (a journey that reached NACH yesterday can disburse today). Conversion % is
            therefore shown only in By sign-up cohort mode. "Rejected Here" counts applications
            rejected at that stage in the range.
          </>
        )}
      </p>

      {/* Current standing — a snapshot, not throughput */}
      <SectionHeader icon={MapPin} title="Current Standing of A.F. Paid Applications" />
      {standingQuery.isError && !standing ? (
        <ErrorState error={standingQuery.error} onRetry={standingQuery.refetch} compact />
      ) : !standing ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <caption className="caption-top bg-primary-50 border-b border-primary-100 px-5 py-2.5 text-sm font-semibold text-primary-900">
                A.F. paid {standingRangeLabel}
              </caption>
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Stage</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Count</th>
                </tr>
              </thead>
              <tbody>
                {standingGroups.map((g) => (
                  g.rows.map((row, i) => (
                    <tr key={`${g.key}-${row.step_code || "all"}`}
                      className={`border-b border-gray-50 ${i === 0 ? "border-t border-gray-100" : ""}`}>
                      {/* One Status cell spanning the group, as in the ops report.
                          Collapsed statuses open their per-stage breakdown. */}
                      {i === 0 && (
                        <td rowSpan={g.rows.length}
                          className={`px-5 py-3 align-middle font-semibold ${g.tone}`}>
                          {g.detail?.length ? (
                            <button type="button" onClick={() => setBreakdown(g.key)}
                              title={`Show the ${g.label.toLowerCase()} breakdown by stage`}
                              className="inline-flex items-center gap-1.5 rounded hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
                              {g.label}
                              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                            </button>
                          ) : g.label}
                        </td>
                      )}
                      <td className="px-5 py-3 text-gray-600">
                        {row.stage || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-gray-900 tabular-nums">
                        {formatIndian(row.count)}
                      </td>
                    </tr>
                  ))
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gray-200 bg-gray-50 font-bold text-gray-900">
                  <td className="px-5 py-3">Total</td>
                  <td className="px-5 py-3 text-gray-300">—</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatIndian(standing.summary.placed)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-gray-400 -mt-3">
            A snapshot, not throughput: every application that paid an assessment fee in the range is
            counted exactly once, by where it stands <em>now</em> — so the three statuses sum to the
            total instead of decaying down the funnel. Rejected and Disbursement are totals; In
            Progress is split by the step the application is waiting on, in journey order. A step with
            nobody waiting on it is omitted. This does not change when you switch Activity/Cohort
            above — only the date range affects it. Source: the A.F. report export joined to the
            journey workflow.
            {standing.summary.unmatched > 0 && (
              <>
                {" "}{formatIndian(standing.summary.unmatched)} of{" "}
                {formatIndian(standing.summary.total)} A.F. payments have no journey workflow yet and
                are excluded from the stages above.
              </>
            )}
          </p>
        </>
      )}

      {/* A.F. paid cohort funnel (02-Dec-2026): same A.F.-paid population as the standing table,
          walked down the journey. Every % is a share of total A.F. paid, so it never exceeds 100%. */}
      {standing?.cohort_funnel?.rows?.length > 0 && (
        <AfCohortFunnel funnel={standing.cohort_funnel} rangeLabel={standingRangeLabel} />
      )}

      {openGroup && (
        <StageBreakdownModal
          title={`${openGroup.label} by stage`}
          subtitle={`A.F. paid ${standingRangeLabel} — where each application stopped`}
          tone={openGroup.tone}
          rows={openGroup.detail}
          total={openGroup.detailTotal}
          onClose={() => setBreakdown(null)}
        />
      )}

      {/* Monthly Table */}
      <SectionHeader icon={BarChart3} title="Monthly Breakdown" />
      {monthlyQuery.isError && !monthlyQuery.data ? (
        <ErrorState error={monthlyQuery.error} onRetry={monthlyQuery.refetch} compact />
      ) : (
        <DataTable
          columns={[
            { key: "month",     label: "Month",                render: v => fmtMonth(v) },
            { key: "signups",   label: "Sign Ups",             render: v => formatIndian(v) },
            { key: "kyc",       label: "Profile Submitted",    render: v => formatIndian(v) },
            { key: "fees_paid", label: "Assessment Fee Paid",  render: v => formatIndian(v) },
            { key: "loans",     label: "Loan Applied",         render: v => formatIndian(v) },
            { key: "disbursed", label: "Loans Disbursed",      render: v => formatIndian(v) },
          ]}
          data={[...monthly].reverse()}
          maxHeight={400}
        />
      )}
    </div>
  );
}
