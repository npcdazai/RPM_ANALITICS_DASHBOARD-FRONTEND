import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Measures a pinned element and hands back the style that tells everything
 * below it how far down to start.
 *
 * A page can have two stacked sticky layers: a tab strip at the very top and
 * the filter band (StickyFilterBar) beneath it. CSS `position: sticky` has no
 * notion of a stack — the second layer needs an explicit `top`, and that value
 * is the first layer's height. Hard-coding it breaks the moment the strip
 * wraps to a second line on a narrow screen, leaving either an overlap or a
 * gap that page content scrolls through.
 *
 * So: measure the strip, publish the height as the --qm-sticky-offset custom
 * property on a shared ancestor, and let StickyFilterBar inherit it. Pages
 * with no strip never call this and the fallback 0px applies.
 *
 *   const { ref, offsetStyle } = useStickyOffset();
 *   <div style={offsetStyle}>
 *     <div ref={ref} className="sticky top-0 z-40">…tabs…</div>
 *     …page, containing a StickyFilterBar…
 *   </div>
 */
export default function useStickyOffset() {
  const [height, setHeight] = useState(0);
  const el = useRef(null);

  /* A callback ref, not useRef alone: the node arrives after mount and the
   * first measurement has to happen then, or the band sits at 0 until some
   * unrelated resize nudges the observer. */
  const ref = useCallback((node) => {
    el.current = node;
    setHeight(node ? node.getBoundingClientRect().height : 0);
  }, []);

  useEffect(() => {
    const node = el.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) =>
      // +1 for the bottom border, which contentRect excludes.
      setHeight(entry.contentRect.height + 1),
    );
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  return { ref, offsetStyle: { "--qm-sticky-offset": `${height}px` } };
}
