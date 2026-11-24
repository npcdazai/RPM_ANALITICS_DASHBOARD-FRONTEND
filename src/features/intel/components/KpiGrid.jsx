import { TrendingUp } from "lucide-react";
import { fmt, stdClass, stdForLabel } from "../lib/intelFormat";

/*
 * KPI cards grouped by `group` — same card and heading style as the Executive
 * Overview. KPIs before the first group form an untitled group. Percentage
 * KPIs are coloured against the standards (portal renderKpis, intel.html:385).
 */
function groupKpis(kpis) {
  const groups = [];
  let current = null;
  for (const k of kpis || []) {
    if (k.group || !current) {
      current = { group: k.group || "", items: [] };
      groups.push(current);
    }
    current.items.push(k);
  }
  return groups;
}

export function KpiCard({ kpi, standards }) {
  const st = kpi.fmt === "pct" ? stdForLabel(standards, kpi.label) : null;
  const tone = stdClass(st, kpi.value);
  const pending = kpi.pending;
  return (
    <div
      className={`card p-4 ${pending ? "border-dashed border-gray-300 bg-gray-50/60" : ""} ${
        tone === "good" ? "ring-1 ring-emerald-200" : tone === "bad" ? "ring-1 ring-red-200" : ""
      }`}
    >
      <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">
        {kpi.label}
        {pending && <span className="ml-1 text-[9px] font-bold text-amber-600">PENDING</span>}
      </p>
      <p
        className={`text-2xl font-extrabold mt-1 ${
          pending ? "text-gray-400" : tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-600" : "text-gray-900"
        }`}
      >
        {kpi.value === null || kpi.value === undefined ? <span className="text-gray-400">—</span> : fmt(kpi.value, kpi.fmt)}
      </p>
      {(kpi.note || st) && (
        <p className="text-[11px] text-gray-500 mt-1">
          {kpi.note}
          {st && ` · standard ${st.direction === "lower" ? "≤" : "≥"} ${st.value}%`}
        </p>
      )}
    </div>
  );
}

export default function KpiGrid({ kpis, standards }) {
  const groups = groupKpis(kpis);
  if (!groups.length) return null;
  return (
    <>
      {groups.map(({ group, items }, gi) => (
        <section key={`${group}-${gi}`} className="space-y-3">
          {group && (
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary-600" />
              <h2 className="text-xs font-bold uppercase tracking-widest text-primary-700">{group}</h2>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {items.map((kpi, i) => (
              <KpiCard key={`${kpi.label}-${i}`} kpi={kpi} standards={standards} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
