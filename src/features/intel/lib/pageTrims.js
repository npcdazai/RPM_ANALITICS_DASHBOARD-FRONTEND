/**
 * Frontend-only trims of repeated content on the intel pages (sidebar
 * regroup, 11-Dec-2026). The backend still SENDS everything listed here; this
 * file is the one place that hides, folds, collapses or merges it, so the
 * backend can later drop the same items and this file can shrink to nothing.
 *
 * Matching is by KPI label / section title (exact string or RegExp). If the
 * backend renames something, the trim silently stops applying — nothing breaks.
 */

const matches = (pattern, text) =>
  typeof pattern === "string" ? pattern === text : pattern.test(String(text ?? ""));
const matchesAny = (patterns, text) => (patterns || []).some((p) => matches(p, text));

/** Sections not rendered, per page key. Each repeats another table. */
export const HIDDEN_SECTIONS = {
  // = Channel × lender tab (same page) and the Lenders page.
  channels: [/^Lender outcomes by source/, /^By lender — /],
  // Slices of "All channels for this lender" (now sortable).
  lender: [/^Best performing — Top 5/, /^Worst performing — Bottom 5/],
  // Repeats the Daily funnel ("By day" tab, current-status view).
  funnel: [/^Rejections by signup day/],
};

/** Only these KPI cards are kept (the rest repeat a table on the page). */
// "Signups" is kept on purpose: the owner asked for the Signups card back (11-Dec-2026).
const PERIOD_KPIS = ["Signups", "Journeys started", "Disbursals", "Direct contribution"];
export const KEEP_KPIS = {
  // The KPI comparison table lists every one of the 6 cards with its prior.
  daily: PERIOD_KPIS,
  monthly: PERIOD_KPIS,
  quarterly: PERIOD_KPIS,
  yearly: PERIOD_KPIS,
  // The ledger's Total row carries the other four.
  channels: [/s active$/, "AF paid", "Disbursed", "ATS"],
};

/** Sections rendered collapsed (click to open), moved right under the first chart. */
export const COLLAPSED_SECTIONS = {
  daily: [/^History ledger/],
  monthly: [/^History ledger/],
  quarterly: [/^History ledger/],
  yearly: [/^History ledger/],
};

/** Sections shown one at a time behind a toggle (same rows, different buckets). */
export const SECTION_TOGGLES = {
  collections: [
    {
      id: "overdue-buckets",
      label: "Overdue buckets",
      options: [
        { match: /^Delinquency/, label: "0–30 / 31–60 / 61–90 / 90+ DPD" },
        { match: /^Ageing/, label: "Custom buckets" },
      ],
    },
  ],
};

/** Sections whose rows can be sorted by clicking a column header. */
export const SORTABLE_SECTIONS = {
  lender: [/^All channels for this lender/],
};

/**
 * Executive overview: each "X: fresh | repeat" card folds into its parent
 * card's sub-line, and the period-basis "AF paid → disbursed %" folds into the
 * cohort "AF → disbursal" card. Order matters (a child may itself be a parent).
 */
export const KPI_FOLDS = {
  overview: [
    { child: "AF paid: fresh | repeat users", parent: "AF payers" },
    { child: "AF ₹: fresh | repeat users", parent: "AF collected" },
    { child: "Disbursals: fresh | repeat users", parent: "Loans disbursed", replaceNote: true },
    { child: "Disbursed ₹: fresh | repeat users", parent: "Disbursed amount" },
    { child: "ATS: fresh | repeat", parent: "ATS (average ticket size)" },
    { child: "AF → disbursed: fresh | repeat", parent: "AF paid → disbursed %" },
    { child: "AF paid → disbursed %", parent: "AF → disbursal", asValue: "period basis" },
  ],
};

/** "a | b" (+ optional "fresh x% · repeat y%" note) -> "fresh a (x%) · repeat b (y%)". */
export function freshRepeatLine(value, note) {
  const [a, b] = String(value ?? "").split("|").map((x) => x.trim());
  if (!a || b === undefined) return String(value ?? "");
  const pct = /fresh\s+([\d.]+%)\s*·\s*repeat\s+([\d.]+%)/.exec(String(note ?? ""));
  return `fresh ${a}${pct ? ` (${pct[1]})` : ""} · repeat ${b}${pct ? ` (${pct[2]})` : ""}`;
}

function pctText(v) {
  return typeof v === "number" ? `${v.toFixed(1)}%` : String(v ?? "—");
}

/** Apply KPI_FOLDS + KEEP_KPIS. Pure; returns a new array. */
export function trimKpis(pageKey, kpis) {
  let out = (kpis || []).map((k) => ({ ...k }));
  for (const rule of KPI_FOLDS[pageKey] || []) {
    const ci = out.findIndex((k) => k.label === rule.child);
    const parent = out.find((k) => k.label === rule.parent);
    if (ci < 0 || !parent) continue;
    const child = out[ci];
    const line = rule.asValue
      ? `${rule.asValue} ${pctText(child.value)}${child.note ? ` (${child.note})` : ""}`
      : freshRepeatLine(child.value, child.note);
    parent.note = rule.replaceNote || !parent.note ? line : `${parent.note} · ${line}`;
    // A removed card that opened a group hands the heading to the next card.
    if (child.group && out[ci + 1] && !out[ci + 1].group) out[ci + 1].group = child.group;
    out.splice(ci, 1);
  }
  const keep = KEEP_KPIS[pageKey];
  if (keep) {
    const firstGroup = out.find((k) => k.group)?.group;
    out = out.filter((k) => matchesAny(keep, k.label));
    if (firstGroup && out[0] && !out[0].group) out[0] = { ...out[0], group: firstGroup };
  }
  return out;
}

/**
 * Sections -> render items:
 *   { kind: "section", section }                 plain
 *   { kind: "collapsed", section }               closed <details>
 *   { kind: "toggle", id, label, options: [{label, section}] }
 * `sortable` is set on sections listed in SORTABLE_SECTIONS.
 */
export function trimSections(pageKey, sections) {
  const hidden = HIDDEN_SECTIONS[pageKey] || [];
  const collapsed = COLLAPSED_SECTIONS[pageKey] || [];
  const toggles = SECTION_TOGGLES[pageKey] || [];
  const sortable = SORTABLE_SECTIONS[pageKey] || [];
  const items = [];
  const placed = new Set();
  const late = [];
  for (const section of sections || []) {
    const title = section?.title;
    if (matchesAny(hidden, title)) continue;
    const toggle = toggles.find((t) => t.options.some((o) => matches(o.match, title)));
    if (toggle) {
      if (placed.has(toggle.id)) continue;
      placed.add(toggle.id);
      const options = toggle.options
        .map((o) => ({ label: o.label, section: (sections || []).find((s) => matches(o.match, s?.title)) }))
        .filter((o) => o.section);
      items.push(options.length > 1
        ? { kind: "toggle", id: toggle.id, label: toggle.label, options }
        : { kind: "section", section: options[0].section });
      continue;
    }
    if (matchesAny(collapsed, title)) {
      late.push({ kind: "collapsed", section });
      continue;
    }
    items.push({ kind: "section", section: matchesAny(sortable, title) ? { ...section, sortable: true } : section });
  }
  // Collapsed sections go right after the first chart (e.g. History chart -> ledger).
  if (late.length) {
    const chartAt = items.findIndex((it) => it.kind === "section"
      && (it.section?.type === "lines" || it.section?.type === "bars"));
    items.splice(chartAt < 0 ? items.length : chartAt + 1, 0, ...late);
  }
  return items;
}
