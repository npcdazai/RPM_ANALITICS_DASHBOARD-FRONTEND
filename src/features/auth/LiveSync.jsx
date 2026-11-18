import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContext";
import { getToken } from "@/lib/apiClient";
import { API_BASE_URL } from "@/config/env";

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
    let pendingWhileHidden = false;

    const scheduleRefresh = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => queryClient.invalidateQueries(),
        Math.random() * MAX_JITTER_MS,
      );
    };

    const url = `${API_BASE_URL}/events?access_token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);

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

    // EventSource reconnects on its own after a network error; nothing to do.
    es.onerror = () => {};

    return () => {
      es.close();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user, queryClient]);

  return null;
}
