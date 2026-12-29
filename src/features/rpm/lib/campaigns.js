/*
 * Campaign pages (26-Dec-2026): pure roll-ups, tested without a DOM.
 * Campaign stages = RapidMoney database (/rpm/campaigns/stages).
 * Campaign funnel = message totals feed (/rpm/campaigns/feed).
 */
import { daysBefore, isoToday } from "@/features/rpm/lib/dates";

export const MAX_DAYS = 31;

/** Both endpoints take at most 31 days; a longer (or open) range keeps its end. */
export function clampRange(filter = {}) {
  const dateTo = filter.dateTo || isoToday();
  const first = daysBefore(dateTo, MAX_DAYS - 1);
  const clamped = !filter.dateFrom || filter.dateFrom < first;
  return { filter: { ...filter, dateFrom: clamped ? first : filter.dateFrom, dateTo }, clamped };
}

const n = (v) => Number(v) || 0;
export const pct = (a, b) => (n(b) ? (100 * n(a)) / n(b) : null);
const per = (a, b) => (n(b) ? n(a) / n(b) : null);

export const PURPOSES = [
  ["", "All purposes"],
  ["Lead-gen,In-funnel", "Marketing"],
  ["Lead-gen", "Lead-gen"],
  ["In-funnel", "In-funnel"],
  ["Dues,Collections", "Dues + Collections"],
  ["Dues", "Dues"],
  ["Collections", "Collections"],
  ["Unclassified", "Unclassified"],
];
const inPurpose = (p, sel) => !sel || sel.split(",").includes(p || "Unclassified");

const SUMS = ["audience", "delivered", "read", "clicked", "signed_up", "new_signups", "af", "af_amount", "cost"];
const blank = () => ({ campaigns: 0, ...Object.fromEntries(SUMS.map((k) => [k, 0])) });

function addCampaign(t, c) {
  t.campaigns += 1;
  for (const k of SUMS) t[k] += n(k === "af" ? c.paid : k === "af_amount" ? c.amount : c[k]);
}
function addKpi(t, k) {
  t.campaigns += n(k.campaigns);
  for (const s of SUMS) t[s] += n(s === "af" ? k.af_after_click : k[s]);
}
const withCosts = (r) => ({ ...r, cost_click: per(r.cost, r.clicked), cost_af: per(r.cost, r.af) });

/** Totals and the by-purpose / by-day / by-campaign tables of the funnel page. */
export function buildFeed(feed, purpose = "") {
  const days = feed?.days || [];
  const total = blank();
  const byPurpose = new Map();
  const byCampaign = new Map();
  const counts = {};
  const byDay = days.map((d) => {
    const row = blank();
    for (const c of d.campaigns || []) {
      const p = c.purpose || "Unclassified";
      counts[p] = (counts[p] || 0) + 1;
      if (!byPurpose.has(p)) byPurpose.set(p, { purpose: p, ...blank() });
      addCampaign(byPurpose.get(p), c);
      if (!inPurpose(p, purpose)) continue;
      const key = `${c.name}|${p}`;
      if (!byCampaign.has(key)) byCampaign.set(key, { key, name: c.name, purpose: p, ...blank() });
      addCampaign(byCampaign.get(key), c);
      addCampaign(row, c);
    }
    // Unfiltered days use the tracker's own figures: a person who clicked two
    // campaigns that day is one person there, two in the sum of campaigns.
    const useKpi = !purpose && d.kpi && Object.keys(d.kpi).length;
    const day = blank();
    if (useKpi) addKpi(day, d.kpi);
    else Object.assign(day, row);
    for (const k of Object.keys(total)) total[k] += day[k];
    return withCosts({ day: d.day, ...day });
  });
  const order = PURPOSES.map(([v]) => v);
  return {
    total: withCosts(total),
    counts,
    byDay: byDay.sort((a, b) => (a.day < b.day ? 1 : -1)),
    byPurpose: [...byPurpose.values()].map(withCosts)
      .sort((a, b) => order.indexOf(a.purpose) - order.indexOf(b.purpose)),
    byCampaign: [...byCampaign.values()].map(withCosts)
      .sort((a, b) => b.clicked - a.clicked || b.delivered - a.delivered),
    updatedAt: days.map((d) => d.generated_at).filter(Boolean).sort().pop() || null,
  };
}

const TOTAL_ROW = "Clicked phones (unique)";
const spaced = (s) => String(s).replace(/_/g, " ");

/** Clickers' current step for one send day: a row per campaign group. */
export function buildClickers(dayDoc, purpose = "") {
  const where = dayDoc?.stages?.where || [];
  if (!where.length) return null;
  const tags = {};
  for (const [g, p] of Object.entries(dayDoc.stages.purpose || {})) tags[spaced(g)] = p;
  const groups = Object.keys(where[0]).filter((k) => k !== "row" && k !== "Total");
  const states = where.map((r) => r.row).filter((r) => r !== TOTAL_ROW);
  const rows = groups
    .map((g) => {
      const r = { key: g, name: spaced(g), purpose: tags[spaced(g)] || "Unclassified", users: 0 };
      for (const w of where) {
        if (w.row === TOTAL_ROW) r.users = n(w[g]);
        else r[w.row] = n(w[g]);
      }
      return r;
    })
    .filter((r) => inPurpose(r.purpose, purpose))
    .sort((a, b) => b.users - a.users);
  return {
    rows,
    states: states.filter((s) => rows.some((r) => r[s])),
    rejections: dayDoc.stages.rejections || [],
    builtAt: dayDoc.stages.built_at_ist || null,
  };
}

/** Short column header for a clicker state. */
export const shortState = (s) => s.replace(/^Stuck at: /, "").replace(" (clicked, no signup)", "").replace("Assessment fee (AF) payment", "AF payment");
