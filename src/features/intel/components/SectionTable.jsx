import { useState } from "react";
import { Download } from "lucide-react";
import { fmt, formatStatus, stdClass, stdForCol } from "../lib/intelFormat";
import { csvOf, downloadCsv } from "../lib/csv";
import RowTooltip from "./RowTooltip";
import { sortRows } from "../lib/sortRows";

/*
 * Generic table section — port of the portal's tableHtml (intel.html:403-428),
 * styled like the Executive Overview tables.
 *
 * Behaviours: total row, `link` rows (click → filter by that row), `delta`
 * colouring of abs/rel, achievement colouring (ach / *_ach / pace), pp-gap
 * colouring, standards colouring of pct cells, `_tip` hover tooltips,
 * `bridge` row kinds, empty state, client-side CSV.
 */

const TONE = {
  pos: "text-emerald-600",
  neg: "text-red-600",
  amb: "text-amber-600",
  good: "text-emerald-700 bg-emerald-50/70",
  bad: "text-red-700 bg-red-50/70",
};

const API_STATUS_TONE = {
  ok: "bg-emerald-50 text-emerald-700",
  up: "bg-emerald-50 text-emerald-700",
  healthy: "bg-emerald-50 text-emerald-700",
  degraded: "bg-amber-50 text-amber-700",
  slow: "bg-amber-50 text-amber-700",
  down: "bg-red-50 text-red-700",
  failing: "bg-red-50 text-red-700",
};

const STATUS_TONE = {
  met: "bg-emerald-50 text-emerald-700",
  short: "bg-red-50 text-red-700",
  running: "bg-primary-50 text-primary-700",
  upcoming: "bg-gray-100 text-gray-500",
};

function cellTone(section, col, row, value, f, standards) {
  const isNum = typeof value === "number";
  const sign = section.delta && (col.key === "abs" || col.key === "rel") && isNum
    ? value > 0 ? "pos" : value < 0 ? "neg" : "" : "";
  const hasAch = section.ach || (section.columns || []).some((c) => c.key === "ach");
  const ach = hasAch && /ach$|_ach$|^pace$/.test(col.key) && isNum
    ? value >= 100 ? "pos" : value >= 90 ? "amb" : "neg" : "";
  const gap = col.fmt === "pp" && isNum ? (value >= 0 ? "pos" : "neg") : "";
  let std = "";
  let stdTitle;
  if (!sign && !ach && !gap && f === "pct") {
    const st = stdForCol(standards, col.key);
    std = stdClass(st, value);
    if (std) stdTitle = `standard ${st.direction === "lower" ? "≤" : "≥"} ${st.value}%`;
  }
  return { tone: TONE[sign || ach || gap || std] || "", stdTitle };
}

export function Cell({ section, col, row, standards }) {
  let f = col.fmt === "auto" ? row.fmt || "int" : col.fmt;
  if (section.delta && col.key === "abs" && row.fmt === "pct") f = "pp";
  const v = row[col.key];
  const left = col.fmt === "text";
  const base = `px-5 py-3 whitespace-nowrap ${left ? "text-left text-gray-700" : "text-right font-medium text-gray-800"}`;

  if (f === "status") {
    return (
      <td className={`${base} text-left`}>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_TONE[v] || "bg-gray-100 text-gray-600"}`}>
          {formatStatus(v)}
        </span>
      </td>
    );
  }
  if (f === "apistatus") {
    const key = String(v ?? "").toLowerCase();
    const tone = Object.entries(API_STATUS_TONE).find(([k]) => key.includes(k))?.[1] || "bg-gray-100 text-gray-600";
    return (
      <td className={`${base} text-left`}>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${tone}`}>{v ?? "—"}</span>
      </td>
    );
  }
  const { tone, stdTitle } = cellTone(section, col, row, v, f, standards);
  return (
    <td className={`${base} ${tone}`} title={stdTitle}>
      {fmt(v, f, row)}
    </td>
  );
}

const BRIDGE_ROW = {
  subtotal: "bg-gray-50 font-semibold",
  total: "bg-primary-50 font-semibold",
  sub: "bg-gray-50 font-semibold",
};

export default function SectionTable({ section, standards, onLink, activeFilters, pageKey }) {
  const [tip, setTip] = useState(null);
  // `section.sortable` (lib/pageTrims SORTABLE_SECTIONS): click a header to sort.
  const [sort, setSort] = useState(null);
  const cols = (section.columns ?? []).map((c) =>
    Array.isArray(c) ? { key: c[0], label: c[1], fmt: c[2] } : c,
  );
  const rows = section.sortable ? sortRows(section.rows ?? [], sort) : section.rows ?? [];
  const toggleSort = (key) => setSort((cur) => (
    cur?.key === key ? { key, dir: cur.dir === "desc" ? "asc" : "desc" } : { key, dir: "desc" }));
  const empty = !rows.length && !section.total;
  const linkable = Boolean(section.link && onLink);

  const exportCsv = () => {
    const name = `QM_${pageKey}_${String(section.title || "table").slice(0, 40).replace(/\W+/g, "_")}.csv`;
    downloadCsv(name, csvOf({ ...section, columns: cols }));
  };

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-gray-700">{section.title}</span>
        {!empty && (
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            title="Download this table as CSV"
          >
            <Download className="w-3 h-3" /> CSV
          </button>
        )}
      </div>
      {empty ? (
        <div className="px-5 py-8 text-center text-sm text-gray-400">
          {section.empty || "No data for this selection."}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {cols.map((c) => (
                  <th
                    key={c.key}
                    aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={`px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap ${
                      c.fmt === "text" ? "text-left" : "text-right"
                    }`}
                  >
                    {section.sortable ? (
                      <button type="button" onClick={() => toggleSort(c.key)} title="Sort by this column"
                        className="uppercase tracking-wide font-semibold hover:text-gray-800">
                        {c.label}{sort?.key === c.key ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
                      </button>
                    ) : c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const bridge = section.bridge && row.kind ? BRIDGE_ROW[row.kind] || "" : "";
                const zebra = row.total ? "bg-primary-50 font-semibold" : bridge || (i % 2 ? "bg-gray-50/50" : "bg-white");
                return (
                  <tr
                    key={i}
                    className={`${zebra} ${linkable ? "cursor-pointer hover:bg-primary-50/60" : ""} ${row._tip ? "hover:bg-primary-50/40" : ""}`}
                    onClick={linkable ? () => onLink(row[cols[0]?.key]) : undefined}
                    onMouseEnter={row._tip ? (e) => setTip({ data: row._tip, x: e.clientX, y: e.clientY }) : undefined}
                    onMouseMove={row._tip ? (e) => setTip((t) => t && { ...t, x: e.clientX, y: e.clientY }) : undefined}
                    onMouseLeave={row._tip ? () => setTip(null) : undefined}
                    title={linkable ? "Filter the dashboard to this row" : undefined}
                  >
                    {cols.map((c) => (
                      <Cell key={c.key} section={section} col={c} row={row} standards={standards} />
                    ))}
                  </tr>
                );
              })}
              {section.total && (
                <tr className="bg-primary-50 font-semibold border-t border-primary-100">
                  {cols.map((c) => (
                    <Cell key={c.key} section={section} col={c} row={section.total} standards={standards} />
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {section.note && (
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{section.note}</div>
      )}
      {tip && <RowTooltip tip={tip.data} x={tip.x} y={tip.y} filters={activeFilters} />}
    </div>
  );
}
