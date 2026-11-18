import { createContext, useContext, useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import api, { getToken, setToken, clearToken } from "@/lib/apiClient";

const AuthContext = createContext(null);

/** Known roles in ascending power — mirrors backend `app/core/roles.py`. */
export const ROLES = ["viewer", "admin", "superadmin"];
const ROLE_RANK = Object.fromEntries(ROLES.map((r, i) => [r, i + 1]));

/**
 * True iff `actual` has at least `min`'s privilege.
 * Unknown roles compare as "viewer" (least privilege) — the safe default.
 */
export function hasRole(actual, min) {
  const a = ROLE_RANK[actual] ?? ROLE_RANK.viewer;
  const m = ROLE_RANK[min] ?? ROLE_RANK.viewer;
  return a >= m;
}

/**
 * True iff the user's group grants `key`. See Track 3 BRD §15 — the role
 * tier and the permission set are orthogonal: role = administrative
 * privilege, permission = which dashboard page you can open.
 *
 * Missing user / missing permissions set → false. Safe default is deny.
 */
export function hasPermission(user, key) {
  if (!user || !key) return false;
  const perms = user.permissions;
  if (perms instanceof Set) return perms.has(key);
  if (Array.isArray(perms)) return perms.includes(key);
  return false;
}

// Reads a JWT payload without verifying it — enough to recover the username,
// role and expiry for UI decisions. The server still validates every request.
function readClaims(token) {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

/** Build the user object from either the API response or the decoded claims.
 *
 * `permissions` becomes a Set for O(1) membership checks. Accepts either an
 * array (fresh from JSON) or an existing Set. Missing → empty set.
 * `group` is the display name; null if unassigned or pre-migration-003.
 */
function buildUser({ username, role, group, permissions }) {
  const permSet =
    permissions instanceof Set
      ? permissions
      : Array.isArray(permissions)
        ? new Set(permissions)
        : new Set();
  return {
    username: username ?? null,
    // Fall back to "viewer" — never leave role null; downstream `hasRole`
    // then treats it as least-privilege.
    role: ROLES.includes(role) ? role : "viewer",
    group: group ?? null,
    permissions: permSet,
  };
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  // Blocks routing until the stored token has been validated against the API,
  // so a stale token can't flash the dashboard before being rejected.
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const stored = getToken();
    if (!stored) {
      setChecking(false);
      return;
    }

    // If the token has genuinely expired there is no point asking the server.
    const claims = readClaims(stored);
    if (claims?.exp && claims.exp * 1000 <= Date.now()) {
      clearToken();
      setChecking(false);
      return;
    }

    api
      .get("/auth/me")
      .then((res) =>
        setUser(
          buildUser({
            username: res.data.username,
            role: res.data.role,
            group: res.data.group,
            permissions: res.data.permissions,
          }),
        ),
      )
      .catch((err) => {
        // Only a 401 means the token is actually bad. A 5xx, a gateway
        // timeout, or the API being mid-restart says nothing about the
        // session — dropping the token there logged people out over a blip.
        if (err.response?.status === 401) {
          clearToken();
          setUser(null);
          return;
        }
        // Transient failure: keep the session on what the JWT itself says
        // for role/username. Permissions are NOT in the JWT (they come
        // from the DB per request) — so they're empty here, which means
        // the sidebar is empty too. That's the right failure mode: the
        // user can still browse to URLs they know, and `/me` will be
        // retried on the next page load.
        setUser(buildUser({ username: claims?.sub, role: claims?.role }));
      })
      .finally(() => setChecking(false));
  }, []);

  /** Returns { ok: true } or { ok: false, error: string }. */
  const login = async (username, password) => {
    try {
      const res = await api.post("/auth/login", { username, password });
      setToken(res.data.access_token);
      setUser(
        buildUser({
          username: res.data.username,
          role: res.data.role,
          group: res.data.group,
          permissions: res.data.permissions,
        }),
      );
      return { ok: true };
    } catch (err) {
      const status = err.response?.status;
      const error =
        status === 401
          ? "Invalid username or password"
          : status === 503
            ? "Authentication is not configured on the server"
            : "Unable to reach the server. Please try again.";
      return { ok: false, error };
    }
  };

  const logout = () => {
    clearToken();
    setUser(null);
    // Cached business data must not survive into the next person's session.
    queryClient.clear();
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, checking }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
