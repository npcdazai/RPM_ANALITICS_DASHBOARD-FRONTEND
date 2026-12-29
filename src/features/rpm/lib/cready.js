const SHADES = ["bg-primary-700", "bg-primary-600", "bg-primary-500", "bg-primary-400"];
const BRANCH_SHADE = { passed: "bg-emerald-500", proceeded: "bg-amber-500", rejected: "bg-red-500", no_result: "bg-gray-400",
  credeau_rejected: "bg-rose-600" };

/** Funnel rows -> bars: outcomes of "sent" (branch) coloured by outcome, the main line in primary shades. */
export function funnelBars(funnel) {
  let i = 0;
  return (Array.isArray(funnel) ? funnel : []).map((r) => ({
    ...r,
    shade: r.branch ? BRANCH_SHADE[r.step] || "bg-gray-400" : SHADES[Math.min(i++, SHADES.length - 1)],
  }));
}

/** Columns of the reasons table: code, label, outcome, counts, %s, then one column per lender. */
export function reasonColumns(lenders, sent) {
  return [
    { key: "label", label: "Reason", fmt: "text" },
    { key: "code", label: "Code", fmt: "text" },
    { key: "outcome", label: "Outcome", fmt: "text" },
    { key: "n", label: "Applications", fmt: "int" },
    { key: "pct_of_rejects", label: "% of rejects", fmt: "pct", total: "none" },
    { key: "pct_of_sent", label: "% of sent", fmt: "pct",
      total: (rows, t) => (sent ? (100 * (t.n || 0)) / sent : null) },
    ...(lenders || []).map((l) => ({ key: `l:${l}`, label: l, fmt: "int", group: "By lender" })),
  ];
}
