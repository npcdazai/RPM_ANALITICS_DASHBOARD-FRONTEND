import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from "lucide-react";
import { csvOf, downloadCsv } from "@/features/intel/lib/csv";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import { formatNumber } from "@/lib/format";
import { fmtDayLong, fmtValue } from "../catalog";
import { EmptyState } from "./kpiParts";

const PAGE = 100;

/**
 * Detailed rows of a drill-down: one row per day x channel x lender x region x
 * segment (aggregated, no personal data). Search, sortable columns, CSV export.
 */
export default function DrillTable({ rows, unit, isRatio, kpiLabel, fileName }) {
  const [q, setQ] = useState("");
  const query = useDebouncedValue(q, 150).trim().toLowerCase();
  const [sort, setSort] = useState({ key: "d", dir: "desc" });
  const [limit, setLimit] = useState(PAGE);

  const columns = useMemo(() => [
    { key: "d", label: "Date", render: (v) => fmtDayLong(v), csv: (v) => v },
    { key: "channel", label: "Channel" },
    { key: "lender", label: "Lender" },
    { key: "region", label: "Region" },
    { key: "segment", label: "Segment" },
    ...(isRatio
      ? [
          { key: "num", label: "Numerator", num: true, render: (v) => formatNumber(Math.round(v ?? 0)) },
          { key: "den", label: "Base", num: true, render: (v) => formatNumber(Math.round(v ?? 0)) },
          { key: "value", label: kpiLabel, num: true, render: (v) => fmtValue(unit, v) },
        ]
      : [{ key: "num", label: kpiLabel, num: true, render: (v) => fmtValue(unit, v, { exact: true }) }]),
  ], [isRatio, unit, kpiLabel]);

  const filtered = useMemo(() => {
    const list = query
      ? rows.filter((r) => ["d", "channel", "lender", "region", "segment"].some((k) => String(r[k] ?? "").toLowerCase().includes(query)))
      : rows;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const x = a[sort.key], y = b[sort.key];
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [rows, query, sort]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "d" || columns.find((c) => c.key === key)?.num ? "desc" : "asc" }));

  const exportCsv = () =>
    downloadCsv(`${fileName}.csv`, csvOf({
      columns: columns.map((c) => ({ key: c.key, label: c.label })),
      rows: filtered.map((r) => ({ ...r, value: r.value != null ? Number(r.value).toFixed(2) : "" })),
    }));

  if (!rows?.length) return <EmptyState text="No rows for this selection" />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex flex-1 min-w-[12rem] items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm focus-within:border-primary-400">
          <Search className="w-4 h-4 text-gray-400" aria-hidden="true" />
          <span className="sr-only">Search rows</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Search date, channel, lender, region…"
            className="w-full bg-transparent text-sm outline-none" />
        </label>
        <span className="text-xs text-gray-500 tabular-nums">{formatNumber(filtered.length)} of {formatNumber(rows.length)} rows</span>
        <button type="button" onClick={exportCsv} disabled={!filtered.length}
          className="flex items-center gap-1.5 rounded-xl bg-primary-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50">
          <Download className="w-4 h-4" aria-hidden="true" /> Export CSV
        </button>
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-auto max-h-[32rem]">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="sticky top-0 z-10">
              <tr>
                {columns.map((c) => {
                  const on = sort.key === c.key;
                  const Icon = !on ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <th key={c.key} className={`table-header ${c.num ? "text-right" : ""}`}
                      aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" onClick={() => toggleSort(c.key)}
                        className={`inline-flex items-center gap-1 hover:text-primary-700 ${on ? "text-primary-700" : ""}`}>
                        {c.label}<Icon className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.slice(0, limit).map((r, i) => (
                <tr key={`${r.d}-${r.channel}-${r.lender}-${r.region}-${r.segment}-${i}`} className="hover:bg-gray-50/70">
                  {columns.map((c) => (
                    <td key={c.key} className={`table-cell ${c.num ? "text-right tabular-nums" : ""}`}>
                      {c.render ? c.render(r[c.key], r) : r[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > limit && (
          <div className="border-t border-gray-100 px-4 py-2.5 text-center">
            <button type="button" onClick={() => setLimit((n) => n + PAGE * 4)}
              className="text-xs font-semibold text-primary-600 hover:text-primary-800">
              Show more ({formatNumber(filtered.length - limit)} left)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
