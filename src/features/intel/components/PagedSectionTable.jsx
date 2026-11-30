import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Loader2, Search } from "lucide-react";
import api from "@/lib/apiClient";
import usePagedInfinite from "@/hooks/usePagedInfinite";
import PaginationBar from "@/components/table/PaginationBar";
import { InfiniteSentinel, SkeletonRows } from "@/components/table/InfiniteScroll";
import { triggerBlobDownload } from "../api";
import { Cell } from "./SectionTable";
import { notifyError } from "@/lib/notify";

/*
 * A record-list intel section served page by page (section.paging, backend
 * app/services/_paging.py via GET /api/intel/<page>/table/<id>).
 *
 * Pagination + infinite scrolling together (see usePagedInfinite):
 *   - page 1 comes embedded in the page response (no extra request);
 *   - scrolling the table body near its end appends the next page;
 *   - Prev / Next / page numbers / page size jump to that page;
 *   - header click sorts on the server; the search box (debounced) searches
 *     on the server; both reset to page 1. Filters of the page reset too.
 */
/**
 * One row. Memoized: when infinite scroll appends a page, rows already on
 * screen keep their object identity (mergeRows) and their props, so only the
 * new rows render — appending costs O(new rows), not O(all loaded rows).
 */
const PagedRow = memo(function PagedRow({ row, odd, dim, cols, section, standards, onLink }) {
  return (
    <tr
      className={`${odd ? "bg-gray-50/50" : "bg-white"} ${onLink ? "cursor-pointer hover:bg-primary-50/60" : ""} ${
        dim ? "opacity-60" : ""
      }`}
      onClick={onLink ? () => onLink(row[cols[0]?.key]) : undefined}
    >
      {cols.map((c) => (
        <Cell key={c.key} section={section} col={c} row={row} standards={standards} />
      ))}
    </tr>
  );
});

export default function PagedSectionTable({ section, pageKey, tableParams, standards, onLink }) {
  const paging = section.paging;
  const cols = useMemo(
    () => (section.columns ?? []).map((c) => (Array.isArray(c) ? { key: c[0], label: c[1], fmt: c[2] } : c)),
    [section.columns],
  );
  const sortable = useMemo(() => new Set(paging.sortable || []), [paging.sortable]);
  const url = `/intel/${pageKey}/table/${paging.id}`;
  const initial = useMemo(
    () => ({ ...paging, rows: section.rows ?? [] }),
    // the embedded page is replaced whenever the page payload changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [section],
  );

  const table = usePagedInfinite({
    url,
    params: tableParams,
    initial,
    defaultSort: paging.sort,
    defaultDir: paging.dir,
    defaultPageSize: paging.page_size,
  });

  const scrollRef = useRef(null);
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
  }, [table.startPage, table.sort.key, table.sort.dir, table.q, table.pageSize]);

  // Stable click handler for the memoized rows (the parent passes a new arrow each render).
  const onLinkRef = useRef(onLink);
  onLinkRef.current = onLink;
  const handleLink = useCallback((value) => onLinkRef.current?.(value), []);

  const [downloading, setDownloading] = useState(false);
  const downloadCsv = async () => {
    setDownloading(true);
    try {
      const res = await api.get(url, {
        params: { ...(tableParams || {}), format: "csv", sort: table.sort.key, dir: table.sort.dir,
                  ...(table.q ? { q: table.q } : {}) },
        responseType: "blob",
        timeout: 0,   // streams every matching row; can exceed the default timeout
      });
      triggerBlobDownload(res.data, `QM_${pageKey}_${paging.id}.csv`);
    } catch (e) {
      notifyError(e, "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const linkable = Boolean(section.link && onLink);
  const showSearch = paging.searchable && !section.search_param;
  const empty = !table.isLoading && !table.rows.length;

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-semibold text-gray-700">
          {section.title}
          {table.total != null ? (
            <span className="ml-2 text-xs font-medium text-gray-400">
              {table.total.toLocaleString("en-IN")} {table.q ? "matching" : "rows"}
            </span>
          ) : table.startPage === 1 && table.rows.length > 0 ? (
            // not counted by the backend: what is loaded, "+" while more pages exist
            <span className="ml-2 text-xs font-medium text-gray-400">
              {table.rows.length.toLocaleString("en-IN")}{table.hasNextPage ? "+" : ""} {table.q ? "matching" : "rows"}
            </span>
          ) : null}
        </span>
        <div className="flex items-center gap-2">
          {showSearch && (
            <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-white">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                value={table.searchInput}
                onChange={(e) => table.setSearch(e.target.value)}
                placeholder="Search…"
                maxLength={80}
                aria-label={`Search ${section.title}`}
                className="w-44 text-xs outline-none bg-transparent"
              />
            </label>
          )}
          <button
            type="button"
            onClick={downloadCsv}
            disabled={downloading || !table.rows.length}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors disabled:opacity-40"
            title="Download every matching row as CSV (server-side)"
          >
            {downloading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />} CSV
          </button>
        </div>
      </div>

      {table.error && !table.rows.length ? (
        <div className="px-5 py-8 text-center text-sm text-red-600">
          Could not load this table: {table.error?.response?.data?.detail || table.error.message}{" "}
          <button type="button" onClick={() => table.refetch()} className="ml-2 font-semibold underline">Retry</button>
        </div>
      ) : empty ? (
        <div className="px-5 py-8 text-center text-sm text-gray-400">
          {table.q ? `No rows match “${table.q}”.` : section.empty || "No data for this selection."}
        </div>
      ) : (
        <div ref={scrollRef} className="overflow-auto max-h-[70vh]">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50 border-b border-gray-100">
                {cols.map((c) => {
                  const active = table.sort.key === c.key;
                  const Icon = !active ? ArrowUpDown : table.sort.dir === "asc" ? ArrowUp : ArrowDown;
                  return (
                    <th
                      key={c.key}
                      aria-sort={active ? (table.sort.dir === "asc" ? "ascending" : "descending") : undefined}
                      className={`px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap ${
                        c.fmt === "text" ? "text-left" : "text-right"
                      }`}
                    >
                      {sortable.has(c.key) ? (
                        <button type="button" onClick={() => table.toggleSort(c.key)}
                                className={`inline-flex items-center gap-1 uppercase hover:text-gray-800 ${active ? "text-gray-800" : ""}`}
                                title="Sort">
                          {c.label}
                          <Icon className={`w-3 h-3 ${active ? "" : "opacity-40"}`} />
                        </button>
                      ) : (
                        c.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {table.isLoading && !table.rows.length ? (
                <SkeletonRows cols={cols.length} />
              ) : (
                table.rows.map((row, i) => (
                  <PagedRow
                    key={row._id ?? i}
                    row={row}
                    odd={i % 2 === 1}
                    dim={table.isRefreshing}
                    cols={cols}
                    section={section}
                    standards={standards}
                    onLink={linkable ? handleLink : undefined}
                  />
                ))
              )}
              {table.rows.length > 0 && (
                <InfiniteSentinel
                  rootRef={scrollRef}
                  onLoadMore={table.loadMore}
                  hasMore={table.hasNextPage}
                  loading={table.isFetchingNextPage}
                  colSpan={cols.length}
                  total={table.total}
                />
              )}
            </tbody>
            {section.total && (
              <tfoot>
                <tr className="bg-primary-50 font-semibold border-t border-primary-100">
                  {cols.map((c) => (
                    <Cell key={c.key} section={section} col={c} row={section.total} standards={standards} />
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      <PaginationBar table={table} pageSizes={paging.page_sizes} />
      {section.note && (
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">{section.note}</div>
      )}
    </div>
  );
}
