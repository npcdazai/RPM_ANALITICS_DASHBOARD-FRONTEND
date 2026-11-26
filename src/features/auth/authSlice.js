import { createSlice } from "@reduxjs/toolkit";
import { login, logout, refreshMe, restoreSession } from "./authThunks";

/*
 * Session state. Server data (dashboards, tables) is NOT here; it lives in
 * TanStack Query. Only who is signed in and what they may see.
 *
 *   status       "checking" (validating the stored token at boot)
 *                | "authenticated" | "anonymous"
 *   user         serialisable user (arrays, not Sets; see authSelectors)
 *   stale        true when /auth/me failed transiently and `user` is the last
 *                known copy
 *   loginStatus  "idle" | "loading" | "failed": the login button's own state
 *   error        standard error payload of the last failed login
 */
export const initialState = {
  status: "checking",
  restoring: false,
  user: null,
  stale: false,
  loginStatus: "idle",
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /** The API interceptor saw the session end (403 / 401). */
    sessionEnded: () => ({ ...initialState, status: "anonymous" }),
    clearLoginError: (state) => {
      state.error = null;
      if (state.loginStatus === "failed") state.loginStatus = "idle";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.restoring = true;
      })
      .addCase(restoreSession.fulfilled, (state, { payload }) => {
        state.restoring = false;
        state.user = payload.user;
        state.stale = Boolean(payload.stale);
        state.status = payload.user ? "authenticated" : "anonymous";
      })
      .addCase(login.pending, (state) => {
        state.loginStatus = "loading";
        state.error = null;
      })
      .addCase(login.fulfilled, (state, { payload }) => {
        state.loginStatus = "idle";
        state.user = payload;
        state.stale = false;
        state.status = "authenticated";
      })
      .addCase(login.rejected, (state, { payload, error }) => {
        state.loginStatus = "failed";
        state.error = payload ?? { message: error.message, kind: "client" };
      })
      .addCase(refreshMe.fulfilled, (state, { payload }) => {
        state.user = payload;
        state.stale = false;
      })
      .addCase(logout.fulfilled, () => ({ ...initialState, status: "anonymous" }));
  },
});

export const { sessionEnded, clearLoginError } = authSlice.actions;
export default authSlice.reducer;
