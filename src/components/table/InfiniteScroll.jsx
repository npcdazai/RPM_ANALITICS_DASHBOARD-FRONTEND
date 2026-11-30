import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";

/**
 * Sentinel placed after the last row inside a scroll container. When it comes
 * within `margin` of the container's viewport, `onLoadMore` is called once
 * (the hook guards against duplicate / concurrent next-page requests).
 * Renders the "loading more" / "all loaded" footer row.
 */
export function InfiniteSentinel({ rootRef, onLoadMore, hasMore, loading, colSpan, loaded, total, margin = "200px" }) {
  const ref = useRef(null);
  const cb = useRef(onLoadMore);
  cb.current = onLoadMore;

  useEffect(() => {
    const el = ref.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) cb.current();
      },
      { root: rootRef?.current ?? null, rootMargin: `0px 0px ${margin} 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, rootRef, margin]);

  return (
    <tr ref={ref}>
      <td colSpan={colSpan} className="px-5 py-3 text-center text-xs text-gray-400">
        {loading ? (
          <span className="inline-flex items-center gap-2 text-primary-600 font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading more…
          </span>
        ) : hasMore ? (
          <button type="button" onClick={() => cb.current()} className="font-semibold text-primary-600 hover:underline">
            Load more
          </button>
        ) : total ? (
          `All ${Number(total).toLocaleString("en-IN")} rows loaded`
        ) : total === null ? (
          "End of list"
        ) : null}
        {loaded != null && hasMore && !loading && (
          <span className="ml-2 text-gray-300">({Number(loaded).toLocaleString("en-IN")} shown)</span>
        )}
      </td>
    </tr>
  );
}

/** Skeleton rows while a page (or a jump to another page) is loading. */
export function SkeletonRows({ rows = 8, cols = 6 }) {
  return Array.from({ length: rows }, (_, i) => (
    <tr key={`sk${i}`} className="animate-pulse" aria-hidden="true">
      {Array.from({ length: cols }, (__, j) => (
        <td key={j} className="px-5 py-3">
          <div className="h-3.5 rounded bg-gray-100" style={{ width: `${55 + ((i * 7 + j * 13) % 40)}%` }} />
        </td>
      ))}
    </tr>
  ));
}
