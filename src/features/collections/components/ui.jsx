import { Download } from "lucide-react";
import KPICard from "@/components/common/KPICard";
import { ML, P, ok } from "../lib/format";

/*
 * Small building blocks of the Collections MIS tabs, in the dashboard's look
 * (same classes as FilterBar / PageBar / SectionTable).
 */

export const box = "flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-sm";
export const dateInput = "text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer";
export const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const btnPrimary = `${btn} bg-primary-600 text-white hover:bg-primary-700`;
export const btnGhost = `${btn} bg-gray-100 text-gray-600 hover:bg-gray-200`;
export const btnSm = "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors";

/** Segmented control: options = [[value, label, title?]]. */
export function Seg({ value, options, onChange, size = "md", label }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap rounded-xl bg-gray-100 p-1 shadow-sm">
      {options.map(([v, text, title]) => (
        <button
          key={v}
          type="button"
          title={title}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`${size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"} rounded-lg font-semibold transition-colors ${
            value === v ? "bg-primary-600 text-white" : "text-gray-600 hover:text-gray-900"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Good (bold dark green) / bad (bold dark red) text. */
export function Tone({ tone, children }) {
  const c = tone === "good" ? "text-emerald-800 font-bold" : tone === "bad" ? "text-red-800 font-bold" : "";
  return <span className={c}>{children}</span>;
}

/** "Fresh ₹x L (p%) / Repeat ₹y L (q%)" lines under a card value. */
export function FreshRepeat({ f, r, pf, pr }) {
  return (
    <div className="mt-2 pt-2 border-t border-dashed border-gray-200 space-y-0.5 text-xs text-gray-500">
      <div>Fresh <b className="text-gray-800">{ML(f)}</b>{ok(pf) && ` (${P(pf)})`}</div>
      <div>Repeat <b className="text-gray-800">{ML(r)}</b>{ok(pr) && ` (${P(pr)})`}</div>
    </div>
  );
}

const THEME = { good: "green", warn: "amber", bad: "red", "": "blue" };

/** KPI card (the app's KPICard) with the portal's tones. */
export function Card({ title, value, sub, tone = "", icon, children }) {
  return (
    <KPICard size="sm" theme={THEME[tone] || "blue"} icon={icon} label={title} value={value} subtitle={sub}>
      {children}
    </KPICard>
  );
}

export function Cards({ children }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">{children}</div>;
}

/** A titled card section with tools on the right and a short explanation. */
export function Section({ title, tools, note, children }) {
  return (
    <section className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[15px] font-bold text-gray-900">{title}</h3>
        {tools && <div className="flex flex-wrap items-center gap-2">{tools}</div>}
      </div>
      <div className="p-5 space-y-3">
        {note && <p className="text-xs text-gray-500 leading-relaxed">{note}</p>}
        {children}
      </div>
    </section>
  );
}

export function Callout({ title, sub }) {
  return (
    <div className="rounded-xl bg-primary-50 px-4 py-3">
      <div className="text-sm font-bold text-gray-900">{title}</div>
      <div className="text-xs text-gray-500 mt-0.5">{sub}</div>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="card px-5 py-10 text-center text-sm text-gray-400">{children}</div>;
}

/** Collected vs unpaid mini bar. */
export function MixBar({ collected, unpaid }) {
  const t = collected + unpaid;
  const c = t ? (100 * collected) / t : 0;
  return (
    <div className="inline-flex h-2.5 w-16 rounded-full overflow-hidden bg-gray-100 align-middle" title={`${P(c)} collected`}>
      <i style={{ width: `${c.toFixed(1)}%` }} className="bg-primary-700" />
      <b style={{ width: `${(100 - c).toFixed(1)}%` }} className="bg-amber-400" />
    </div>
  );
}

export function ExcelButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className={btnSm} title="Download this table as Excel">
      <Download className="w-3 h-3" /> Excel
    </button>
  );
}
