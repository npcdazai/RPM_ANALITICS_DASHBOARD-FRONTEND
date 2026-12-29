/*
 * Gap batch 3 helpers (round 2): change badges and today-vs-yesterday pace.
 * Pure, tested without a DOM.
 */

const n = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));

/**
 * /rpm/executive/summary delta entry {change, unit: "%"|"pp", better} ->
 * a short badge such as "▲ 12.5% vs prior" or "▼ 1.2 pp vs prior"; null
 * when there is nothing to compare.
 */
export function deltaBadge(delta, suffix = "vs prior") {
  const c = n(delta?.change);
  if (c === null) return null;
  const arrow = c > 0 ? "▲" : c < 0 ? "▼" : "=";
  const unit = delta.unit === "pp" ? " pp" : "%";
  return `${arrow} ${Math.abs(c).toFixed(1)}${unit} ${suffix}`.trim();
}

/** Theme hint for a delta: "good" | "bad" | null (from the backend's `better`). */
export const deltaTone = (delta) => (delta?.better === true ? "good" : delta?.better === false ? "bad" : null);

/**
 * /rpm/rejections/trend rows [{day, applications, rejected, pct}] for
 * yesterday..today -> {today, yesterday, change_pp}. Rejection % is of
 * applications on their application date.
 */
export function rejectionPace(rows = [], today, yesterday) {
  const by = Object.fromEntries((rows || []).map((r) => [String(r.day).slice(0, 10), r]));
  const t = by[today] || null;
  const y = by[yesterday] || null;
  const tp = n(t?.pct);
  const yp = n(y?.pct);
  return {
    today: t ? { applications: n(t.applications) || 0, rejected: n(t.rejected) || 0, pct: tp } : null,
    yesterday: y ? { applications: n(y.applications) || 0, rejected: n(y.rejected) || 0, pct: yp } : null,
    change_pp: tp !== null && yp !== null ? Math.round((tp - yp) * 10) / 10 : null,
  };
}

/**
 * /rpm/today/fees-hourly -> today-so-far vs yesterday-to-the-same-hour, as
 * % change (null when yesterday had none by then).
 */
export function feesPace(d = {}) {
  const t = n(d.today_fees_paid);
  const y = n(d.yesterday_same_time);
  const ta = n(d.today_amount);
  const ya = n(d.yesterday_same_time_amount);
  const ch = (a, b) => (a === null || !b ? null : Math.round((1000 * (a - b)) / b) / 10);
  return { count: t, count_y: y, count_change: ch(t, y), amount: ta, amount_y: ya, amount_change: ch(ta, ya),
    yesterday_total: n(d.yesterday_total), avg_fee: n(d.avg_fee), as_of_hour: d.as_of_hour ?? null };
}

/** "+12.5%" / "-3.0%" / "–". */
export const signedPct = (v, unit = "%") => (n(v) === null ? "–" : `${v > 0 ? "+" : ""}${Number(v).toFixed(1)}${unit}`);
