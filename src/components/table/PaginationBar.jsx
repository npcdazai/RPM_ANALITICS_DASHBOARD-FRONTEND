import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2 } from "lucide-react";
import { pageWindow } from "@/lib/pageWindow";

const btn =
  "min-w-[2rem] h-8 px-2 rounded-lg text-xs font-semibold transition-colors disabled:opacity-30 disabled:cursor-not-allowed";

/**
 * Server-side pagination footer (works with usePagedInfinite).
 * Shows the loaded row range, current page, page size, First / Prev / Next.
 * When the backend reports a total (lists computed in Python) it also shows
 * "of N", the page count, numbered pages and Last; database-paged tables are
 * not counted (total null), so they get Prev / Next only.
 */
export default function PaginationBar({ table, pageSizes = [10, 25, 50, 100] }) {
  const { total, totalPages, currentPage, firstRow, lastRow, pageSize, isRefreshing, isFetchingNextPage } = table;
  const counted = total != null;
  if (counted ? !total : !table.rows?.length && !table.hasPreviousPage) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/40">
      <span className="text-xs text-gray-500 flex items-center gap-2" aria-live="polite">
        Showing <b className="text-gray-700">{firstRow.toLocaleString("en-IN")}–{lastRow.toLocaleString("en-IN")}</b>
        {counted && (
          <>
            {" "}of <b className="text-gray-700">{total.toLocaleString("en-IN")}</b>
          </>
        )}
        {" "}· Page <b className="text-gray-700">{currentPage}</b>
        {counted && <> of {totalPages}</>}
        {(isRefreshing || isFetchingNextPage) && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-500" />}
      </span>

      <div className="flex flex-wrap items-center gap-1">
        <select
          value={pageSize}
          onChange={(e) => table.setPageSize(Number(e.target.value))}
          aria-label="Rows per page"
          className="mr-2 px-2 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-600 outline-none cursor-pointer"
        >
          {pageSizes.map((n) => (
            <option key={n} value={n}>{n} / page</option>
          ))}
        </select>
        <button type="button" className={`${btn} text-gray-500 hover:bg-gray-200/70`} aria-label="First page"
                disabled={currentPage <= 1 && table.startPage <= 1} onClick={() => table.goToPage(1)}>
          <ChevronsLeft className="w-4 h-4 mx-auto" />
        </button>
        <button type="button" className={`${btn} text-gray-500 hover:bg-gray-200/70`} aria-label="Previous page"
                disabled={!table.hasPreviousPage} onClick={table.prevPage}>
          <ChevronLeft className="w-4 h-4 mx-auto" />
        </button>
        {counted && pageWindow(currentPage, totalPages).map((n) =>
          typeof n === "string" ? (
            <span key={n} className="px-1 text-xs text-gray-400">…</span>
          ) : (
            <button
              key={n}
              type="button"
              aria-current={n === currentPage ? "page" : undefined}
              onClick={() => table.goToPage(n)}
              className={`${btn} ${n === currentPage ? "bg-primary-600 text-white" : "text-gray-600 hover:bg-gray-200/70"}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" className={`${btn} text-gray-500 hover:bg-gray-200/70`} aria-label="Next page"
                disabled={!table.hasNextPage} onClick={table.nextPage}>
          <ChevronRight className="w-4 h-4 mx-auto" />
        </button>
        {counted && (
          <button type="button" className={`${btn} text-gray-500 hover:bg-gray-200/70`} aria-label="Last page"
                  disabled={currentPage >= totalPages} onClick={() => table.goToPage(totalPages)}>
            <ChevronsRight className="w-4 h-4 mx-auto" />
          </button>
        )}
      </div>
    </div>
  );
}
