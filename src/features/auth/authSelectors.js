import { createSelector } from "@reduxjs/toolkit";

/*
 * Memoised selectors. `selectUser` returns the SAME object until the stored
 * user changes, so components using it re-render only on a real change
 * (login, logout, /auth/me refresh), not on every unrelated dispatch.
 */
export const selectAuth = (state) => state.auth;
export const selectSessionUser = (state) => state.auth.user;
export const selectAuthChecking = (state) => state.auth.status === "checking";
export const selectIsAuthenticated = (state) => state.auth.status === "authenticated";
export const selectLoginPending = (state) => state.auth.loginStatus === "loading";
export const selectLoginError = (state) => state.auth.error;

const ROLES = ["viewer", "admin", "superadmin"];

/** Component-facing user: permissions / modules as Sets for O(1) checks. */
export const selectUser = createSelector([selectSessionUser], (u) => {
  if (!u) return null;
  return {
    ...u,
    role: ROLES.includes(u.role) ? u.role : "viewer",
    permissions: new Set(u.permissions || []),
    modules: u.modules === null || u.modules === undefined ? null : new Set(u.modules),
  };
});

/** Factory: `useAppSelector(makeSelectHasPermission("users.view"))`. */
export const makeSelectHasPermission = (key) =>
  createSelector([selectUser], (user) => Boolean(user && user.permissions.has(key)));
