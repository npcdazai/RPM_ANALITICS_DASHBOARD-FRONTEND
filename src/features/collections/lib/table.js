import { ok } from "./format";

/* Table helpers of the Collections MIS (see components/CTable). */

export const XL = {
  N: (v) => (ok(v) ? Math.round(v) : null),
  L: (v) => (ok(v) ? +(v / 1e5).toFixed(2) : null),
  P: (v) => (ok(v) ? +v.toFixed(2) : null),
  S: (v) => v ?? null,
};

export const GROUP_BG = { c1: "bg-primary-100/70", c2: "bg-emerald-50", c3: "bg-orange-50", c4: "bg-violet-50" };
export const ROW = {
  tot: "bg-primary-50 font-bold border-t-2 border-primary-700",
  mrow: "bg-primary-100/60 font-bold",
  len2: "bg-white font-medium text-gray-700",
  cli2: "bg-white text-gray-500 text-[13px]",
  key: "bg-white font-bold",
};
export const rowCls = (cls) => Object.entries(ROW).filter(([k]) => new RegExp(`\\b${k}\\b`).test(cls || "")).map(([, v]) => v).join(" ") || "bg-white";

/** Excel spec for a table (rows exactly as shown). */
export function tableSpec({ name, first, cols, rows, total, groups }) {
  const vis = cols.filter((c) => !c.hide && !c.noxl);
  const all = [...rows, ...(total ? [total] : [])].filter((r) => !r.noxl);
  return {
    name,
    head: [first, ...vis.map((c) => c.xh || c.h)],
    rows: all.map((r) => [
      (/\b(len2|cli2)\b/.test(r.cls || "") ? "↳ " : "") + String(r.label).trim(),
      ...vis.map((c) => (XL[r.x || c.x] || XL.S)(c.v(r))),
    ]),
    kinds: all.map((r) => (r === total ? "tot" : r.cls || "")),
    xkinds: ["S", ...vis.map((c) => c.x || "S")],
    rkinds: all.map((r) => r.x || null),
    groups: groups ? groups.map((g) => ({ t: g.t, g: g.g, span: vis.filter((c) => c.g === g.g).length })).filter((g) => g.span) : null,
  };
}

