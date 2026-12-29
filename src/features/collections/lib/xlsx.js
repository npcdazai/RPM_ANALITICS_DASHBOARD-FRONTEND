/*
 * Minimal .xlsx writer for the Collections MIS tables (no dependency): one
 * worksheet per table, inline strings, a handful of cell styles (bold rows,
 * header / group fills, #,##0 / #,##0.00 / 0.00 number formats) and merged
 * group headers. The workbook is a stored (uncompressed) zip.
 */

import { startExport } from "@/lib/exportAccess";
const te = new TextEncoder();

// ── zip (store) ──────────────────────────────────────────────────────────────
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zipStore(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = te.encode(f.name);
    const data = typeof f.data === "string" ? te.encode(f.data) : f.data;
    const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 33, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 33, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

// ── styles ───────────────────────────────────────────────────────────────────
const xmlEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const NUMFMT = { L: 4, N: 3, P: 2 }; // built-in: #,##0.00 | #,##0 | 0.00

function styleBook() {
  const fonts = ["<font><sz val=\"11\"/><name val=\"Calibri\"/></font>"];
  const fills = ["<fill><patternFill patternType=\"none\"/></fill>", "<fill><patternFill patternType=\"gray125\"/></fill>"];
  const xfs = ["<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>"];
  const fontIx = new Map([["", 0]]);
  const fillIx = new Map([["", 0]]);
  const xfIx = new Map([["", 0]]);
  const font = (bold, sz, color) => {
    const k = `${bold ? 1 : 0}|${sz || 11}|${color || ""}`;
    if (k === "0|11|") return 0;
    if (!fontIx.has(k)) {
      fontIx.set(k, fonts.length);
      fonts.push(`<font>${bold ? "<b/>" : ""}<sz val="${sz || 11}"/>${color ? `<color rgb="FF${color}"/>` : ""}<name val="Calibri"/></font>`);
    }
    return fontIx.get(k);
  };
  const fill = (rgb) => {
    if (!rgb) return 0;
    if (!fillIx.has(rgb)) {
      fillIx.set(rgb, fills.length);
      fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`);
    }
    return fillIx.get(rgb);
  };
  /** s: {bold, sz, color, fill, fmt: L|N|P|custom-id, wrap, center, indent} */
  const xf = (s) => {
    if (!s) return 0;
    const fo = font(s.bold, s.sz, s.color);
    const fi = fill(s.fill);
    const nf = NUMFMT[s.fmt] || 0;
    const al = s.wrap || s.center || s.indent || s.right;
    const k = `${fo}|${fi}|${nf}|${s.wrap ? 1 : 0}|${s.center ? 1 : 0}|${s.indent || 0}|${s.right ? 1 : 0}`;
    if (!xfIx.has(k)) {
      xfIx.set(k, xfs.length);
      const align = al ? `<alignment${s.wrap ? " wrapText=\"1\" vertical=\"bottom\"" : ""}${s.center ? " horizontal=\"center\"" : s.right ? " horizontal=\"right\"" : ""}${s.indent ? ` indent="${s.indent}"` : ""}/>` : "";
      xfs.push(`<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="0" xfId="0"${nf ? " applyNumberFormat=\"1\"" : ""}${fo ? " applyFont=\"1\"" : ""}${fi ? " applyFill=\"1\"" : ""}${al ? ` applyAlignment="1">${align}</xf>` : "/>"}`);
    }
    return xfIx.get(k);
  };
  const xml = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { xf, xml };
}

export const colName = (i) => {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

function sheetXml(sheet, xf) {
  const rows = sheet.rows.map((row, r) => {
    const cells = row.map((cell, c) => {
      const o = cell !== null && typeof cell === "object" ? cell : { v: cell };
      const ref = `${colName(c)}${r + 1}`;
      const s = xf(o.s);
      const sa = s ? ` s="${s}"` : "";
      if (o.v === null || o.v === undefined || o.v === "") return s ? `<c r="${ref}"${sa}/>` : "";
      if (typeof o.v === "number" && Number.isFinite(o.v)) return `<c r="${ref}"${sa}><v>${o.v}</v></c>`;
      return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(o.v)}</t></is></c>`;
    }).join("");
    return `<row r="${r + 1}">${cells}</row>`;
  }).join("");
  const cols = sheet.widths?.length
    ? `<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
  const merges = sheet.merges?.length
    ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${rows}</sheetData>${merges}</worksheet>`;
}

/** Sheet names: max 31 chars, no []:*?/\ , unique. */
export function sheetNames(names) {
  const used = new Set();
  return names.map((raw) => {
    const base = String(raw || "Sheet").replace(/[\\/?*[\]:]/g, " ").trim() || "Sheet";
    let n = base.slice(0, 31);
    for (let k = 2; used.has(n.toLowerCase()); k++) n = `${base.slice(0, 27)} ${k}`;
    used.add(n.toLowerCase());
    return n;
  });
}

/** sheets: [{name, rows: [[value | {v, s}]], merges?: ["B5:D5"], widths?: [n]}] -> xlsx bytes */
export function buildXlsx(sheets) {
  const st = styleBook();
  const names = sheetNames(sheets.map((s) => s.name));
  const ws = sheets.map((s) => sheetXml(s, st.xf));
  const files = [
    { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ws.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
    { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xmlEsc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ws.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${ws.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    ...ws.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x })),
  ];
  // styles last: every xf is registered while the sheets are serialised
  files.splice(4, 0, { name: "xl/styles.xml", data: st.xml() });
  return zipStore(files);
}

// ── table -> sheet (portal look: title, filter lines, group row, header, rows) ──
const GROUP_FILL = { c1: "E4EDF8", c2: "DFF1EA", c3: "FBE9DF", c4: "EFEAF6" };
const KIND_FILL = { tot: "EEF3F9", mrow: "DCE6F2", key: null };

/**
 * t: {name, title?, head: [..], rows: [[..]], kinds?: [row class], xkinds?: [col kind L|N|P|S],
 *     rkinds?: [row kind overriding the column kind], groups?: [{t, g, span, dark?}]}
 * meta: [[label, value]] lines under the title.
 */
export function tableToSheet(t, meta = []) {
  const rows = [[{ v: t.title || t.name, s: { bold: true, sz: 14 } }]];
  for (const [k, v] of meta) rows.push([{ v: k, s: { color: "526278", sz: 10 } }, { v, s: { color: "526278", sz: 10 } }]);
  rows.push([]);
  const merges = [];
  if (t.groups?.length) {
    const r = [{ v: "", s: { fill: "EEF3F9" } }];
    let c = 1;
    for (const g of t.groups) {
      const s = { bold: true, center: true, fill: g.dark || GROUP_FILL[g.g] || "EEF3F9", color: g.dark ? "FFFFFF" : undefined };
      for (let k = 0; k < g.span; k++) r.push({ v: k ? "" : g.t, s });
      if (g.span > 1) merges.push(`${colName(c)}${rows.length + 1}:${colName(c + g.span - 1)}${rows.length + 1}`);
      c += g.span;
    }
    rows.push(r);
  }
  rows.push(t.head.map((h, c) => ({ v: h, s: { bold: true, fill: "EEF3F9", wrap: true, right: c > 0 } })));
  t.rows.forEach((row, i) => {
    const kind = (t.kinds || [])[i] || "";
    const bold = /\b(tot|mrow|key)\b/.test(kind);
    const fill = Object.entries(KIND_FILL).find(([k, v]) => v && new RegExp(`\\b${k}\\b`).test(kind))?.[1];
    const indent = /\bcli2\b/.test(kind) ? 4 : /\blen2\b/.test(kind) ? 2 : 0;
    rows.push(row.map((v, c) => {
      const h = String(t.head[c] || "");
      const fmt = (t.rkinds || [])[i] || (t.xkinds || [])[c];
      const pctBold = /% unpaid$/i.test(h.trim()) || /% unpaid$/i.test(String(row[0] || "").trim());
      return { v, s: { bold: bold || (c > 0 && pctBold), fill, fmt: c ? fmt : undefined, indent: c ? 0 : indent } };
    }));
  });
  const widths = t.head.map((h, i) => (i === 0 ? 34 : Math.max(12, Math.min(28, String(h).length + 2))));
  return { name: t.name, rows, merges, widths };
}

export function downloadBytes(filename, bytes, type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTables(filename, tables, meta) {
  if (!startExport(filename, tables.reduce((n, t) => n + (t.rows?.length || 0), 0))) return;
  downloadBytes(filename, buildXlsx(tables.map((t) => tableToSheet(t, meta))));
}
