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

  const { Component, props } = active;
  const go = (key) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set("tab", key);
    return n;
  });
  return (
    <div className="space-y-5">
      {shown.length > 1 && (
        <div role="tablist" aria-label="Pages in this section" data-testid="page-tabs" className="flex flex-wrap gap-1 border-b border-gray-200">
          {shown.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={t.key === active.key} onClick={() => go(t.key)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${
                t.key === active.key ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      <Component key={active.key} {...props} />
    </div>
  );
}
