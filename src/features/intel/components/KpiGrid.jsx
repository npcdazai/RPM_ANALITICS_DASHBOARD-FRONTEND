import { TrendingUp } from "lucide-react";
import KPICard from "@/components/common/KPICard";
import { fmt, stdClass, stdForLabel } from "../lib/intelFormat";
import { kpiVisual } from "../lib/kpiVisuals";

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

/**
 * One intel KPI on the shared KPICard. Data mapping only: the label picks the
 * icon and colour family (lib/kpiVisuals), a standard overrides the colour
 * (green = meets it, red = misses it), a pending KPI is dashed and neutral.
 * All styling lives in components/common/KPICard.
 */
export function KpiCard({ kpi, standards }) {
  const st = kpi.fmt === "pct" ? stdForLabel(standards, kpi.label) : null;
  const tone = stdClass(st, kpi.value);
  const pending = kpi.pending;
  const visual = kpiVisual(kpi);
  const theme = pending ? "neutral" : tone === "good" ? "green" : tone === "bad" ? "red" : visual.theme;
  const standardNote = st ? `standard ${st.direction === "lower" ? "≤" : "≥"} ${st.value}%` : null;
  const subtitle = [kpi.note, standardNote].filter(Boolean).join(" · ");
  return (
    <KPICard
      icon={visual.icon}
      theme={theme}
      dashed={pending}
      label={kpi.label}
      value={kpi.value === null || kpi.value === undefined ? null : fmt(kpi.value, kpi.fmt)}
      subtitle={subtitle || undefined}
      badge={pending ? "Pending" : undefined}
    />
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
          <div className="kpi-grid">
            {items.map((kpi, i) => (
              <KpiCard key={`${kpi.label}-${i}`} kpi={kpi} standards={standards} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
