import { useEffect, useRef, useState } from "react";

/*
 * Renders its children only once the placeholder is near the viewport
 * (IntersectionObserver, 400px ahead), then keeps them mounted. The first
 * `eager` sections of a page render immediately so the top of the page never
 * waits. Without IntersectionObserver (old browsers, tests) it renders at once.
 */
export default function LazySection({ eager = false, minHeight = 240, children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    eager || typeof window === "undefined" || !("IntersectionObserver" in window),
  );

  useEffect(() => {
    if (visible || !ref.current) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);

  if (visible) return children;
  return (
    <div ref={ref} className="card animate-pulse" style={{ minHeight }} aria-busy="true">
      <div className="px-5 py-3 border-b border-gray-100">
        <div className="h-4 w-56 rounded bg-gray-100" />
      </div>
    </div>
  );
}

/** Skeleton shown while the chart library chunk downloads. */
export function ChartSkeleton() {
  return (
    <div className="card animate-pulse" style={{ minHeight: 360 }} aria-busy="true">
      <div className="px-5 py-3 border-b border-gray-100">
        <div className="h-4 w-56 rounded bg-gray-100" />
      </div>
      <div className="m-4 h-[300px] rounded bg-gray-50" />
    </div>
  );
}
