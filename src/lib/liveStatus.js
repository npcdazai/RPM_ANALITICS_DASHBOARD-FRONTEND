/*
 * Is the server-push channel (LiveSync → GET /api/events, SSE) connected?
 *
 * While it is, the server tells us when data changed ("invalidate" at most
 * once per backend refresh window, CACHE_MIN_REFRESH_SECONDS = 30 s), so
 * 30-second polling and refetch-on-focus only re-download identical cached
 * responses. Queries therefore poll only as a fallback: at their normal
 * cadence while push is down, and at most every SAFETY_POLL_MS while it is up
 * (guards against a stream that looks open but has stalled, e.g. a buffering
 * proxy). A plain module value — read inside React Query callbacks, so no
 * component re-renders when it flips.
 */

export const SAFETY_POLL_MS = 5 * 60_000;

let connected = false;
const listeners = new Set();

export const isLive = () => connected;

export function setLive(value) {
  if (connected === Boolean(value)) return;
  connected = Boolean(value);
  listeners.forEach((fn) => fn(connected));
}

export function onLiveChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** refetchInterval for a query whose normal cadence is `ms` (false = never poll). */
export function pollUnlessLive(ms) {
  if (!ms) return false;
  return () => (connected ? Math.max(ms, SAFETY_POLL_MS) : ms);
}
