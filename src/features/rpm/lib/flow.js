/* Sign-ups -> AF paid -> Disbursed / Rejected cards. Pure, tested without a DOM. */
export const FLOW_ORDER = [
  ["signups", "Sign-ups", null],
  ["af_paid", "AF paid", "af_amount"],
  ["disbursed", "Disbursed", "disbursed_amount"],
  ["rejected", "Rejected", null],
];

export function flowCards(d, prev, { n = String, amt = String, prevLabel = "before" } = {}) {
  return FLOW_ORDER.map(([key, label, amount]) => {
    const v = d?.[key];
    const lines = [];
    if (d) {
      if (key === "signups") {
        lines.push(d.signups_all_lenders ? "all lenders: a sign-up has no lender yet" : "people who registered");
      } else {
        const own = d.date_from ? `${n(d[`${key}_new`])} from these sign-ups` : null;
        lines.push([amount ? amt(d[amount]) : null, own].filter(Boolean).join(" \u00b7 "));
      }
      if (prev && prev[key] !== undefined) {
        const ch = prev[key] ? (100 * (v - prev[key])) / prev[key] : null;
        lines.push(`${prevLabel}: ${n(prev[key])}${ch === null ? "" : ` (${ch > 0 ? "+" : ""}${ch.toFixed(1)}%)`}`);
      }
    }
    return { key, label, value: v === undefined || v === null ? "\u2014" : n(v), lines: lines.filter(Boolean) };
  });
}
