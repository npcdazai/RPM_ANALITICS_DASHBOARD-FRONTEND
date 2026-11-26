import { configureStore } from "@reduxjs/toolkit";
import rootReducer from "./rootReducer";
import { sessionEnded } from "@/features/auth/authSlice";
import { onSessionEnd } from "@/lib/auth";

const REDACTED = "[redacted]";

/** DevTools must never show the password typed into the login form. */
export function actionSanitizer(action) {
  if (action.type?.startsWith("auth/login") && action.meta?.arg) {
    return { ...action, meta: { ...action.meta, arg: { identifier: REDACTED, password: REDACTED } } };
  }
  if (action.type?.startsWith("auth/") && action.payload?.email !== undefined) {
    return { ...action, payload: { ...action.payload, email: REDACTED, name: REDACTED } };
  }
  return action;
}

/** …nor the signed-in user's personal details. */
export function stateSanitizer(state) {
  if (!state?.auth?.user) return state;
  return { ...state, auth: { ...state.auth, user: { ...state.auth.user, email: REDACTED, name: REDACTED } } };
}

export function makeStore(preloadedState) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    // Redux DevTools in development only, with personal data redacted.
    devTools: import.meta.env?.DEV ? { name: "QuickMoney Analytics", actionSanitizer, stateSanitizer } : false,
  });
}

export const store = makeStore();

// The API client cannot import the store (circular); it announces a dead
// session through lib/auth and the store reacts here.
onSessionEnd(() => store.dispatch(sessionEnded()));
