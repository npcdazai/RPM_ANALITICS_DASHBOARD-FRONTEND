/* Who pays and who does not, by customer group. Pure, tested without a DOM. */
const n = (key, label, group) => ({ key, label, group, fmt: "int" });
const HEAD = [n("due", "Loans due"), { key: "amount", label: "Loan amount", fmt: "amt" }];
const ratio = (key, label, of, hint) => ({ key, label, fmt: "pct", ratio: [of, "due"], hint });

export const VIEWS = {
  pay: {
    best: "on_time_pct", worst: "overdue_pct", higherIsBetter: true, cross: "on_time_pct", crossLabel: "Paid on time %",
    columns: [...HEAD, n("early", "Before due date", "Paid"), n("on_due", "On due date", "Paid"), n("late", "Late", "Paid"),
      ratio("on_time_pct", "On time %", "on_time", "Paid on or before the due date, of loans due"), ratio("late_pct", "Late %", "late"),
      n("overdue", "Not paid yet"), ratio("overdue_pct", "Not paid %", "overdue"), { key: "overdue_amount", label: "Overdue amount", fmt: "amt" }],
  },
  risk: {
    best: "overdue_pct", worst: "overdue_pct", higherIsBetter: false, cross: "overdue_pct", crossLabel: "Overdue %",
    columns: [...HEAD, n("dpd_1_7", "1–7 days", "Overdue now"), n("dpd_8_15", "8–15", "Overdue now"), n("dpd_16_30", "16–30", "Overdue now"),
      n("dpd_31_60", "31–60", "Overdue now"), n("dpd_61_74", "61–74", "Overdue now"), n("npa", "NPA (75+)", "Overdue now"),
      n("overdue", "All overdue"), ratio("overdue_pct", "Overdue %", "overdue"), ratio("npa_pct", "NPA %", "npa"),
      { key: "overdue_amount", label: "Overdue amount", fmt: "amt" }, { key: "npa_amount", label: "NPA amount", fmt: "amt" }],
  },
};

/** "FINTREE FINANCE PRIVATE LIMITED" -> "Fintree", for column headings. */
export const shortLender = (s) => {
  const w = String(s || "").trim().split(/\s+/)[0];
  return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : "–";
};

/** The 3 groups that pay best and the 3 that pay worst, over all splits. Small
 *  groups are left out: under 2% of the loans or under 50 loans says little. */
export function extremes(data, view) {
  const min = Math.max(50, (data?.total?.due || 0) * 0.02);
  const v = VIEWS[view];
  const all = Object.entries(data?.dims || {}).flatMap(([dim, d]) => d.rows
    .filter((r) => r.due >= min && r.group !== "Not given")
    .map((r) => ({ dim, label: d.label, group: r.group, due: r.due, value: r[v.cross] })));
  const s = [...all].sort((a, b) => (v.higherIsBetter ? b.value - a.value : a.value - b.value));
  const k = Math.min(3, Math.floor(s.length / 2));
  return { best: s.slice(0, k), worst: k ? s.slice(-k).reverse() : [] };
}

/** group x lender (or source): one row per group, one column per lender. */
export function crossTable(dim, by, metric) {
  const got = (dim?.cross || []).filter((r) => r.by === by);
  const size = {};
  for (const r of got) size[r.who] = (size[r.who] || 0) + r.due;
  const whos = Object.keys(size).sort((a, b) => size[b] - size[a]);
  const at = Object.fromEntries(got.map((r) => [`${r.who}|${r.group}`, r]));
  return { whos, rows: (dim?.rows || []).map((g) => ({ group: g.group, all: g[metric],
    ...Object.fromEntries(whos.map((w) => {
      const r = at[`${w}|${g.group}`];
      return [w, r && r.due >= 20 ? r[metric] : null];
    })) })) };
}
