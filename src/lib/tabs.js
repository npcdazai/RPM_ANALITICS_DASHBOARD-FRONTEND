/** Tabs of a TabbedPage the user may open (`can(permission)`), in order. */
export function visibleTabs(tabs, can) {
  return (tabs || []).filter((t) => !t.permission || can(t.permission));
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
