import { QueryClient } from "@tanstack/react-query";
import { STALE_TIME } from "@/config/env";

/** Client errors (bad params, auth) won't succeed on retry; 5xx and network blips might. */
export function shouldRetry(failureCount, error) {
  const status = error?.response?.status;
  if (status && status < 500) return false;
  return failureCount < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME,
        gcTime: 10 * 60_000,
        retry: shouldRetry,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
        refetchOnWindowFocus: true,
        // Hidden tabs stop polling; they catch up on focus.
        refetchIntervalInBackground: false,
      },
      mutations: { retry: false },
    },
  });
}
