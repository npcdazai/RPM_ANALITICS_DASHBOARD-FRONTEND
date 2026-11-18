import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

/**
 * Pagination footer for client-side paged tables.
 *
 * `page` is 1-indexed. Renders nothing when everything fits on one page.
 */
export default function TablePager({
  page,
  pages,
  total,
  pageSize,
  onPage,
  onPageSize,
  pageSizeOptions = [10, 25, 50, 100],
}) {
  if (!total) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const buttons = [
    { icon: ChevronsLeft, to: 1, dis: page === 1, label: "First page" },
    { icon: ChevronLeft, to: page - 1, dis: page === 1, label: "Previous page" },
  ];
  const after = [
    { icon: ChevronRight, to: page + 1, dis: page >= pages, label: "Next page" },
    { icon: ChevronsRight, to: pages, dis: page >= pages, label: "Last page" },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50/40">
      <span className="text-xs text-gray-500">
        Showing {from} to {to} of {total.toLocaleString("en-IN")} entries
      </span>

      <div className="flex items-center gap-1">
        {onPageSize && (
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="mr-2 px-2 py-1.5 rounded-lg text-xs font-semibold bg-white border border-gray-200 text-gray-600 outline-none cursor-pointer"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        )}

        {buttons.map((b, i) => (
          <button
            key={`b${i}`}
            disabled={b.dis}
            onClick={() => onPage(b.to)}
            aria-label={b.label}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200/70 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <b.icon className="w-4 h-4" />
          </button>
        ))}

        <span className="px-3 text-xs font-semibold text-gray-700 whitespace-nowrap">
          Page {page} of {pages}
        </span>

        {after.map((b, i) => (
          <button
            key={`a${i}`}
            disabled={b.dis}
            onClick={() => onPage(b.to)}
            aria-label={b.label}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200/70 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <b.icon className="w-4 h-4" />
          </button>
        ))}
      </div>
    </div>
  );
}
