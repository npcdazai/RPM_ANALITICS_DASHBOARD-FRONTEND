import axios from "axios";
import { API_BASE_URL } from "@/config/env";
import {
  clearSession, getToken, isSessionEnded, notifySessionEnded, redirectToLogin, setSession, TOKEN_KEY,
} from "@/lib/auth";
import { installDiagnostics } from "@/lib/apiDiagnostics";

// Session helpers live in lib/auth.js; re-exported for existing imports.
export { getToken, TOKEN_KEY };
export const setToken = (t) => setSession(t);
export const clearToken = () => clearSession();

/**
 * The single HTTP client. Every request — including multipart uploads — must go
 * through it so the bearer token is attached; a bare fetch() is rejected by the
 * backend with 401.
 */
// Default timeout above the slowest cached-aggregate scans (~40-50 s) so a
// hung connection can't leave a page spinning forever. Requests known to run
// longer opt out per call (e.g. /funnel/stages passes `timeout: 0`).
export const REQUEST_TIMEOUT_MS = 120_000;
const api = axios.create({ baseURL: API_BASE_URL, timeout: REQUEST_TIMEOUT_MS });

// Attach the bearer token to every request.
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// The session is over (403 INVALID_OR_EXPIRED_TOKEN / ACCOUNT_INACTIVE, or a
// 401 from an older backend): drop it and bounce to login. A plain 403
// UNAUTHORIZED / MODULE_NOT_ALLOCATED means a page the user may not open, so
// it stays on the page as an error. Bad credentials on /auth/login are never
// redirected; they surface as a form error.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (isSessionEnded(err)) {
      clearSession();
      notifySessionEnded();
      redirectToLogin();
    }
    return Promise.reject(err);
  },
);

// Request counters + optional per-request log, development builds only.
if (import.meta.env?.DEV) installDiagnostics(api);

/**
 * Human-readable message from an API error. FastAPI puts it in `detail`, which
 * is a string for HTTPException and an array of issues for validation errors.
 */
export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  // 429 — rate limited. The backend returns the retry-after in seconds; we
  // surface that so the UI can tell the user when to try again.
  if (err?.response?.status === 429) {
    const retry = Number(err.response.headers?.["retry-after"])
      || err.response.data?.retry_after;
    if (retry && Number.isFinite(retry)) {
      return `Too many requests. Please wait ${retry} seconds and try again.`;
    }
    return "Too many requests. Please wait a moment and try again.";
  }
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((d) => d?.msg).filter(Boolean).join("; ") || fallback;
  }
  if (err?.code === "ERR_NETWORK") return "Unable to reach the server. Please try again.";
  if (err?.code === "ECONNABORTED" || err?.code === "ETIMEDOUT") {
    return "The server took too long to respond. Please try again in a moment.";
  }
  return fallback;
}

export default api;
