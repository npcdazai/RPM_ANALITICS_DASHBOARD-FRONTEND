import { useSearchParams } from "react-router-dom";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { visibleTabs } from "@/lib/tabs";
import useStickyOffset from "@/hooks/useStickyOffset";

/**
 * One sidebar page made of several sub-pages (routes.jsx `tabbed(...)`).
 * The tab lives in the URL (?tab=<key>) so old URLs can redirect straight to
 * it and Back works. Only tabs whose permission the user holds are shown;
 * an unknown or forbidden ?tab= falls back to the first visible tab.
 * Each tab renders its own page (heading, filters, data) unchanged.
 */
export default function TabbedPage({ tabs }) {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  /* Publishes the pinned strip's height so this page's StickyFilterBar starts
   * flush beneath it. See the hook for why it is measured, not a constant. */
  const { ref: stripRef, offsetStyle } = useStickyOffset();
  const shown = visibleTabs(tabs, (perm) => hasPermission(user, perm));
  if (!shown.length) {
    return <p className="text-sm text-gray-500">You do not have access to this page.</p>;
  }
  const active = shown.find((t) => t.key === params.get("tab")) || shown[0];

  const select = (key) => {
    // Keep the shared filters (dates, channel, lender, basis); drop the
    // previous tab's own controls so they do not leak into the next one.
    const next = new URLSearchParams();
    for (const k of ["from", "to", "basis", "view", "channel", "lf"]) {
      const v = params.get(k);
      if (v) next.set(k, v);
    }
    if (key !== shown[0].key) next.set("tab", key);
    setParams(next, { replace: false });
  };

  const { Component, props } = active;
  return (
    <div className="space-y-5" style={offsetStyle}>
      {shown.length > 1 && (
        <div
          ref={stripRef}
          role="tablist"
          aria-label="Page view"
          /* Pinned above the page's own filter band. z-40 keeps it over that
             band (z-30), and the full-bleed backdrop matches StickyFilterBar
             so the two read as one header rather than two floating strips. */
          className="sticky top-0 z-40 flex flex-wrap gap-1 border-b border-gray-200
                     -mx-4 px-4 sm:-mx-6 sm:px-6 xl:-mx-8 xl:px-8 pt-1
                     bg-primary-50/95 supports-[backdrop-filter]:bg-primary-50/80 supports-[backdrop-filter]:backdrop-blur"
        >
          {shown.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === active.key}
              data-testid={`page-tab-${t.key}`}
              onClick={() => select(t.key)}
              onMouseEnter={() => t.Component.preload?.()}
              className={`px-4 py-2.5 -mb-px border-b-2 text-sm font-semibold transition-colors ${
                t.key === active.key
                  ? "border-primary-600 text-primary-700"
                  : "border-transparent text-gray-500 hover:text-gray-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <Component key={active.key} {...props} />
    </div>
  );
}
