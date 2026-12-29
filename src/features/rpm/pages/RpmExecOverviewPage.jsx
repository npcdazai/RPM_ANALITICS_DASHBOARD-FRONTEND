import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Banknote, CreditCard, Download, IndianRupee, Percent, TrendingUp, UserPlus,
} from "lucide-react";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import { fmt } from "@/features/intel/lib/intelFormat";
import { downloadTables } from "@/features/collections/lib/xlsx";
import { useRpmExecOverview } from "@/features/rpm/api";
import { useRpmFilter, withSharedFilters } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { sectionKind, targetLines } from "@/features/rpm/lib/targetLines";

const CARD_LOOK = [
  [UserPlus, "purple"], [CreditCard, "blue"], [Banknote, "navy"],
  [IndianRupee, "sunset"], [Percent, "green"], [TrendingUp, "orange"],
];
const SHADES = ["bg-primary-700", "bg-primary-600", "bg-primary-500", "bg-primary-400"];
const ORDER = ["target", "funnel", "bridge", "attention", "table", "other"];

function Seg({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-gray-100 p-0.5">
      {/* 4th item: a "why not" note -> the option is shown disabled with it as tooltip */}
      {options.map(([k, l, title, off]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} title={off || title}
          disabled={Boolean(off)} aria-disabled={Boolean(off) || undefined} onClick={() => onChange(k)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
            value === k ? "bg-white text-primary-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function xlsx(section) {
  const cols = section.columns || [];
  downloadTables(`rpm_overview_${String(section.title || "table").replace(/[^\w]+/g, "_").slice(0, 40)}.xlsx`, [{
    name: String(section.title || "Table").slice(0, 31),
    title: section.title,
    head: cols.map((c) => c.label || c.key),
    rows: (section.rows || []).map((r) => cols.map((c) => {
      const v = r[c.key ?? c.line];
      return v === null || v === undefined ? "" : v;
    })),
    xkinds: cols.map((c) => (c.fmt === "pct" ? "P" : c.fmt === "text" ? "" : "N")),
  }], [["Downloaded", new Date().toLocaleString("en-IN")]]);
}

function Card({ title, note, section, children }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-gray-100">
        <h2 className="text-sm font-semibold text-gray-700">{title}</h2>
        {section && (section.rows || []).length > 0 && (
          <button type="button" onClick={() => xlsx(section)}
            className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50">
            <Download className="w-3.5 h-3.5" />Download (Excel)
          </button>
        )}
      </div>
      {children}
      {note && <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{note}</div>}
    </div>
  );
}

function TargetTable({ s }) {
  const cols = s.columns || [];
  return (
    <Card title={s.title} note={s.note} section={s}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 border-b border-gray-200">
              {cols.map((c, i) => (
                <th key={c.key} className={`px-3 py-2 font-medium whitespace-nowrap ${i ? "text-right" : "text-left"}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(s.rows || []).map((r, ri) => (
              <tr key={ri} className="border-b border-gray-100">
                {cols.map((c, i) => {
                  const v = r[c.key];
                  const tone = c.key === "pct_of_target" && typeof v === "number"
                    ? (v >= 100 ? "text-emerald-700 font-semibold" : v < 90 ? "text-red-600 font-semibold" : "text-amber-700")
                    : c.key === "rel" && typeof v === "number" ? (v >= 0 ? "text-emerald-700" : "text-red-600") : "";
                  return (
                    <td key={c.key} className={`px-3 py-2 tabular-nums ${i ? "text-right" : "font-medium text-gray-800"} ${tone}`}>
                      {fmt(v, c.fmt, r)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function FunnelBlock({ s }) {
  const rows = s.rows || [];
  const top = Math.max(1, ...rows.map((r) => Number(r.value) || 0));
  return (
    <Card title={s.title} note={s.note}>
      <ol className="p-5 space-y-2" aria-label={s.title}>
        {rows.map((r, i) => (
          <li key={r.key || i} className="space-y-1">
            <div className={`${SHADES[i % SHADES.length]} text-white rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap`}
              style={{ width: `${Math.max(0, (100 * (Number(r.value) || 0)) / top)}%`, minWidth: "12rem" }}>
              {r.label} {fmt(r.value, "int")}
            </div>
            {r.note && <p className="text-xs text-gray-500 pl-3">↓ {r.note}</p>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function BridgeBlock({ s }) {
  const rows = s.rows || [];
  return (
    <Card title={s.title} note={s.note} section={s}>
      <ul className="divide-y divide-gray-100">
        {rows.map((r, i) => {
          const last = i === rows.length - 1 || r.total || r.bold;
          return (
            <li key={i} className={`flex items-center justify-between px-5 py-2 text-sm ${last ? "bg-primary-50/60 font-semibold" : ""}`}>
              <span className={last ? "text-gray-900" : "text-gray-600"}>{r.line}</span>
              <span className={`tabular-nums ${typeof r.amount === "number" && r.amount < 0 ? "text-red-600" : "text-gray-800"}`}>
                {fmt(r.amount, "inr")}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function AttentionBlock({ s }) {
  const { search } = useLocation();
  const rows = (s.rows || []).slice(0, 6);
  return (
    <Card title={s.title}>
      {!rows.length ? (
        <p className="px-5 py-4 text-sm text-gray-400">{s.empty || "Nothing needs attention right now."}</p>
      ) : (
        <ul className="grid gap-3 p-5 sm:grid-cols-2">
          {rows.map((r, i) => {
            const warn = r.level === "warn";
            const cls = `flex flex-col gap-1 rounded-xl border p-3.5 text-sm ${
              warn ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"} ${r.link ? "hover:border-primary-300" : ""}`;
            const body = (
              <>
                <strong className="text-gray-900">{r.item}</strong>
                <span className="text-gray-600">{r.note}{r.link ? " →" : ""}</span>
              </>
            );
            return (
              <li key={i}>
                {r.link ? <Link to={withSharedFilters(r.link, search)} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/**
 * Overview → Overview tab (24-Dec-2026, contract O): port of the QuickMoney
 * redesign's executive overview. Opens on event dates, this month (MTD); six
 * target cards as 3 + 3; then Target vs actual, Funnel, Money bridge, Needs
 * attention. The live day is the "Live today" tab.
 */
export default function RpmExecOverviewPage() {
  const rpmF = useRpmFilter("MTD", { fromStorage: false });
  const [params, setParams] = useSearchParams();
  const basis = params.get("basis") === "cohort" ? "cohort" : "event";
  const asOf = params.get("as_of") === "range_end" ? "range_end" : "now";
  const setParam = (k, v, dflt) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (v === dflt) n.delete(k); else n.set(k, v);
    return n;
  }, { replace: true });

  const q = useRpmExecOverview(rpmF.filter, { basis, asOf });
  const d = q.data || {};
  const kpis = (d.kpis || []).slice(0, 6);
  const sections = [...(d.sections || [])].sort((a, b) => ORDER.indexOf(sectionKind(a)) - ORDER.indexOf(sectionKind(b)));
  const notReady = q.isError && [404, 405, 501].includes(q.error?.response?.status);
  const basisUsed = d.period?.basis_used;
  /* Cohort basis: the backend accepts it but answers basis_used = "event"
     until it is built. Then the option is disabled with a tooltip (no
     notice); it switches on by itself once the server answers "cohort" or
     lists it in period.bases / period.cohort_supported. */
  const cohortOk = basisUsed === "cohort" || d.period?.cohort_supported === true
    || (Array.isArray(d.period?.bases) && d.period.bases.includes("cohort"));
  const cohortOff = cohortOk ? undefined
    : "Signup cohort: not available on this page yet (the server computes event dates only)";
  const shownBasis = basisUsed || (cohortOk ? basis : "event");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Overview</h1>
          {d.period?.d0 && (
            <p className="text-sm text-gray-500 mt-1">
              {d.period.d0} to {d.period.d1}{d.period.mtd ? " · month to date" : ""} · {basisUsed || basis} dates
            </p>
          )}
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <RpmFilterBar f={rpmF} endpoints={["/rpm/overview/exec"]} responses={[q.data]}
        extra={(
          <>
            <Seg label="Basis" value={shownBasis} onChange={(v) => setParam("basis", v, "event")}
              options={[["event", "Event dates", "each step counted on its own date"],
                ["cohort", "Signup cohort", "steps of the journeys that started in the dates", cohortOff]]} />
            <Seg label="As of" value={asOf} onChange={(v) => setParam("as_of", v, "now")}
              options={[["now", "As of now"], ["range_end", "As of range end"]]} />
          </>
        )} />

      {notReady ? (
        <div className="card p-6 text-sm text-gray-500">
          Not available yet: the server does not provide /api/rpm/overview/exec. The &quot;Live today&quot; and
          &quot;By lender&quot; tabs work meanwhile.
        </div>
      ) : q.isError && !q.data ? (
        <div className="card p-6 text-sm text-gray-500">
          Could not load the overview. <button type="button" onClick={() => q.refetch()}
            className="font-semibold text-primary-600 hover:underline">Retry</button>
        </div>
      ) : (
        <>
          <div className="kpi-grid kpi-grid--thirds" data-testid="exec-kpis">
            {(q.isPending ? Array.from({ length: 6 }, () => null) : kpis).map((k, i) => {
              const [Icon, theme] = CARD_LOOK[i % CARD_LOOK.length];
              if (!k) return <KPICard key={i} loading icon={Icon} theme={theme} />;
              const t = targetLines(k);
              return (
                <KPICard key={k.label} label={k.label} icon={Icon} theme={theme}
                  value={k.value === null || k.value === undefined ? "—" : fmt(k.value, k.fmt)}
                  meta={t.meta} progress={t.progress}
                  subtitle={[k.note, ...t.lines].filter(Boolean)} />
              );
            })}
          </div>

          {sections.map((s, i) => {
            const kind = sectionKind(s);
            if (kind === "target") return <TargetTable key={i} s={s} />;
            if (kind === "funnel") return <FunnelBlock key={i} s={s} />;
            if (kind === "bridge") return <BridgeBlock key={i} s={s} />;
            if (kind === "attention") return <AttentionBlock key={i} s={s} />;
            if (s.columns) return <TargetTable key={i} s={s} />;
            return null;
          })}
        </>
      )}
    </div>
  );
}
