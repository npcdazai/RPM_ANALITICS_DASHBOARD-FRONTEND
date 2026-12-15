/*
 * Month-wise tree (month > lender > fresh / repeat): which rows are shown for
 * a set of open ids, and the id sets behind the expand / collapse buttons.
 * Ids: month key ("2026-11-01"), lender id ("2026-11-01|ruloans").
 */

/**
 * rows: month rows [{key,...}]; combos: [{l, c?, R: {monthKey: row}, Ry, Rmy}];
 * returns [{...row, kind: 'month'|'lender'|'client', id, l?, c?, open, yPair?}]
 */
export function treeRows(rows, combos, openIds) {
  const open = new Set(openIds || []);
  const out = [];
  for (const r of rows) {
    const mOpen = open.has(r.key);
    out.push({ ...r, kind: "month", id: r.key, open: mOpen });
    if (!mOpen) continue;
    for (const lt of combos.filter((t) => !t.c)) {
      const lr = lt.R[r.key];
      if (!lr) continue;
      const lid = `${r.key}|${lt.l}`;
      const lOpen = open.has(lid);
      out.push({ ...lr, kind: "lender", id: lid, l: lt.l, open: lOpen, yPair: [lt.Ry[r.key], lt.Rmy[r.key]] });
      if (!lOpen) continue;
      for (const ct of combos.filter((t) => t.l === lt.l && t.c)) {
        const cr = ct.R[r.key];
        if (cr) out.push({ ...cr, kind: "client", id: `${lid}|${ct.c}`, l: lt.l, c: ct.c, yPair: [ct.Ry[r.key], ct.Rmy[r.key]] });
      }
    }
  }
  return out;
}

/** Ids for "Expand all" (months + lenders), "Expand months" (months only). */
export function expandIds(months, lenders, all) {
  const o = [...months];
  if (all) for (const m of months) for (const l of lenders) o.push(`${m}|${l}`);
  return o;
}

/** Toggle one id; closing a row also closes everything under it. */
export function toggleId(openIds, id) {
  const o = new Set(openIds || []);
  if (o.has(id)) { for (const k of [...o]) if (k === id || k.startsWith(`${id}|`)) o.delete(k); } else o.add(id);
  return [...o];
}

/** "Collapse clients": keep months open, close every lender. */
export const collapseLenders = (openIds) => (openIds || []).filter((k) => !k.includes("|"));
