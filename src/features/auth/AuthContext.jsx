import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/lib/apiClient";
import { clearSession, getStoredUser, getToken, isSessionEnded, setSession } from "@/lib/auth";

const AuthContext = createContext(null);

/** Role tiers in ascending power, mirroring backend `app/core/roles.py`. */
export const ROLES = ["viewer", "admin", "superadmin"];
const ROLE_RANK = Object.fromEntries(ROLES.map((r, i) => [r, i + 1]));

/** True iff tier `actual` is at least `min`. Unknown tiers rank as viewer. */
export function hasRole(actual, min) {
  const a = ROLE_RANK[actual] ?? ROLE_RANK.viewer;
  const m = ROLE_RANK[min] ?? ROLE_RANK.viewer;
  return a >= m;
}

/**
 * True iff the user holds permission `key`. The server sends EFFECTIVE
 * permissions (role grants minus pages whose module is not allocated), so
 * this already respects modules. Missing user/permissions: false.
 */
export function hasPermission(user, key) {
  if (!user || !key) return false;
  const perms = user.permissions;
  if (perms instanceof Set) return perms.has(key);
  if (Array.isArray(perms)) return perms.includes(key);
  return false;
}

export function hasAnyPermission(user, keys) {
  return (keys || []).some((k) => hasPermission(user, k));
}

/** True iff module `key` is allocated. `modules === null` means not enforced. */
export function hasModule(user, key) {
  if (!user || !key) return false;
  if (user.modules === null || user.modules === undefined) return true;
  return user.modules.has(key);
}

// Reads a JWT payload without verifying it (expiry only; the server decides).
function readClaims(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

/** Normalise a /auth/login or /auth/me body into the context's user object. */
export function buildUser(data = {}) {
  const profile = data.user || {};
  const toSet = (v) => (v instanceof Set ? v : new Set(Array.isArray(v) ? v : []));
  return {
    id: profile.id ?? null,
    username: data.username ?? profile.username ?? null,
    email: profile.email ?? null,
    name: profile.name ?? null,
    status: profile.status ?? "Active",
    // Tier (viewer/admin/superadmin), kept for the few tier-gated controls.
    role: ROLES.includes(data.role) ? data.role : "viewer",
    roles: Array.isArray(data.roles) ? data.roles : [],
    group: data.group ?? null,
    permissions: toSet(data.permissions),
    modules: data.modules === null || data.modules === undefined ? null : toSet(data.modules),
  };
}

function serialisable(user) {
  return user && { ...user, permissions: [...user.permissions], modules: user.modules ? [...user.modules] : null };
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  // Blocks routing until the stored token is validated, so a stale token
  // can't flash the dashboard before being rejected.
  const [checking, setChecking] = useState(true);

  const applySession = useCallback((data, token) => {
    const u = buildUser(data);
    setSession(token, serialisable(u));
    setUser(u);
    return u;
  }, []);

  const refresh = useCallback(async () => {
    const res = await api.get("/auth/me");
    return applySession(res.data);
  }, [applySession]);

  useEffect(() => {
    const stored = getToken();
    if (!stored) {
      setChecking(false);
      return;
    }
    const claims = readClaims(stored);
    if (claims?.exp && claims.exp * 1000 <= Date.now()) {
      clearSession();
      setChecking(false);
      return;
    }
    refresh()
      .catch((err) => {
        if (isSessionEnded(err)) {
          clearSession();
          setUser(null);
          return;
        }
        // Transient failure (5xx, gateway, restart): keep the session on the
        // last known user so a blip does not log anyone out. /me retries on
        // the next load; the server still checks every request.
        const last = getStoredUser();
        setUser(last ? buildUser({ ...last, user: last }) : buildUser({ username: claims?.sub, role: claims?.role }));
      })
      .finally(() => setChecking(false));
  }, [refresh]);

  /** Returns { ok: true } or { ok: false, error }. `identifier` = email or username. */
  const login = async (identifier, password) => {
    try {
      const res = await api.post("/auth/login", { username: identifier, password });
      applySession(res.data, res.data.access_token);
      return { ok: true };
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code;
      const error =
        code === "ACCOUNT_INACTIVE"
          ? "This account is inactive. Ask an administrator to reactivate it."
          : status === 401
            ? "Invalid email/username or password"
            : status === 429
              ? "Too many attempts. Please wait a minute and try again."
              : "Unable to reach the server. Please try again.";
      return { ok: false, error };
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // The session may already be gone; local sign-out happens regardless.
    }
    clearSession();
    setUser(null);
    // Cached business data must not survive into the next person's session.
    queryClient.clear();
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, refresh, checking }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
