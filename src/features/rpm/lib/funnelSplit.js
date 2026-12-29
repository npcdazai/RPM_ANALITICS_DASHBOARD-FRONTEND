/*
 * Funnel page splits (gap batch 5, round 2). Pure helpers, tested without a DOM.
 *
 * By lender, until the backend serves a split: the page calls the existing
 * /rpm/journey/funnel once per lender (lender filter) and pivots the step
 * rows here into one Step x lender table.
 */

export const AF_STEP = "assessment_fee_payment";

const n = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const pct = (a, b) => (n(a) === null || !n(b) ? null : Math.round((1000 * n(a)) / n(b)) / 10);

/** Safe column key for a lender name. */
export const lenderKey = (name) => `l_${String(name).replace(/[^\w]+/g, "_")}`;

/**
 * results: [{lender, data}] where data is a /rpm/journey/funnel response.
 * -> {rows: [{step, label, [key]: reached, [key]__first: %, [key]__af: %}],
 *     lenders: [{lender, key, started, completed, rejected, in_progress, completed_pct, rejected_pct, af_reached}]}
 * Legacy steps are left out (they only reconcile historical windows).
 * Steps keep the order of the first response that has them.
 */
export function pivotFunnelByLender(results = []) {
  const order = [];
  const labels = {};
  for (const { data } of results) {
    for (const s of data?.steps || []) {
      if (s.legacy) continue;
      if (!labels[s.step]) {
        order.push(s.step);
        labels[s.step] = s.label || s.step;
      }
    }
  }
  const lenders = [];
  const byStep = Object.fromEntries(order.map((st) => [st, { step: st, label: labels[st] }]));
  for (const { lender, data } of results) {
    if (!data) continue;
    const key = lenderKey(lender);
    const steps = (data.steps || []).filter((s) => !s.legacy);
    const first = n(steps[0]?.reached);
    const afRow = steps.find((s) => s.step === AF_STEP);
    const af = n(afRow?.reached);
    const afIdx = steps.indexOf(afRow);
    steps.forEach((s, i) => {
      const row = byStep[s.step];
      if (!row) return;
      row[key] = n(s.reached);
      row[`${key}__first`] = pct(s.reached, first);
      row[`${key}__af`] = afIdx >= 0 && i >= afIdx ? pct(s.reached, af) : null;
    });
    const sm = data.summary || {};
    lenders.push({
      lender, key,
      started: n(sm.started), completed: n(sm.completed), rejected: n(sm.rejected),
      in_progress: n(sm.in_progress), completed_pct: n(sm.completed_pct), rejected_pct: n(sm.rejected_pct),
      af_reached: n(sm.af_paid) ?? af,
    });
  }
  return { rows: order.map((st) => byStep[st]), lenders };
}

/** ClassTable columns for the pivot: per lender, Reached | % of start | % of AF paid. */
export function byLenderColumns(lenders = []) {
  const cols = [{ key: "label", label: "Step", fmt: "text" }];
  for (const l of lenders) {
    cols.push({ key: l.key, label: "Reached", fmt: "int", group: l.lender, total: "none" });
    cols.push({ key: `${l.key}__first`, label: "% of start", fmt: "pct", group: l.lender, total: "none" });
    cols.push({ key: `${l.key}__af`, label: "% of fee step", fmt: "pct", group: l.lender, total: "none" });
  }
  return cols;
}

/**
 * Event-basis day table (By day tab, until the backend serves the cohort
 * view): /rpm/trends/daily [{day, applications, disbursals, amount}] joined
 * with /rpm/af/daily [{day, payments, amount}] on day, newest first.
 */
export function joinDaily(trend = [], af = []) {
  const m = new Map();
  const get = (d) => {
    if (!m.has(d)) m.set(d, { day: d, applications: 0, af_paid: 0, af_amount: 0, disbursals: 0, disbursed_amount: 0 });
    return m.get(d);
  };
  for (const r of trend || []) {
    const x = get(r.day);
    x.applications = n(r.applications) || 0;
    x.disbursals = n(r.disbursals) || 0;
    x.disbursed_amount = n(r.amount) || 0;
  }
  for (const r of af || []) {
    const x = get(r.day);
    x.af_paid = n(r.payments) || 0;
    x.af_amount = n(r.amount) || 0;
  }
  return [...m.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

/**
 * Does the server serve `path`? GET /rpm/meta/filter-support lists every GET
 * route, so a path in it exists. null = not known yet (map not loaded or 404).
 */
export function endpointListed(metaMap, path) {
  if (!metaMap || typeof metaMap !== "object" || Array.isArray(metaMap)) return null;
  const norm = (p) => String(p || "").replace(/^\/api/, "");
  return Object.keys(metaMap).some((k) => norm(k) === norm(path));
}
