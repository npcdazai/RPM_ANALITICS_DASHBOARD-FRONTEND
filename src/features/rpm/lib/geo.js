/*
 * Overview → By region (round 2, port of QuickMoney's RegionTab).
 * GET /api/rpm/geo?date_from&date_to&lender&channel&level=state|city|pincode.
 * The exact shape is the backend agent's (API_CHANGES); this normaliser
 * accepts a list or {rows | items}, a region name under region / name /
 * state / city / pincode / value, and the fee column as fees | af_paid.
 */

export const NOT_CAPTURED = "Not captured";
export const GEO_LEVELS = [["state", "State"], ["city", "City"], ["pincode", "Pincode"]];

export const GEO_COLS = [
  { key: "signups", label: "Sign ups", fmt: "int" },
  { key: "fees", label: "AF paid", fmt: "int" },
  { key: "disbursals", label: "Disbursals", fmt: "int" },
  { key: "disbursed_amount", label: "Amount disbursed", fmt: "amt" },
  { key: "repayments", label: "Repayments", fmt: "int" },
];

const num = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const UNKNOWN = new Set(["", "not captured", "(not captured)", "unknown", "(none)", "null", "none"]);

function nameOf(r, level) {
  const v = r.region ?? r.name ?? r[level] ?? r.state ?? r.city ?? r.pincode ?? r.value ?? null;
  return v === null || v === undefined ? null : String(v);
}

export function normaliseGeo(data, level = "state") {
  const list = Array.isArray(data) ? data : data?.rows || data?.items || [];
  const totals = Object.fromEntries(GEO_COLS.map((c) => [c.key, 0]));
  const rows = [];
  let unknown = null;
  for (const r of list) {
    const name = nameOf(r, level);
    const row = { region: name ?? NOT_CAPTURED, ...(r.grouped ? { grouped: true } : {}) };
    for (const c of GEO_COLS) {
      const v = num(c.key === "fees" ? (r.fees ?? r.af_paid ?? r.fees_paid) : r[c.key]);
      row[c.key] = v;
      totals[c.key] += v || 0;
    }
    if (name === null || UNKNOWN.has(name.trim().toLowerCase())) {
      row.region = NOT_CAPTURED;
      unknown = unknown
        ? Object.fromEntries(Object.entries(unknown).map(([k, v]) => [k, k === "region" ? v : (v || 0) + (row[k] || 0)]))
        : row;
    } else {
      rows.push(row);
    }
  }
  const extra = data && !Array.isArray(data) ? data : {};
  if (!unknown && extra.not_captured) {
    unknown = { region: NOT_CAPTURED, ...extra.not_captured };
    for (const c of GEO_COLS) totals[c.key] += num(unknown[c.key]) || 0;
  }
  const coverage = {};
  for (const c of GEO_COLS) {
    const cov = extra.coverage_pct || extra.coverage;
    const server = num(cov?.[c.key] ?? (c.key === "fees" ? cov?.af_paid : undefined));
    const t = totals[c.key];
    coverage[c.key] = server !== null ? server : t ? Math.round((1 - (num(unknown?.[c.key]) || 0) / t) * 1000) / 10 : null;
  }
  const levels = Array.isArray(extra.levels) ? extra.levels : null;
  return { rows, unknown, totals, coverage, levels };
}

/** Top region by `key` (null when none has a value); a line that adds up many small ones is not a region. */
export function topBy(rows, key) {
  return (rows || []).reduce((best, r) => (!r.grouped && (r[key] ?? 0) > (best?.[key] ?? 0) ? r : best), null);
}

/** "city" -> "cities". */
export const plural = (label) => (label.endsWith("y") ? `${label.slice(0, -1)}ies` : `${label}s`);
