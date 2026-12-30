/* Like-for-like periods for the BRE comparison. Pure; dates are "YYYY-MM-DD". */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const at = (s) => new Date(`${s}T00:00:00`);
const shift = (s, n) => {
  const d = at(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const nice = (s) => at(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

export const COMPARE_BY = [["day", "Day"], ["week", "Week"], ["month", "Month"]];

/** `end` and the two periods before it, each covering the same days. */
export function comparePeriods(kind, end) {
  let sets;
  if (kind === "week") {
    const start = shift(end, -((at(end).getDay() + 6) % 7));   // Monday
    sets = [0, -7, -14].map((n) => [shift(start, n), shift(end, n)]);
  } else if (kind === "month") {
    const e = at(end);
    sets = [0, 1, 2].map((k) => {
      const first = new Date(e.getFullYear(), e.getMonth() - k, 1);
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      return [iso(first), iso(new Date(first.getFullYear(), first.getMonth(), Math.min(e.getDate(), last)))];
    });
  } else {
    sets = [0, -1, -7].map((n) => [shift(end, n), shift(end, n)]);
  }
  return sets.map(([from, to]) => ({ from, to, label: from === to ? nice(from) : `${nice(from)} – ${nice(to)}` }));
}

/** Day 1 beside day 1, day 2 beside day 2: rows for the day-wise table and chart. */
export function alignDays(periods, dayRows, key) {
  const len = Math.max(...periods.map((p) => Math.round((at(p.to) - at(p.from)) / 864e5) + 1));
  return Array.from({ length: len }, (_, i) => {
    const row = { i: i + 1 };
    periods.forEach((p, k) => {
      const d = shift(p.from, i);
      const hit = d <= p.to ? (dayRows[k] || []).find((r) => r.date === d) : null;
      row[`d${k}`] = d <= p.to ? nice(d) : null;
      row[`v${k}`] = d <= p.to ? hit?.[key] ?? null : null;
    });
    return row;
  });
}

/** Change of a against b: percent for counts, points for percentages. */
export function change(a, b, isPct) {
  if (a == null || b == null) return null;
  if (isPct) return Number((a - b).toFixed(1));
  return b ? Number(((100 * (a - b)) / b).toFixed(1)) : null;
}
