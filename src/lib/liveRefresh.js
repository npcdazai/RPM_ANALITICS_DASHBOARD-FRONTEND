import { STALE_TIME } from "@/config/env";

/*
 * Which on-screen queries a server "invalidate" event should refetch now.
 *
 * The server bumps its data generation every 15-30 s on a busy day, so a page
 * that has just loaded usually receives an event within seconds and used to
 * download everything a second time (Dashboard: every overview call at ~1 s
 * and again at ~5.5 s, 02-Dec-2026). A query whose data is younger than
 * FRESH_MS (= the app's staleTime) is left alone now and refreshed once, when
 * it turns FRESH_MS old: the event may still be newer than its data, so it is
 * deferred, not dropped. Queries still loading (no data yet) are not touched.
 */
export const FRESH_MS = STALE_TIME;

/** Split queries into those to refetch now and those to refetch after `waitMs`. */
export function planRefresh(queries, now = Date.now(), freshMs = FRESH_MS) {
  const refetchNow = [];
  const later = [];
  let waitMs = 0;
  for (const q of queries) {
    const updated = q.state?.dataUpdatedAt || 0;
    if (!updated) continue;                       // first load still in flight: it is already fresh
    const age = now - updated;
    if (age >= freshMs) {
      refetchNow.push(q);
    } else {
      later.push(q);
      waitMs = Math.max(waitMs, freshMs - age);
    }
  }
  return { refetchNow, later, waitMs };
}
