import { CUSTOM, parseFilterSearch, rangeFrom } from "@/features/rpm/filters";

/*
 * "The page is loading NEW figures" (24-Dec-2026, user request): a query is
 * fetching a key that has no data yet -- a date / lender / channel / tab
 * change. Background refreshes (polling, LiveSync) refetch keys that already
 * have data and do not count; nor does reference data (meta.reference: the
 * lender / channel lists the filter bar reads).
 *
 * placeholderData (keepPreviousData) does not set state.data, so a new key
 * still counts while the old numbers stay on screen.
 */
export function isNewKeyLoad(query) {
  return query?.state?.fetchStatus === "fetching"
    && query.state.data === undefined
    && !query.meta?.reference;
}

/** Banner text for the filter in `search` (URL), or a generic line. */
export function loadingLabel(search, slow = false) {
  const tail = slow ? " Large ranges can take up to a minute the first time." : "";
  const f = parseFilterSearch(search);
  if (!f) return `Loading new figures…${tail}`;
  const r = rangeFrom(f);
  const parts = [];
  if (r.from || r.to) {
    parts.push(r.from === r.to ? r.from : `${r.from || "start"} – ${r.to || "today"}`);
  } else {
    parts.push(r.label && r.label !== CUSTOM ? r.label : "All time");
  }
  parts.push(f.lenders.length ? f.lenders.join(", ") : "All lenders");
  parts.push(f.channels.length ? f.channels.map((c) => c.replace(/^group:/, "group ")).join(", ") : "All channels");
  return `Loading figures for ${parts.join(" · ")}…${tail}`;
}
