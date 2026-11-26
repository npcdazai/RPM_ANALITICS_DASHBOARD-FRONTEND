import { useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { selectAuthChecking, selectUser } from "./authSelectors";
import { login as loginThunk, logout as logoutThunk, refreshMe, restoreSession } from "./authThunks";

/*
 * Auth lives in Redux (features/auth/authSlice.js). This module keeps the
 * public API every component already uses: `useAuth()`, `<AuthProvider>`,
 * and the pure helpers below. Nothing here holds state of its own.
 */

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
  return user.modules instanceof Set ? user.modules.has(key) : user.modules.includes(key);
}

/** Validates the stored session once at startup (one /auth/me, even under StrictMode). */
export function AuthProvider({ children }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);
  return children;
}

/**
 * `{ user, checking, login, logout, refresh }`, the same shape as before.
 * `user` is memoised (authSelectors.selectUser): it keeps its identity until
 * the session actually changes.
 */
export function useAuth() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const user = useAppSelector(selectUser);
  const checking = useAppSelector(selectAuthChecking);

  /** Returns { ok: true } or { ok: false, error } (error is the form message). */
  const login = useCallback(
    async (identifier, password) => {
      const result = await dispatch(loginThunk({ identifier, password }));
      if (loginThunk.fulfilled.match(result)) return { ok: true };
      if (result.meta?.condition) return { ok: false, error: "" }; // a sign-in is already running
      return { ok: false, error: result.payload?.message || "Unable to reach the server. Please try again." };
    },
    [dispatch],
  );

  const logout = useCallback(async () => {
    await dispatch(logoutThunk());
    // Cached business data must not survive into the next person's session.
    queryClient.clear();
  }, [dispatch, queryClient]);

  const refresh = useCallback(() => dispatch(refreshMe()).unwrap(), [dispatch]);

  return { user, checking, login, logout, refresh };
}
