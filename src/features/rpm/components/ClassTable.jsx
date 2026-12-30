import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3, Download, Table2 } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { rupees } from "@/lib/moneyUnit";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { canExport } from "@/lib/exportAccess";
import { AXIS, GRID } from "@/features/rpm/theme";
import { downloadTables } from "@/features/collections/lib/xlsx";
import { buildTableModel, fmtCell, nextSort, toXlsxTable } from "@/features/rpm/lib/classTable";

// "FINTREE FINANCE PRIVATE LIMITED" -> "Fintree": the full name shows on hover and in the Excel.
const lenderName = (n) => (/(LIMITED|LTD)\.?$/i.test(n || "") ? <span title={n}>{n[0] + n.split(" ")[0].slice(1).toLowerCase()}</span> : fmtCell(n, "text"));
// A total in lakh or crore: the full amount shows on hover.
const cell = (v, fmt) => ((fmt === "amt" || fmt === "lakh") && v ? <span title={rupees(v)}>{fmtCell(v, fmt)}</span> : fmtCell(v, fmt));
const SERIES = ["#7c3aed", "#f97316", "#0ea5e9", "#10b981", "#e11d48", "#a16207", "#475569"];

/**
 * The ONE RapidMoney classification table (24-Dec-2026): header grouping,
 * Total row, % columns where a count has a base, Indian number format,
 * sortable columns, a Table | Chart toggle where a chart exists and a
 * "Download (Excel)" button. Column spec: lib/classTable.js.
 *
 * Props
 *   title, subtitle, note   card heading / footer
 *   columns, rows           see lib/classTable.js
 *   totalRow                default true (shown when there are 2+ rows)
 *   chart                   {x, series: [keys], type: "bar" | "line", stacked?} -> Table | Chart toggle
 *   defaultView             "table" | "chart"
 *   loading, error, empty   states (error/unavailable -> one quiet line, never a crash)
 *   filename                Excel file name (default from title)
 *   rowKey                  row -> key
 *   onRowClick              optional
 */
export default function ClassTable({
  title, subtitle, note, columns, rows, totalRow = true, chart = null, defaultView = "table",
  loading = false, error = null, empty = "No rows for the selected filters.", filename, rowKey,
  onRowClick, testId, maxHeight,
}) {
  const [sort, setSort] = useState(null);
  const [view, setView] = useState(chart ? defaultView : "table");
  const model = useMemo(() => buildTableModel(columns, rows || [], { totalRow, sort }), [columns, rows, totalRow, sort]);
  const { cols, groups, total } = model;

  const download = () => {
    const t = toXlsxTable(buildTableModel(columns, rows || [], { totalRow, sort }), title || "Table");
    const name = filename || `${String(title || "table").replace(/[^\w-]+/g, "_")}.xlsx`;
    downloadTables(name, [t], [["Downloaded", new Date().toLocaleString("en-IN")]]);
  };

  const align = (c) => (c.align || (c.fmt && c.fmt !== "text" && c.fmt !== "date" ? "right" : "left"));
  const unavailable = error && (error?.response?.status === 404 || error?.response?.status === 501);

  return (
    <div className="card overflow-hidden" data-testid={testId}>
      {(title || chart || rows?.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-gray-100">
          <div>
            {title && <h3 className="text-sm font-semibold text-gray-700">{title}</h3>}
            {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {chart && (
              <div role="tablist" aria-label="Table or chart" className="flex rounded-lg bg-gray-100 p-0.5">
                {[["table", "Table", Table2], ["chart", "Chart", BarChart3]].map(([k, l, Icon]) => (
                  <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                      view === k ? "bg-white text-primary-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                    <Icon className="w-3.5 h-3.5" />{l}
                  </button>
                ))}
              </div>
            )}
            {canExport() && <button type="button" onClick={download} disabled={!rows?.length}
              className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-40">
              <Download className="w-3.5 h-3.5" />Download (Excel)
            </button>}
          </div>
        </div>
      )}

      {loading && !rows ? (
        <p className="px-5 py-6 text-sm text-gray-400">Loading…</p>
      ) : error && !rows ? (
        <p className="px-5 py-6 text-sm text-gray-500">
          {unavailable ? "Not available yet: the server does not provide this table." : "Could not load this table."}
        </p>
      ) : !rows?.length ? (
        <p className="px-5 py-6 text-sm text-gray-400">{empty}</p>
      ) : view === "chart" && chart ? (
        <div className="p-4">
          <ResponsiveContainer width="100%" height={chart.height || 320}>
            {chart.type === "line" ? (
              <LineChart data={model.rows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey={chart.x} {...AXIS} />
                <YAxis {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, n, p) => [fmtCell(v, cols.find((c) => c.key === p.dataKey)?.fmt), n]} />
                <Legend itemSorter={null} />
                {chart.series.map((k, i) => (
                  <Line key={k} type="monotone" dataKey={k} name={cols.find((c) => c.key === k)?.label || k}
                    stroke={SERIES[i % SERIES.length]} dot={false} strokeWidth={2} />
                ))}
              </LineChart>
            ) : (
              <BarChart data={model.rows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey={chart.x} {...AXIS} />
                <YAxis {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, n, p) => [fmtCell(v, cols.find((c) => c.key === p.dataKey)?.fmt), n]} />
                <Legend itemSorter={null} />
                {chart.series.map((k, i) => (
                  <Bar key={k} dataKey={k} name={cols.find((c) => c.key === k)?.label || k}
                    fill={SERIES[i % SERIES.length]} stackId={chart.stacked ? "s" : undefined} />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="overflow-x-auto" style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              {groups && (
                <tr className="text-[11px] uppercase tracking-wider text-primary-700">
                  {groups.map((g, i) => (
                    <th key={i} colSpan={g.span}
                      className={`px-3 pt-2 pb-1 font-bold ${g.label ? "text-center border-b-2 border-primary-200 bg-primary-50/60" : ""}`}>
                      {g.label}
                    </th>
                  ))}
                </tr>
              )}
              <tr className="text-gray-500 border-b border-gray-200">
                {cols.map((c) => {
                  const active = sort?.key === c.key;
                  return (
                    <th key={c.key} scope="col"
                      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                      className={`px-3 py-2 font-medium whitespace-nowrap ${align(c) === "right" ? "text-right" : "text-left"}`}>
                      <button type="button" onClick={() => setSort(nextSort(sort, c.key))} title={c.hint || "Sort"}
                        className={`inline-flex items-center gap-1 hover:text-gray-800 ${active ? "text-primary-700" : ""}`}>
                        {c.label}
                        {active && (sort.dir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {model.rows.map((r, i) => (
                <tr key={rowKey ? rowKey(r) : i}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={`border-b border-gray-100 ${onRowClick ? "cursor-pointer hover:bg-primary-50/50" : ""}`}>
                  {cols.map((c) => (
                    <td key={c.key} className={`px-3 py-2 tabular-nums ${align(c) === "right" ? "text-right whitespace-nowrap" : c.fmt === "date" || c.nowrap || c.key === "lender" || String(r[c.key] ?? "").length <= 28 ? "whitespace-nowrap" : ""} ${
                      c.derived ? "text-gray-500" : ""}`}>
                      {c.render ? c.render(r) : c.key === "lender" ? lenderName(r.lender) : cell(r[c.key], c.fmt)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {total && (
              <tfoot className={maxHeight ? "sticky bottom-0 z-10 bg-white" : undefined}>
                <tr className="bg-primary-50/60 font-semibold border-t-2 border-primary-200">
                  {cols.map((c) => (
                    <td key={c.key} className={`px-3 py-2 tabular-nums ${align(c) === "right" ? "text-right whitespace-nowrap" : ""}`}>
                      {c.renderTotal ? c.renderTotal(total) : cell(total[c.key], c.fmt || "text")}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {note && <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{note}</div>}
    </div>
  );
}
