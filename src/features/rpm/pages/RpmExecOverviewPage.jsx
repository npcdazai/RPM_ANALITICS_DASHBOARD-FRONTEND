import { Link, useLocation } from "react-router-dom";
import {
  Banknote, CreditCard, Download, IndianRupee, Percent, TrendingUp, UserPlus,
} from "lucide-react";
import KPICard from "@/components/common/KPICard";
import DailyTrend from "@/features/rpm/components/DailyTrend";
import FlowStrip, { FlowByLeadType, FlowByLender, FlowBySource } from "@/features/rpm/components/FlowStrip";
import LiveBadge from "@/components/LiveBadge";
import { downloadTables } from "@/features/collections/lib/xlsx";
import { moneyText } from "@/lib/moneyUnit";
import InfoTip from "@/components/InfoTip";
import { fmtCompact, formatIndian } from "@/lib/format";
import { useRpmCohortPay, useRpmExecOverview, useRpmFlow } from "@/features/rpm/api";
import { shortRange } from "@/features/rpm/lib/flow";
import { useRpmFilter, withSharedFilters } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";
import { fmt, sectionKind, targetLines } from "@/features/rpm/lib/targetLines";

const CARD_LOOK = [
  [UserPlus, "purple"], [CreditCard, "blue"], [Banknote, "navy"],
  [IndianRupee, "sunset"], [Percent, "green"], [TrendingUp, "orange"],
];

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
      {note && <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{moneyText(note)}</div>}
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
                <strong className="text-gray-900">{moneyText(r.item)}</strong>
                <span className="text-gray-600">{moneyText(r.note)}{r.link ? " →" : ""}</span>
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

/** The target table shows the same reading as the cards above it. */
const FLOW_KEY = { signups: "signups", af_paid: "af_paid", disbursed: "disbursed", principal: "disbursed_amount" };
const withFlow = (s, f) => (!f ? s : { ...s, rows: s.rows.map((r) => {
  const v = f[FLOW_KEY[r.key]];
  return v == null ? r : { ...r, actual: v, pct_of_target: r.target ? Number(((100 * v) / r.target).toFixed(1)) : r.pct_of_target };
}) });

/**
 * Home: the business on one page. Cards (click for what is behind them), the
 * days, who brought the customers, lenders, repayment, targets, what needs attention.
 */
export default function RpmExecOverviewPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const { search } = useLocation();
  const q = useRpmExecOverview(filter, { basis: "event", asOf: "now" });
  const pay = useRpmCohortPay(filter, shortRange(filter));
  const flow = useRpmFlow(filter);
  const d = q.data || {};
  // The first three (sign-ups, AF, disbursed) are in the flow strip, with their targets.
  const kpis = (d.kpis || []).slice(3, 6);
  const targetsFor = Object.fromEntries((d.kpis || []).slice(1, 3).filter((k) => k.target).map((k) => [
    k.key, [`${fmt(k.target, k.fmt)} target \u00b7 ${k.pct_of_target}% done`]]));
  const by = Object.fromEntries((d.sections || []).map((s) => [sectionKind(s), s]));
  const p = shortRange(filter) ? pay.data?.total : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Overview</h1>
          {d.period?.d0 && <p className="text-sm text-gray-500 mt-1">{d.period.d0} to {d.period.d1}{d.period.mtd ? " · month to date" : ""}</p>}
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>
      <RpmFilterBar f={rpmF} endpoints={["/rpm/overview/exec"]} responses={[q.data]} />

      <FlowStrip filter={filter} extra={targetsFor} />

      {q.isError && !q.data ? (
        <div className="card p-6 text-sm text-gray-500">
          Could not load targets and money. <button type="button" onClick={() => q.refetch()}
            className="font-semibold text-primary-600 hover:underline">Retry</button>
        </div>
      ) : (
        <div className="kpi-grid kpi-grid--thirds" data-testid="exec-kpis">
          {(q.isPending ? Array.from({ length: 3 }, () => null) : kpis).map((k, i) => {
            const [Icon, theme] = CARD_LOOK[(i + 3) % CARD_LOOK.length];
            if (!k) return <KPICard key={i} loading icon={Icon} theme={theme} />;
            const t = targetLines(k);
            return (
              <KPICard key={k.label} label={k.label} icon={Icon} theme={theme}
                value={k.value === null || k.value === undefined ? "—" : fmt(k.value, k.fmt)}
                meta={t.meta} progress={t.progress} subtitle={[moneyText(k.note), ...t.lines].filter(Boolean)} />
            );
          })}
        </div>
      )}

      <DailyTrend filter={filter} />
      <FlowByLeadType filter={filter} />
      <FlowBySource filter={filter} />
      <FlowByLender filter={filter} />

      {p && p.due > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
            Repayment of loans due in these dates
            <InfoTip>Loans whose due date fell in the dates and before today. Click a card for customer groups.</InfoTip>
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[["Loans due", formatIndian(p.due), `${fmtCompact(p.due_amount)} to be paid`, "purple", "/rapidmoney/repayments"],
              ["Paid on time", `${p.on_time_pct}%`, `${formatIndian(p.on_time)} loans`, "green", "/rapidmoney/repayments"],
              ["Overdue now", `${p.overdue_pct}%`, `${formatIndian(p.overdue)} loans · ${fmtCompact(p.overdue_amount)}`, "amber", "/rapidmoney/npa?tab=groups"],
              ["NPA (75+ days)", formatIndian(p.npa), fmtCompact(p.npa_amount), "red", "/rapidmoney/npa"]].map(([l, v, sub, theme, to]) => (
              <KPICard key={l} label={l} value={v} subtitle={sub} theme={theme} size="sm" to={withSharedFilters(to, search)} />
            ))}
          </div>
        </section>
      )}

      {by.target && <TargetTable s={withFlow(by.target, flow.data)} />}
      {by.attention && <AttentionBlock s={by.attention} />}
      {by.bridge && <BridgeBlock s={by.bridge} />}
    </div>
  );
}
