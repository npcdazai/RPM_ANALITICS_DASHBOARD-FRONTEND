import { getErrorMessage } from "@/lib/apiClient";

/**
 * One error shape for everything that talks to the API (thunks, mutations,
 * toasts): `{ status, code, message, kind, retryable }`.
 *
 *   kind: "network" | "timeout" | "cancelled" | "unauthorized" | "forbidden"
 *         | "validation" | "conflict" | "rate_limited" | "server" | "client"
 *
 * `code` is the backend's machine code when it sends one (app/auth/errors.py:
 * INVALID_OR_EXPIRED_TOKEN, UNAUTHORIZED, ROLE_IN_USE, …). Never carries the
 * request or response body, so it is safe to log or keep in state.
 */
export function toApiError(err, fallback) {
  const status = err?.response?.status ?? null;
  const code = err?.response?.data?.code ?? null;
  let kind;
  if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") kind = "cancelled";
  else if (err?.code === "ECONNABORTED" || err?.code === "ETIMEDOUT") kind = "timeout";
  else if (!err?.response) kind = "network";
  else if (status === 401) kind = "unauthorized";
  else if (status === 403) kind = "forbidden";
  else if (status === 409) kind = "conflict";
  else if (status === 422 || status === 400) kind = "validation";
  else if (status === 429) kind = "rate_limited";
  else if (status >= 500) kind = "server";
  else kind = "client";
  return {
    status,
    code,
    kind,
    message: getErrorMessage(err, fallback),
    // Worth retrying automatically: transient only (never auth / validation).
    retryable: kind === "network" || kind === "server",
  };
}
11