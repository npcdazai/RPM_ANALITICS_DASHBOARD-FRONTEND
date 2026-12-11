import { useSearchParams } from "react-router-dom";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { visibleTabs } from "@/lib/tabs";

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
    <div className="space-y-5">
      {shown.length > 1 && (
        <div role="tablist" aria-label="Page view" className="flex flex-wrap gap-1 border-b border-gray-200">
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
