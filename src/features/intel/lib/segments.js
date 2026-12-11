/**
 * Lender × fresh/repeat month targets (Target vs Actual bar) and
 * per-lender × charge-type sharing rows (Commercial rules).
 */

export const CUSTOMER_TYPES = ["fresh", "repeat"];
export const SEGMENT_METRICS = ["disb_count", "disb_amount", "af"];
export const CHARGE_TYPES = ["bounce", "penal"];

export const segKey = (lender, ctype) => `${lender}|${ctype}`;

/** Editable grid {key: {disb_count, disb_amount, af}} for every lender × type,
 *  prefilled from the saved segments (saved lenders not in `lenders` kept too). */
export function segmentGrid(lenders = [], saved = []) {
  const all = [...lenders];
  for (const s of saved || []) if (s?.lender && !all.includes(s.lender)) all.push(s.lender);
  const byKey = Object.fromEntries((saved || []).map((s) => [segKey(s.lender, s.ctype), s]));
  const grid = {};
  for (const l of all) {
    for (const c of CUSTOMER_TYPES) {
      const s = byKey[segKey(l, c)] || {};
      grid[segKey(l, c)] = Object.fromEntries(SEGMENT_METRICS.map((m) => [m, s[m] ?? ""]));
    }
  }
  return grid;
}

/** Grid → payload segments: only rows with at least one value; numbers. */
export function buildSegments(grid = {}) {
  const out = [];
  for (const [key, vals] of Object.entries(grid)) {
    const [lender, ctype] = key.split("|");
    const row = { lender, ctype };
    let any = false;
    for (const m of SEGMENT_METRICS) {
      const v = vals?.[m];
      if (v !== "" && v !== null && v !== undefined && !Number.isNaN(Number(v))) {
        row[m] = Number(v);
        any = true;
      }
    }
    if (any) out.push(row);
  }
  return out;
}

/** Σ count, Σ amount, ATS, Σ AF (null when not every segment has AF). */
export function segmentTotals(segments = []) {
  const count = segments.reduce((a, s) => a + (s.disb_count || 0), 0);
  const amount = segments.reduce((a, s) => a + (s.disb_amount || 0), 0);
  const allAf = segments.length > 0 && segments.every((s) => (s.af || 0) > 0);
  return {
    count,
    amount,
    ats: count > 0 ? amount / count : null,
    af: allAf ? segments.reduce((a, s) => a + s.af, 0) : null,
  };
}

/** Commercial rules: charges_share rows as shown (legacy {lender, lender_share_pct}
 *  become one row per type with qm_share_pct = 100 − lender share). */
export function chargeRows(rows = []) {
  const out = [];
  for (const r of rows || []) {
    if (r?.charge_type) {
      out.push({ effective_from: "2026-01-01", ...r });
    } else if (r && "lender_share_pct" in r) {
      for (const t of CHARGE_TYPES) {
        out.push({
          lender: r.lender,
          charge_type: t,
          qm_share_pct: 100 - Number(r.lender_share_pct || 0),
          effective_from: r.effective_from || "2026-01-01",
        });
      }
    }
  }
  return out;
}
