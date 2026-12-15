import { useContext } from "react";
import { ExcelButton } from "./ui";
import { ExportCtx, useRegisterExport } from "./exportCtx";
import { downloadTables } from "../lib/xlsx";
import { GROUP_BG, rowCls, tableSpec } from "../lib/table";

/*
 * Generic Collections MIS table (port of the portal's mkTable): optional group
 * header row, label column frozen on the left, total row, row kinds
 * (mrow = month, len2 = lender, cli2 = fresh / repeat, key, tot) and an Excel
 * export that contains exactly the rows shown.
 *
 * cols: [{h, g (group key), v(row), f(value,row) -> node, x (Excel kind N|L|P|S),
 *         xh (Excel header), cls(value,row) -> class, hide, noxl}]
 * rows: [{label, labelNode?, cls?, x? (Excel kind for the whole row)}]
 */

export default function CTable({ id, name, first, cols, rows, total, groups, maxHeight = "72vh", fileTag = "" }) {
  const ctx = useContext(ExportCtx);
  const spec = tableSpec({ name, first, cols, rows, total, groups });
  useRegisterExport(id, spec);
  const vis = cols.filter((c) => !c.hide);
  const download = () => downloadTables(`Collections_${name.replace(/[^A-Za-z0-9]+/g, "_")}${fileTag || ctx?.tag || ""}.xlsx`, [spec], ctx?.meta || []);

  const head = "px-3 py-2.5 text-[11px] font-semibold text-primary-700 uppercase tracking-wide whitespace-normal align-bottom leading-tight";

  return (
    <div className="space-y-2">
      <div className="flex justify-end"><ExcelButton onClick={download} /></div>
      <div className="overflow-auto rounded-xl border border-gray-100 scrollbar-thin" style={{ maxHeight }}>
        <table className="w-full text-sm border-separate border-spacing-0 [&_td]:border-b [&_td]:border-gray-100 [&_th]:border-b [&_th]:border-gray-100">
          <thead className="sticky top-0 z-[2]">
            {groups && (
              <tr>
                <th rowSpan={2} scope="col" className={`${head} sticky left-0 z-[3] bg-primary-50 text-left`}>{first}</th>
                {groups.map((g) => {
                  const span = vis.filter((c) => c.g === g.g).length;
                  return span ? (
                    <th key={g.g} colSpan={span} scope="colgroup" className={`${head} text-center ${GROUP_BG[g.g] || "bg-primary-50"}`}>{g.t}</th>
                  ) : null;
                })}
              </tr>
            )}
            <tr>
              {!groups && <th scope="col" className={`${head} sticky left-0 z-[3] bg-primary-50 text-left`}>{first}</th>}
              {vis.map((c, j) => (
                <th key={j} scope="col" className={`${head} text-right min-w-[84px] ${GROUP_BG[c.g] || "bg-primary-50"}`}>{c.h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => <Line key={r.rid ?? i} r={r} cls={r.cls} vis={vis} />)}
            {total && <Line r={total} cls="tot" vis={vis} />}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Line({ r, cls, vis }) {
  const rc = rowCls(cls);
  return (
    <tr className={rc}>
      <th scope="row" className={`sticky left-0 z-[1] px-3 py-2 text-left whitespace-nowrap ${rc} ${cls ? "" : "font-semibold text-gray-800"}`}>
        {r.labelNode ?? r.label}
      </th>
      {vis.map((c, j) => {
        const v = c.v(r);
        return (
          <td key={j} className={`px-3 py-2 text-right whitespace-nowrap tabular-nums ${c.cls ? c.cls(v, r) : ""}`}>
            {c.f ? c.f(v, r) : v}
          </td>
        );
      })}
    </tr>
  );
}
