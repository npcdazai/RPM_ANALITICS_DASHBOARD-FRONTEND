import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContext";
import { getToken } from "@/lib/apiClient";
import { API_BASE_URL } from "@/config/env";
import { isLive, setLive } from "@/lib/liveStatus";
import { planRefresh } from "@/lib/liveRefresh";

// Every open dashboard receives the "invalidate" event at the same moment. A
// random delay spreads their refetches over a few seconds so the API sees a
// gentle ramp instead of one synchronized burst.
const MAX_JITTER_MS = 5000;

/**
 * Opens an SSE stream to the backend and refetches on-screen data when the
 * server reports new data (it emits "invalidate" at most once per refresh
 * window). Renders nothing. Mounted inside the authed layout so it only runs
 * while logged in; EventSource auto-reconnects on drops.
 */
export default function LiveSync() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return undefined;
    const token = getToken();
    if (!token) return undefined;

    let timer = null;
    let deferred = null;
    let pendingWhileHidden = false;

    // cancelRefetch: false everywhere: a request still in flight is left to
    // finish instead of being aborted and restarted. With the default (true),
    // a cold query slower than the invalidate interval (e.g. a 30 s rejection
    // deep-dive) was cancelled on every event and never loaded.
    const refetch = (queries) =>
      queries.forEach((q) =>
        queryClient.invalidateQueries({ queryKey: q.queryKey, exact: true }, { cancelRefetch: false }));

    const scheduleRefresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // Paged (infinite) tables are only marked stale: refetching them would
        // re-download every page the user scrolled through; they refresh on the
        // next page / sort / filter / focus.
        queryClient.invalidateQueries({ queryKey: ["paged"], refetchType: "none" });
        // Other queries refetch now, except ones loaded in the last few
        // seconds (no second download right after a page loads): those
        // refresh once they are FRESH_MS old. See lib/liveRefresh.js.
        // Reference data (meta.reference: lender / channel lists, filter
        // support) is not live data: it refreshes on its own 10-min clock.
        const queries = queryClient.getQueryCache().findAll({
          predicate: (q) => q.queryKey[0] !== "paged" && !q.meta?.reference,
        });
        const { refetchNow, later, waitMs } = planRefresh(queries);
        refetch(refetchNow);
        if (later.length) {
          clearTimeout(deferred);
          deferred = setTimeout(() => refetch(later), waitMs);
        }
      }, Math.random() * MAX_JITTER_MS);
    };

    const url = `${API_BASE_URL}/events?access_token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

    // Connected = the server's first "sync" event arrived. While live, queries
    // stop 30 s polling (see lib/liveStatus.js).
    es.addEventListener("sync", () => setLive(true));

    es.addEventListener("invalidate", () => {
      // A background tab doesn't need live numbers — catch up when it's shown.
      if (document.hidden) {
        pendingWhileHidden = true;
        return;
      }
      scheduleRefresh();
    });

    const onVisibilityChange = () => {
      if (!document.hidden && pendingWhileHidden) {
        pendingWhileHidden = false;
        scheduleRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // EventSource reconnects on its own after a network error. While it is
    // down, fall back to polling: refetching the on-screen queries once makes
    // each one re-evaluate its interval (now the normal cadence).
    es.onerror = () => {
      if (isLive()) {
        setLive(false);
        queryClient.refetchQueries({ type: "active", predicate: (q) => q.queryKey[0] !== "paged" }, { cancelRefetch: false });
      }
    };

    return () => {
      es.close();
      clearTimeout(timer);
      clearTimeout(deferred);
      setLive(false);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user, queryClient]);

  return null;
}
