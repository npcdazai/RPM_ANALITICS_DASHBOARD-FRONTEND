import { createAsyncThunk } from "@reduxjs/toolkit";
import api from "@/lib/apiClient";
import { clearSession, getStoredUser, getToken, isSessionEnded, setSession } from "@/lib/auth";
import { toApiError } from "@/lib/apiError";

/*
 * Auth workflows: createAsyncThunk because they are multi-step (API call +
 * token storage + fallbacks), not cacheable server data. Server DATA lives in
 * TanStack Query (features/<x>/api.js); only the session lives in Redux.
 *
 * The JWT itself stays in localStorage (lib/auth.js), never in the Redux
 * store, so it cannot leak through DevTools or a state dump.
 */

/** /auth/login or /auth/me body -> the serialisable user kept in Redux. */
export function normalizeUser(data = {}) {
  const profile = data.user || {};
  return {
    id: profile.id ?? null,
    username: data.username ?? profile.username ?? null,
    email: profile.email ?? null,
    name: profile.name ?? null,
    status: profile.status ?? "Active",
    role: data.role ?? null,
    roles: Array.isArray(data.roles) ? data.roles : [],
    group: data.group ?? null,
    permissions: Array.isArray(data.permissions) ? data.permissions : [],
    // null = modules not enforced (env admin / pre-migration backend)
    modules: Array.isArray(data.modules) ? data.modules : null,
  };
}

function readClaims(token) {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

/**
 * Validate the stored token once at app start. Never rejects:
 *  - no / expired token          -> anonymous
 *  - 403 session ended / 401      -> storage cleared, anonymous
 *  - 5xx / network / timeout      -> keep the last known user (a blip must not
 *                                    log anyone out); the server still checks
 *                                    every request.
 * `condition` makes concurrent dispatches (React StrictMode mounts effects
 * twice) share ONE /auth/me request.
 */
export const restoreSession = createAsyncThunk(
  "auth/restoreSession",
  async (_, { signal }) => {
    const token = getToken();
    if (!token) return { user: null };
    const claims = readClaims(token);
    if (claims?.exp && claims.exp * 1000 <= Date.now()) {
      clearSession();
      return { user: null };
    }
    try {
      const res = await api.get("/auth/me", { signal });
      const user = normalizeUser(res.data);
      setSession(undefined, user);
      return { user };
    } catch (err) {
      if (isSessionEnded(err)) {
        clearSession();
        return { user: null };
      }
      const last = getStoredUser();
      return {
        user: last ? normalizeUser({ ...last, user: last }) : normalizeUser({ username: claims?.sub, role: claims?.role }),
        stale: true,
      };
    }
  },
  { condition: (_, { getState }) => !getState().auth.restoring && getState().auth.status === "checking" },
);

/** Messages the login form shows, keyed off the standard error payload. */
export function loginErrorMessage(error) {
  if (error?.code === "ACCOUNT_INACTIVE") return "This account is inactive. Ask an administrator to reactivate it.";
  if (error?.status === 401) return "Invalid email/username or password";
  if (error?.status === 429) return "Too many attempts. Please wait a minute and try again.";
  return "Unable to reach the server. Please try again.";
}

export const login = createAsyncThunk(
  "auth/login",
  async ({ identifier, password }, { rejectWithValue }) => {
    try {
      const res = await api.post("/auth/login", { username: identifier, password });
      const user = normalizeUser(res.data);
      setSession(res.data.access_token, user);
      return user;
    } catch (err) {
      const e = toApiError(err);
      return rejectWithValue({ ...e, message: loginErrorMessage(e) });
    }
  },
  // One sign-in at a time (double-click / Enter + click).
  { condition: (_, { getState }) => getState().auth.loginStatus !== "loading" },
);

/** Ends the server session; local sign-out happens even if that call fails. */
export const logout = createAsyncThunk("auth/logout", async () => {
  try {
    await api.post("/auth/logout");
  } catch {
    // session already gone / offline: nothing to do server-side
  } finally {
    clearSession();
  }
  return true;
});

/** Re-read /auth/me (after an admin changes this user's roles or modules). */
export const refreshMe = createAsyncThunk("auth/refreshMe", async (_, { rejectWithValue, signal }) => {
  try {
    const res = await api.get("/auth/me", { signal });
    const user = normalizeUser(res.data);
    setSession(undefined, user);
    return user;
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});
