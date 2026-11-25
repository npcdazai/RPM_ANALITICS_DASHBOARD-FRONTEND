import axios from "axios";
import { API_BASE_URL } from "@/config/env";

export const TOKEN_KEY = "rpm_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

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

// On 401 the token is missing/expired/invalid — drop it and bounce to login.
// Skipped for the login call itself so bad credentials surface as a form error.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes("/auth/login");
    if (err.response?.status === 401 && !isLogin) {
      clearToken();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
    return Promise.reject(err);
  },
);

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
