import { withSharedFilters } from "@/features/rpm/filters";

/** Tabs of a TabbedPage the user may open (any of its permissions), in order. */
export function visibleTabs(tabs, can) {
  return (tabs || []).filter((t) => !t.permission || [t.permission].flat().some(can));
}

/**
 * Target of an old-URL redirect: `to` (path + optional ?query) with the
 * current query string carried over, so filters in an old bookmark survive.
 * Keys in `to` (e.g. tab=by-day) win over the old URL's.
 *   redirectTarget("/intel/funnel?tab=by-day", "?from=2026-12-01")
 *     -> "/intel/funnel?from=2026-12-01&tab=by-day"
 */
export function redirectTarget(to, currentSearch = "") {
  const [path, query = ""] = to.split("?");
  const next = new URLSearchParams(currentSearch);
  for (const [k, v] of new URLSearchParams(query)) next.set(k, v);
  const s = next.toString();
  return s ? `${path}?${s}` : path;
}

/** Sidebar sub-links of a tabbed page (`?tab=<key>`; first tab = no param). */
export function subTabLinks(item, can, pathname, search) {
  const shown = visibleTabs(item.tabs, can);
  if (shown.length < 2) return [];
  const onPage = pathname === item.path;
  const current = onPage ? new URLSearchParams(search).get("tab") : null;
  const activeKey = onPage ? (shown.find((t) => t.key === current) || shown[0]).key : null;
  return shown.map((t, i) => {
    const q = new URLSearchParams(withSharedFilters(item.path, search).split("?")[1] || "");
    q.delete("tab");
    if (i > 0) q.set("tab", t.key);
    const qs = q.toString();
    return { key: t.key, label: t.label, to: qs ? `${item.path}?${qs}` : item.path, active: t.key === activeKey, tab: t };
  });
}

