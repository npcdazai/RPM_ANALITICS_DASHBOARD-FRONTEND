import { fmt as plain } from "@/features/intel/lib/intelFormat";
import { money } from "@/lib/moneyUnit";

/** Totals in rupees follow the unit picked at the top of the page. */
export const fmt = (v, f, row) => {
  const kind = f === "auto" ? row?.fmt : f;
  return kind === "inr" && v !== null && v !== undefined && v !== "" ? money(v) : plain(v, f, row);
};

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/**
 * Target / projection / previous-period lines of an exec Overview card
 * ({target, pct_of_target, projected, prev, rel}; port of the QuickMoney
 * redesign's targetLines). Cards without these keys get nothing extra.
 */
export function targetLines(kpi) {
  const out = { meta: undefined, lines: [], progress: undefined };
  if (!kpi || !("pct_of_target" in kpi || "prev" in kpi)) return out;
  if (isNum(kpi.target)) {
    out.meta = `${isNum(kpi.pct_of_target) ? `${kpi.pct_of_target.toFixed(1)}% of ` : ""}target ${fmt(kpi.target, kpi.fmt)}`;
    if (isNum(kpi.pct_of_target)) out.progress = Math.max(0, Math.min(100, kpi.pct_of_target));
  } else if ("target" in kpi) {
    out.meta = "no target set";
  }
  if (isNum(kpi.projected)) out.lines.push(`Projected month-end ${fmt(kpi.projected, kpi.fmt)}`);
  if (isNum(kpi.prev)) {
    const rel = isNum(kpi.rel) ? ` (${kpi.rel >= 0 ? "+" : ""}${kpi.rel.toFixed(1)}%)` : "";
    out.lines.push(`Previous period ${fmt(kpi.prev, kpi.fmt)}${rel}`);
  }
  return out;
}

/** Order the exec sections the way the spec lists them, whatever the server order. */
export function sectionKind(s) {
  if (!s) return "other";
  if (s.target_table) return "target";
  if (s.type === "funnel") return "funnel";
  if (s.bridge) return "bridge";
  if (s.attention) return "attention";
  return s.type === "table" ? "table" : "other";
}
