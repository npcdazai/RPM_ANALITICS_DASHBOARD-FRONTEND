/*
 * "Download (Excel)" for hand-written tables (Collections MIS, round 2):
 * read what the page shows and write it as a workbook, one sheet per table.
 * Pure parts (cell text -> value) are tested; the DOM walk is thin.
 */

/**
 * Cell text -> {v, kind}: "₹1,23,456" -> 123456 N; "12.5%" -> 12.5 P;
 * "₹1.23 L" -> 123000 N; "1.2 Cr" -> 12000000; "+2.1 pp" -> 2.1 P;
 * "—" / "–" -> ""; anything else stays text.
 */
export function parseCell(text) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!s || s === "—" || s === "–" || s === "-") return { v: "", kind: "" };
  const m = s.match(/^([+-]?)₹?\s?([\d,]*\.?\d+)\s?(%|pp|L|Cr|K)?$/i);
  if (!m) return { v: s, kind: "" };
  let n = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(n)) return { v: s, kind: "" };
  if (m[1] === "-") n = -n;
  const unit = (m[3] || "").toLowerCase();
  if (unit === "%" || unit === "pp") return { v: n, kind: "P" };
  if (unit === "l") n *= 1e5;
  else if (unit === "cr") n *= 1e7;
  else if (unit === "k") n *= 1e3;
  return { v: Math.round(n * 100) / 100, kind: Number.isInteger(n) ? "N" : "L" };
}

/** Rows of cell texts (first = header) -> a downloadTables() table. */
export function textGridToTable(name, grid) {
  const [head = [], ...body] = grid;
  const rows = body.map((r) => r.map((t) => parseCell(t)));
  const width = Math.max(head.length, ...rows.map((r) => r.length));
  const xkinds = Array.from({ length: width }, (_, c) => rows.find((r) => r[c]?.kind)?.[c]?.kind || "");
  return {
    name: String(name || "Table").slice(0, 31),
    title: name,
    head: Array.from({ length: width }, (_, c) => head[c] ?? ""),
    rows: rows.map((r) => Array.from({ length: width }, (_, c) => r[c]?.v ?? "")),
    xkinds,
  };
}

/** Every <table> under `root` -> [{name, grid}] (header = last thead row). */
export function readDomTables(root) {
  const out = [];
  if (!root) return out;
  root.querySelectorAll("table").forEach((tb, i) => {
    const box = tb.closest(".card, .rounded-2xl") || tb.parentElement;
    const name = box?.querySelector("h2, h3")?.textContent?.trim() || `Table ${i + 1}`;
    const headRows = tb.querySelectorAll("thead tr");
    const head = headRows.length ? [...headRows[headRows.length - 1].children].map((c) => c.textContent) : [];
    const body = [...tb.querySelectorAll("tbody tr, tfoot tr")].map((tr) => [...tr.children].map((c) => c.textContent));
    if (body.length) out.push({ name, grid: [head, ...body] });
  });
  return out;
}
