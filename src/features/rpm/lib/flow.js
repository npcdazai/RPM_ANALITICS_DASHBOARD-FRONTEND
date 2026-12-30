/* Sign-ups -> AF paid -> Disbursed / Rejected cards. Pure, tested without a DOM. */
export const FLOW_ORDER = [
  ["signups", "Sign-ups", null],
  ["af_paid", "AF paid", "af_amount"],
  ["disbursed", "Disbursed", "disbursed_amount"],
  ["rejected", "Rejected", null],
];

/** Both dates set and at most 93 days: the longest range the breakdowns take. */
export const shortRange = (f) => Boolean(f?.dateFrom && f?.dateTo) && (new Date(f.dateTo) - new Date(f.dateFrom)) / 864e5 < 93;

const NUMS = ["signups", "af_paid", "disbursed", "rejected", "af_amount", "disbursed_amount"];
export const LEAD_TYPES = ["In-house", "Channel partner", "Organic"];

/** By-source rows added up to in-house / channel partner / organic. */
export function byLeadType(rows) {
  const out = Object.fromEntries(LEAD_TYPES.map((t) => [t, { lead_type: t, ...Object.fromEntries(NUMS.map((k) => [k, 0])) }]));
  for (const r of rows || []) {
    const o = out[r.lead_type];
    if (o) for (const k of NUMS) o[k] += Number(r[k]) || 0;
  }
  return Object.values(out);
}

/** Sources with what their loans did when they fell due: one row per source. */
export function withRepayment(rows, cohort) {
  const pay = Object.fromEntries((cohort || []).map((r) => [r.group, r]));
  const seen = new Set((rows || []).map((r) => r.source));
  const none = Object.fromEntries(NUMS.map((k) => [k, 0]));
  return [...(rows || []), ...(cohort || []).filter((r) => !seen.has(r.group)).map((r) => ({ source: r.group, lead_type: r.lead_type, ...none }))].map((r) => {
    const p = pay[r.source] || {};
    return { ...r, due: p.due, on_time: p.on_time, overdue: p.overdue, npa: p.npa, overdue_amount: p.overdue_amount };
  });
}

export function flowCards(d, prev, { n = String, amt = String, prevLabel = "before", mix = null } = {}) {
  return FLOW_ORDER.map(([key, label, amount]) => {
    const v = d?.[key];
    const lines = [];
    if (d) {
      if (key === "signups") {
        lines.push(d.signups_all_lenders ? "all lenders: a sign-up has no lender yet" : "new people who registered");
      } else {
        lines.push(amount ? amt(d[amount]) : null);
      }
      const m = mix?.[key];
      if (m && v) lines.push(`fresh ${n(m.fresh.n)} \u00b7 repeat ${n(m.repeat.n)}`);
      if (prev && prev[key] !== undefined) {
        const ch = prev[key] ? (100 * (v - prev[key])) / prev[key] : null;
        lines.push(`${prevLabel}: ${n(prev[key])}${ch === null ? "" : ` (${ch > 0 ? "+" : ""}${ch.toFixed(1)}%)`}`);
      }
    }
    return { key, label, value: v === undefined || v === null ? "\u2014" : n(v), lines: lines.filter(Boolean) };
  });
}

/** Daily rows added up to Monday-to-Sunday weeks. The change is against the week
 *  before, and only where both weeks have all 7 days. */
export function weekly(rows) {
  const out = [];
  for (const r of rows || []) {
    const d = new Date(`${r.day}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const week = d.toISOString().slice(0, 10);
    let w = out[out.length - 1];
    if (!w || w.day !== week) out.push((w = { day: week, days: 0 }));
    w.days += 1;
    for (const [k, v] of Object.entries(r)) if (k !== "day") w[k] = (w[k] || 0) + (Number(v) || 0);
  }
  return out.map((w, i) => {
    const p = out[i - 1];
    const ok = p && p.days === 7 && w.days === 7;
    return { ...w, ...Object.fromEntries(FLOW_ORDER.map(([k]) => [`${k}_wow`, ok && p[k] ? (100 * (w[k] - p[k])) / p[k] : null])) };
  });
}
