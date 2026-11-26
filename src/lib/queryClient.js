import { QueryCache, QueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { isSessionEnded } from "@/lib/auth";
import { STALE_TIME } from "@/config/env";
import { isLive } from "@/lib/liveStatus";

/**
 * Client errors (bad params, auth) won't succeed on retry; 5xx and network blips might.
 * A timed-out or cancelled request is not retried: the server is already slow
 * (retrying a 120 s timeout twice would hold the page for 6 minutes), and a
 * cancelled one was superseded on purpose.
 */
export function shouldRetry(failureCount, error) {
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT" || error?.code === "ERR_CANCELED") return false;
  const status = error?.response?.status;
  if (status && status < 500) return false;
  return failureCount < 2;
}

/** Refetch on window focus only while server push is down (LiveSync covers it otherwise). */
export const refetchOnFocus = () => !isLive();

/**
 * A BACKGROUND refresh failed while data is already on screen (the page only
 * renders its error state when there is no data at all). Without this the
 * user would keep reading old numbers with no hint. One shared toast id, so
 * five failing widgets show one message, not five. First loads, cancelled
 * requests and ended sessions (redirected to login) stay silent here.
 */
export function onQueryError(error, query) {
  if (query?.state?.data === undefined) return;
  if (error?.code === "ERR_CANCELED" || isSessionEnded(error)) return;
  toast.error("Couldn't refresh some figures. Showing the last loaded data; it will retry automatically.", {
    id: "background-refresh-failed",
  });
}

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: onQueryError }),
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME,
        gcTime: 10 * 60_000,
        retry: shouldRetry,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
        refetchOnWindowFocus: refetchOnFocus,
        // Hidden tabs stop polling; they catch up on focus.
        refetchIntervalInBackground: false,
      },
      mutations: { retry: false },
    },
  });
}
