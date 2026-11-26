/**
 * Session storage. The JWT lives in localStorage under `rpm.token`, plus the
 * last known user (`rpm.user`) for a flicker-free first paint. The server
 * re-validates the token on every request; nothing here is trusted for access.
 */
export const TOKEN_KEY = "rpm.token";
export const USER_KEY = "rpm.user";
const LEGACY_TOKEN_KEY = "rpm_token"; // pre-RBAC builds

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function getToken() {
  const s = storage();
  if (!s) return null;
  const token = s.getItem(TOKEN_KEY);
  if (token) return token;
  // One-time move from the old key, so an upgrade does not sign everyone out twice.
  const legacy = s.getItem(LEGACY_TOKEN_KEY);
  if (legacy) {
    s.setItem(TOKEN_KEY, legacy);
    s.removeItem(LEGACY_TOKEN_KEY);
  }
  return legacy;
}

export function getStoredUser() {
  try {
    return JSON.parse(storage()?.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
}

export function setSession(token, user) {
  const s = storage();
  if (!s) return;
  if (token) s.setItem(TOKEN_KEY, token);
  if (user !== undefined) s.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  const s = storage();
  if (!s) return;
  s.removeItem(TOKEN_KEY);
  s.removeItem(USER_KEY);
  s.removeItem(LEGACY_TOKEN_KEY);
}

const PUBLIC_PATHS = ["/login", "/auth/create-password", "/auth/reset-password"];

export function redirectToLogin() {
  if (!PUBLIC_PATHS.includes(window.location.pathname)) {
    window.location.replace("/login");
  }
}

/** Error codes that mean "this session is over" (see backend app/auth/errors.py). */
export const SESSION_ENDED_CODES = new Set(["INVALID_OR_EXPIRED_TOKEN", "ACCOUNT_INACTIVE"]);

export function isSessionEnded(err) {
  const status = err?.response?.status;
  const code = err?.response?.data?.code;
  if (status === 401 && !err?.config?.url?.includes("/auth/login")) return true;
  return status === 403 && SESSION_ENDED_CODES.has(code);
}
