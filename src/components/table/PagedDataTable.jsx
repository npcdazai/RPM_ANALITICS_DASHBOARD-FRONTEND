import { memo, useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import usePagedInfinite from "@/hooks/usePagedInfinite";
import PaginationBar from "./PaginationBar";
import { InfiniteSentinel, SkeletonRows } from "./InfiniteScroll";

/**
 * One row, memoized. Infinite-scroll appends re-render only the new rows:
 * earlier rows keep their object identity and `columns` keeps its identity
 * across the table's own fetch-state renders (the parent does not re-render).
 */
const DataRow = memo(function DataRow({ row, columns, dim }) {
  return (
    <tr className={`hover:bg-gray-50/50 transition-colors ${dim ? "opacity-60" : ""}`}>
      {columns.map((col) => (
        <td key={col.key} className="table-cell">
          {col.render ? col.render(row[col.key], row) : row[col.key]}
        </td>
      ))}
    </tr>
  );
});

/**
 * DataTable with server-side pagination AND infinite scrolling (shared paging
 * contract, backend app/services/_paging.py). Same look as components/DataTable.
 *
 *   <PagedDataTable url="/campaign/list" params={{date_from, date_to}}
 *     columns={[{key, label, render?, sortable?}]} defaultSort="date" searchable />
 *
 * `params` = the page's filters; changing them resets to page 1. Use the
 * returned `onTotal` callback (optional) to show the total elsewhere.
 */
export default function PagedDataTable({
  url,
  params,
  columns,
  defaultSort,
  defaultDir = "desc",
  defaultPageSize = 25,
  searchable = false,
  searchPlaceholder = "Search…",
  maxHeight = 520,
  emptyText = "No records for this selection.",
  onTotal,
  header,
}) {
  const table = usePagedInfinite({ url, params, defaultSort, defaultDir, defaultPageSize });
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
  }, [table.startPage, table.sort.key, table.sort.dir, table.q, table.pageSize]);
  useEffect(() => {
    onTotal?.(table.total);
  }, [table.total, onTotal]);

  const empty = !table.isLoading && !table.rows.length;

  return (
    <div className="card overflow-hidden">
      {(searchable || header) && (
        <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-gray-700">{header}</div>
          {searchable && (
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                value={table.searchInput}
                onChange={(e) => table.setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                maxLength={80}
                aria-label={searchPlaceholder}
                className="w-56 text-xs outline-none bg-transparent"
              />
            </label>
          )}
        </div>
      )}

      {table.error && !table.rows.length ? (
        <div className="px-5 py-8 text-center text-sm text-red-600">
          Could not load: {table.error?.response?.data?.detail || table.error.message}
          <button type="button" onClick={() => table.refetch()} className="ml-2 font-semibold underline">Retry</button>
        </div>
      ) : empty ? (
        <div className="px-5 py-8 text-center text-sm text-gray-400">
          {table.q ? `No records match “${table.q}”.` : emptyText}
        </div>
      ) : (
        <div ref={scrollRef} className="overflow-auto" style={{ maxHeight }}>
          <table className="w-full">
            <thead className="sticky top-0 z-10">
              <tr>
                {columns.map((col) => {
                  const active = table.sort.key === col.key;
                  const Icon = !active ? ArrowUpDown : table.sort.dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <th key={col.key} className="table-header"
                        aria-sort={active ? (table.sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                      {col.sortable ? (
                        <button type="button" onClick={() => table.toggleSort(col.key)}
                                className="inline-flex items-center gap-1 hover:text-gray-800">
                          {col.label}
                          <Icon className={`w-3 h-3 ${active ? "" : "opacity-40"}`} />
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {table.isLoading && !table.rows.length ? (
                <SkeletonRows cols={columns.length} />
              ) : (
                table.rows.map((row, i) => (
                  <DataRow key={row._id ?? row.id ?? i} row={row} columns={columns} dim={table.isRefreshing} />
                ))
              )}
              {table.rows.length > 0 && (
                <InfiniteSentinel
                  rootRef={scrollRef}
                  onLoadMore={table.loadMore}
                  hasMore={table.hasNextPage}
                  loading={table.isFetchingNextPage}
                  colSpan={columns.length}
                  total={table.total}
                />
              )}
            </tbody>
          </table>
        </div>
      )}
      <PaginationBar table={table} />
    </div>
  );
}
