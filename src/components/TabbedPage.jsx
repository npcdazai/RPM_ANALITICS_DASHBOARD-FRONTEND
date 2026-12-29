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
  const [params] = useSearchParams();
  const shown = visibleTabs(tabs, (perm) => hasPermission(user, perm));
  if (!shown.length) {
    return <p className="text-sm text-gray-500">You do not have access to this page.</p>;
  }
  const active = shown.find((t) => t.key === params.get("tab")) || shown[0];

  const { Component, props } = active;
  // Sub-pages are listed under their page in the sidebar (Layout, 24-Dec-2026),
  // so the page no longer carries its own tab strip; a small caption names
  // the sub-page.
  return (
    <div className="space-y-5">
      {shown.length > 1 && (
        <p className="text-xs font-semibold uppercase tracking-wider text-primary-600" data-testid="page-subtab">
          {active.label}
        </p>
      )}
      <Component key={active.key} {...props} />
    </div>
  );
}
