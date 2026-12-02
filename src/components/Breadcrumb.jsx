import { Fragment } from "react";
import { ChevronRight, Home } from "lucide-react";

/**
 * Breadcrumb for child pages (e.g. a deep-dive opened from a page).
 *
 *   <Breadcrumb items={[
 *     { label: "Key Metrics" },                                  // plain text (a sidebar section)
 *     { label: "Rejection Analysis", onClick: back },             // clickable
 *     { label: "System checks", onClick: openCategory, color },   // optional colour swatch
 *     { label: "Credit · Bureau score below cut-off" },           // last item = current page
 *   ]} />
 *
 * Rendered as a highlighted bar: clickable crumbs are soft brand chips, the
 * current page (always the last item; aria-current, not clickable) is a solid
 * brand chip. Long labels truncate with the full text in a tooltip.
 */
export default function Breadcrumb({ items }) {
  if (!items?.length) return null;
  return (
    <nav aria-label="Breadcrumb"
      className="rounded-xl border border-primary-100 bg-white px-3 py-2 shadow-sm ring-1 ring-primary-50">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm">
        {items.map((it, i) => {
          const first = i === 0;
          const last = i === items.length - 1;
          const swatch = it.color && (
            <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0 ring-1 ring-white/70" style={{ background: it.color }} aria-hidden="true" />
          );
          return (
            <Fragment key={`${i}-${it.label}`}>
              <li className="flex items-center min-w-0">
                {last ? (
                  <span aria-current="page" title={it.label}
                    className="flex items-center gap-1.5 rounded-lg bg-primary-600 px-2.5 py-1 font-semibold text-white shadow-sm truncate max-w-[30rem]">
                    {swatch}{it.label}
                  </span>
                ) : it.onClick ? (
                  <button type="button" onClick={it.onClick} title={it.title || it.label}
                    className="flex items-center gap-1.5 rounded-lg bg-primary-50 px-2.5 py-1 font-medium text-primary-700 hover:bg-primary-100 hover:text-primary-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 transition-colors truncate max-w-[18rem]">
                    {swatch}{it.label}
                  </button>
                ) : (
                  <span title={it.label}
                    className="flex items-center gap-1.5 px-1.5 py-1 font-medium text-gray-500 truncate max-w-[18rem]">
                    {first && <Home className="w-3.5 h-3.5 text-gray-400" aria-hidden="true" />}
                    {swatch}{it.label}
                  </span>
                )}
              </li>
              {!last && (
                <li aria-hidden="true" className="text-primary-300">
                  <ChevronRight className="w-4 h-4" />
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
