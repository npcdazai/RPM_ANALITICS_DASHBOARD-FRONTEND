/**
 * Runtime configuration. Everything tunable lives here so pages never hardcode
 * URLs or polling intervals.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

/**
 * Polling cadences. Polling pauses automatically while the browser tab is
 * hidden (TanStack Query default), so an idle tab costs the API nothing.
 */
export const REFRESH = {
  /** Live operational numbers (today's sign-ups, fees). */
  live: 30_000,
  /** Heavy aggregates the backend caches for minutes (funnel stages). */
  slow: 300_000,
  /** Reference data that only changes on user action (partner lists, report dates). */
  off: false,
};

/** How long cached responses are served without a background refetch. */
export const STALE_TIME = 15_000;
