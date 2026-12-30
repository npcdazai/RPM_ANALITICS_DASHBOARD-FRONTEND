/*
 * Model of the shared RapidMoney classification table (24-Dec-2026).
 * Pure functions, so the maths (totals, % columns, sorting, Excel layout) is
 * tested without a DOM. The component is components/ClassTable.jsx.
 *
 * Column spec:
 *   key      row field
 *   label    header
 *   fmt      "text" | "int" | "amt" / "lakh" (₹ total, in the chosen unit) | "rupee" (one customer or an average: full ₹) | "pct" | "dec" | "date"
 *   group    header group (contiguous columns with the same group share one top cell)
 *   total    "sum" (default for int/amt/lakh) | "none" | "avg" | (rows, totals) => value
 *   ratio    [numKey, denKey] for a % column: the Total row is sum(num)/sum(den)*100
 *   pctOf    add a derived "% " column right after: row[key] / row[pctOf] * 100
 *            (the base: e.g. Approved % of Applications)
 *   share    add a derived "% of total" column: row[key] / total[key] * 100
 *   align    "left" | "right" (default: left for text, right otherwise)
 */

import { money, rupees } from "@/lib/moneyUnit";

const NUMERIC = new Set(["int", "amt", "lakh", "rupee", "dec", "pct"]);
const num = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const pct = (a, b) => (num(a) === null || !num(b) ? null : (100 * Number(a)) / Number(b));

/** Format a value the Indian way. */
export function fmtCell(v, fmt) {
  if (v === null || v === undefined || v === "") return fmt === "text" || !fmt ? (v ?? "") : "–";
  const n = Number(v);
  switch (fmt) {
    case "int":
      return Number.isFinite(n) ? Math.round(n).toLocaleString("en-IN") : String(v);
    case "amt":
    case "lakh":
      return Number.isFinite(n) ? money(n) : String(v);
    case "rupee":
      return Number.isFinite(n) ? rupees(n) : String(v);
    case "pct":
      return Number.isFinite(n) ? `${n.toFixed(1)}%` : String(v);
    case "dec":
      return Number.isFinite(n) ? n.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(v);
    default:
      return String(v);
  }
}

/** Columns with the derived % columns expanded in place. */
export function expandColumns(columns) {
  const out = [];
  for (const c of columns || []) {
    out.push(c);
    if (c.pctOf) {
      out.push({ key: `${c.key}__pct`, label: c.pctLabel || `${c.label} %`, fmt: "pct", group: c.group,
        derived: { kind: "pctOf", key: c.key, base: c.pctOf }, ratio: [c.key, c.pctOf] });
    }
    if (c.share) {
      out.push({ key: `${c.key}__share`, label: c.shareLabel || `% of total`, fmt: "pct", group: c.group,
        derived: { kind: "share", key: c.key } });
    }
  }
  return out;
}

/** Totals over raw rows (before derived columns). */
export function computeTotals(columns, rows) {
  const t = {};
  for (const c of columns) {
    if (c.derived) continue;
    const mode = c.total ?? (["int", "amt", "lakh"].includes(c.fmt) ? "sum" : "none");
    if (typeof mode === "function") continue;
    const vals = rows.map((r) => num(r[c.key])).filter((v) => v !== null);
    if (mode === "sum") t[c.key] = vals.length ? vals.reduce((a, b) => a + b, 0) : null;
    else if (mode === "avg") t[c.key] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  // a ratio may use a field that has no column of its own
  for (const k of columns.filter((c) => c.ratio && !c.derived).flatMap((c) => c.ratio)) {
    if (t[k] === undefined) t[k] = rows.reduce((a, r) => a + (num(r[k]) || 0), 0);
  }
  // ratio % columns are recomputed from the summed numerator / denominator
  for (const c of columns) {
    if (c.ratio && !c.derived) t[c.key] = pct(t[c.ratio[0]], t[c.ratio[1]]);
  }
  for (const c of columns) {
    if (typeof c.total === "function") t[c.key] = c.total(rows, t);
  }
  return t;
}

/** Fill the derived % columns of one row. */
function withDerived(cols, row, totals) {
  const r = { ...row };
  for (const c of cols) {
    if (!c.derived) continue;
    r[c.key] = c.derived.kind === "pctOf"
      ? pct(row[c.derived.key], row[c.derived.base])
      : pct(row[c.derived.key], totals[c.derived.key]);
  }
  return r;
}

/** Sort a copy (text: locale; numbers: numeric; blanks last). */
export function sortRows(rows, key, dir) {
  if (!key || !dir) return rows;
  const s = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    const xn = num(x);
    const yn = num(y);
    if (x === null || x === undefined || x === "") return 1;
    if (y === null || y === undefined || y === "") return -1;
    if (xn !== null && yn !== null) return s * (xn - yn);
    return s * String(x).localeCompare(String(y), "en-IN", { numeric: true });
  });
}

/**
 * The whole table model:
 *   {cols, groups: [{label, span}] | null, rows, total: row | null}
 */
export function buildTableModel(columns, rows = [], { totalRow = true, sort = null, totalLabel = "Total" } = {}) {
  const cols = expandColumns(columns);
  const raw = Array.isArray(rows) ? rows : [];
  const totals = computeTotals(cols, raw);
  const full = raw.map((r) => withDerived(cols, r, totals));
  let total = null;
  if (totalRow && raw.length > 1) {
    total = withDerived(cols, totals, totals);
    const first = cols[0];
    if (first && !NUMERIC.has(first.fmt)) total[first.key] = totalLabel;
  }
  const hasGroups = cols.some((c) => c.group);
  let groups = null;
  if (hasGroups) {
    groups = [];
    for (const c of cols) {
      const g = c.group || "";
      const last = groups[groups.length - 1];
      if (last && last.label === g) last.span += 1;
      else groups.push({ label: g, span: 1 });
    }
  }
  return { cols, groups, rows: sortRows(full, sort?.key, sort?.dir), total };
}

/** Next sort state on a header click: desc -> asc -> off. */
export function nextSort(cur, key) {
  if (!cur || cur.key !== key) return { key, dir: "desc" };
  if (cur.dir === "desc") return { key, dir: "asc" };
  return null;
}

const MONEY = new Set(["amt", "lakh", "rupee"]);
const XKIND = { int: "N", amt: "N", lakh: "N", rupee: "N", dec: "L", pct: "P" };

/** Table for features/collections/lib/xlsx.js downloadTables(). */
export function toXlsxTable(model, title) {
  const { cols, groups, rows, total } = model;
  const conv = (c, v) => {
    if (v === null || v === undefined) return "";
    if (NUMERIC.has(c.fmt)) return num(v) === null ? v : Number(v);
    return String(v);
  };
  const body = [...rows, ...(total ? [total] : [])];
  return {
    name: String(title || "Table").slice(0, 31),
    title,
    head: cols.map((c) => (MONEY.has(c.fmt) && !c.label.includes("₹") ? `${c.label} (₹)` : c.label)),
    rows: body.map((r) => cols.map((c) => conv(c, r[c.key]))),
    kinds: body.map((_, i) => (total && i === body.length - 1 ? "tot" : "")),
    xkinds: cols.map((c) => XKIND[c.fmt] || ""),
    // xlsx group row: a blank cell over the first column, then the groups
    groups: groups ? groups.map((g, i) => ({ t: g.label, span: i === 0 ? g.span - 1 : g.span }))
      .filter((g) => g.span > 0) : undefined,
  };
}
