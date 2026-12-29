import { useEffect, useRef, useState } from "react";

/*
 * The pinning shell shared by every filter bar (FilterBar, IntelFilterBar,
 * KpiFilterBar). Keeps the filters on screen while a long table or chart
 * scrolls underneath.
 *
 * WHY THE NEGATIVE MARGINS
 * The scroll container is Layout's <main>, whose inner wrapper carries the
 * page gutter (p-4 … xl:p-8). A sticky child inherits that gutter, so its
 * background would stop short of the viewport edges and page content would be
 * visible sliding through the gap beside the controls. `-mx-*` pulls the
 * backdrop out to the full width and the matching `px-*` puts the gutter back
 * on the contents, so the bar reads as one opaque band.
 *
 * WHY THE SENTINEL
 * `position: sticky` gives no styling hook for "currently pinned". A 1px
 * sentinel directly above the bar does: once it scrolls out of the scrollport
 * the bar is pinned, and only then does the border + shadow appear. Without
 * it the bar would carry a shadow while sitting in its natural position at the
 * top of the page, which looks like a rendering fault.
 *
 * IntersectionObserver with no explicit root watches the nearest scrollable
 * ancestor, which is exactly <main>.
 *
 * WHY top IS A CSS VARIABLE
 * On a tabbed page the tab strip pins above this bar, so this bar must start
 * below it. The strip's height is not a constant — it wraps to a second line
 * on a narrow screen — so TabbedPage measures it and publishes the value as
 * --qm-sticky-offset on an ancestor. Inheriting it keeps the two layers
 * flush at every width without either component importing the other. Pages
 * with no tab strip never set the variable and the fallback 0px applies.
 */
export default function StickyFilterBar({ children, className = "", zIndex = "z-30" }) {
  const sentinel = useRef(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    /* The bar pins once it reaches --qm-sticky-offset, not the scrollport's
     * top edge, so the sentinel has to be considered "gone" that many pixels
     * early. Without this the shadow would lag the pin by the tab strip's
     * height — visibly late on a tabbed page, and a no-op (0px) elsewhere. */
    const offset = parseFloat(
      getComputedStyle(el).getPropertyValue("--qm-sticky-offset"),
    ) || 0;
    const io = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { threshold: 0, rootMargin: `-${offset}px 0px 0px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      {/* Pin detector — must sit immediately before the sticky element. */}
      <div ref={sentinel} aria-hidden="true" className="h-px -mb-px" />
      <div
        data-filter-bar=""
        data-stuck={stuck || undefined}
        style={{ top: "var(--qm-sticky-offset, 0px)" }}
        className={[
          "sticky",
          zIndex,
          // full-bleed backdrop, gutter restored on the contents
          "-mx-4 px-4 sm:-mx-6 sm:px-6 xl:-mx-8 xl:px-8",
          "py-3",
          // Opaque enough to hide content scrolling under it. bg-primary-50 is
          // the page background set on Layout's root.
          "bg-primary-50/95 supports-[backdrop-filter]:bg-primary-50/80 supports-[backdrop-filter]:backdrop-blur",
          "transition-shadow duration-200",
          stuck ? "border-b border-gray-200 shadow-sm" : "border-b border-transparent",
          className,
        ].join(" ")}
      >
        {children}
      </div>
    </>
  );
}
