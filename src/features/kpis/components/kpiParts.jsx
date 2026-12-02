import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, Info, Lightbulb, Minus,
} from "lucide-react";
import Breadcrumb from "@/components/Breadcrumb";
import { KPI_BY_KEY, KPI_LIST, STATUS, TONE, changeTone, fmtChange } from "../catalog";

/* ── change vs previous period ─────────────────────────────────────────── */
export function ChangePill({ item, unit, better, size = "sm", title }) {
  const label = fmtChange(item, unit);
  if (!label) return <span className="text-xs text-gray-400" title={title}>no comparison</span>;
  const tone = changeTone(item, unit, better);
  const v = unit === "pct" ? item.change_pp : item.change_pct;
  const Icon = v > 0 ? ArrowUpRight : v < 0 ? ArrowDownRight : Minus;
  return (
    <span title={title}
      className={`inline-flex items-center gap-0.5 rounded-full font-semibold tabular-nums ${TONE[tone].bg} ${TONE[tone].text} ${
        size === "lg" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}>
      <Icon className={size === "lg" ? "w-4 h-4" : "w-3.5 h-3.5"} aria-hidden="true" />
      {label}
    </span>
  );
}

/* ── status: colour + icon + label (never colour alone) ────────────────── */
export function StatusBadge({ status, compact = false }) {
  const s = STATUS[status] ?? STATUS.neutral;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${s.bg} ${s.text} ${s.ring}`}
      title={s.label}>
      <span className={`w-2 h-2 rounded-full ${s.dot}`} aria-hidden="true" />
      {compact ? <span className="sr-only">{s.label}</span> : s.label}
    </span>
  );
}

/* ── chart states ──────────────────────────────────────────────────────── */
export function ChartSkeleton({ height = 280 }) {
  return (
    <div className="w-full rounded-xl bg-gray-50 animate-pulse flex items-end gap-1.5 p-4" style={{ height }} aria-label="Loading chart">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="flex-1 rounded-t bg-gray-200/80" style={{ height: `${25 + ((i * 37) % 60)}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ text = "No data for this selection", hint, height = 200 }) {
  return (
    <div className="w-full flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-4"
      style={{ minHeight: height }}>
      <Info className="w-5 h-5 text-gray-300" aria-hidden="true" />
      <p className="mt-2 text-sm font-medium text-gray-500">{text}</p>
      {hint && <p className="mt-1 text-xs text-gray-400 max-w-sm">{hint}</p>}
    </div>
  );
}

export function Panel({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`card p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-bold text-gray-900">{title}</h2>}
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/* ── breadcrumb + back ─────────────────────────────────────────────────── */
export function PageNav({ crumbs, backTo, backLabel = "Back" }) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {backTo && (
        <button type="button" onClick={() => navigate(backTo)}
          className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 hover:text-primary-700">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {backLabel}
        </button>
      )}
      <div className="flex-1 min-w-0">
        <Breadcrumb items={crumbs.map((c) => ({ ...c, onClick: c.to ? () => navigate(c.to) : undefined }))} />
      </div>
    </div>
  );
}

/* ── KPI switcher (tab menu of every KPI) ──────────────────────────────── */
export function KpiSwitcher({ active, search }) {
  return (
    <nav aria-label="KPIs" className="-mx-1 overflow-x-auto">
      <ul className="flex gap-1.5 px-1 pb-1 min-w-max">
        {KPI_LIST.map((k) => {
          const on = k.key === active;
          const Icon = k.icon;
          return (
            <li key={k.key}>
              <Link to={`/kpi/${k.key}${search}`} aria-current={on ? "page" : undefined}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  on ? "bg-primary-600 text-white shadow-sm" : "bg-white text-gray-600 border border-gray-200 hover:border-primary-200 hover:text-primary-700"}`}>
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />{k.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* ── drivers & insights ────────────────────────────────────────────────── */
const INSIGHT_ICON = { good: CheckCircle2, bad: AlertTriangle, neutral: Lightbulb };
const INSIGHT_COLOR = { good: "text-emerald-600", bad: "text-red-600", neutral: "text-primary-500" };

export function InsightsList({ insights, onItem }) {
  if (!insights?.length) return <EmptyState text="Nothing unusual in this period" height={120} />;
  return (
    <ul className="space-y-2.5">
      {insights.map((it, i) => {
        const Icon = INSIGHT_ICON[it.tone] ?? Info;
        const clickable = onItem && it.dim && it.item;
        return (
          <li key={i} className="flex gap-2.5 text-sm text-gray-700 leading-snug">
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${INSIGHT_COLOR[it.tone] ?? "text-gray-400"}`} aria-hidden="true" />
            <span className="min-w-0">
              {it.text}
              {clickable && (
                <button type="button" onClick={() => onItem(it.dim, it.item)}
                  className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-primary-600 hover:text-primary-800 hover:underline">
                  Explore <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function RelatedKpis({ related, search }) {
  if (!related?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {related.map((r) => {
        const meta = KPI_BY_KEY[r.key];
        const Icon = meta?.icon ?? ArrowRight;
        return (
          <Link key={r.key} to={`/kpi/${r.key}${search}`}
            className="group flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-800">
            <Icon className="w-4 h-4 text-gray-400 group-hover:text-primary-600" aria-hidden="true" />
            {r.label}
            <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-primary-600" aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}
