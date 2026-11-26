# Redux Toolkit and API management: architecture report

Approach chosen with the project owner: **hybrid**. Redux Toolkit holds global
*client* state (the auth session). TanStack Query stays the **single**
server-state system. No API resource is managed by two systems.

## A. Initial architecture audit

| Area | Found |
|---|---|
| Server state | TanStack Query v5: ~55 hooks over 38 distinct endpoints (`features/*/api.js`, `hooks/useApiQuery.js`, `hooks/usePagedInfinite.js`). |
| Client state | One React context (`AuthContext`). Page filters already live in the URL (`useGlobalFilters`, `useIntelFilters`). Everything else is local component state. |
| HTTP | One axios instance (`lib/apiClient.js`): base URL, 120 s timeout, bearer token, session-end redirect. No direct `axios`/`fetch` in components. |
| Caching / dedupe | TanStack Query keys: concurrent identical queries share one request; `staleTime` / `gcTime` set centrally. |
| Retry | `shouldRetry`: never on 4xx, timeout or cancel; at most 2 retries with exponential backoff (1 s, 2 s, capped at 8 s). |
| Live updates | SSE (`LiveSync`) invalidates on-screen queries when the DB changes; polling is only a fallback. |
| Pagination | Shared server-side contract (page, page size, sort, direction, debounced search) in `usePagedInfinite`. |
| Auth tokens | JWT in localStorage; the backend has **no refresh token** (single session per user, server-revocable). |

Issues found:

1. `/auth/me` was requested **twice** on every page load in development: the old `AuthContext` effect ran twice under React StrictMode (seen in a browser network capture earlier in this session).
2. Login had no guard against a double submit (Enter + click → two `/auth/login` calls).
3. 9 admin queries did not pass the abort signal, so leaving the page did not cancel them.
4. A failed **background** refresh was silent: pages show their error state only when they have no data at all, so users could keep reading old numbers with no hint.
5. Error toasts were built by hand in 7 files in three different ways, and the same error could stack as duplicates.
6. A failed sign-in with `403 ACCOUNT_INACTIVE` was treated by the API interceptor as "session ended" (it cleared storage and fired the logout signal although no session existed).
7. No request diagnostics; no visible indication that background requests were still running.
8. Debounce was implemented three times by hand (all at 300 ms, all correct).

## B. Implemented architecture

```
src/app/store.js            configureStore, DevTools (dev only, sanitised)
src/app/rootReducer.js      combineReducers({ auth })
src/app/hooks.js            useAppDispatch / useAppSelector
src/features/auth/
  authSlice.js              session state + reducers
  authThunks.js             restoreSession, login, logout, refreshMe (createAsyncThunk)
  authSelectors.js          memoised selectors (createSelector)
  AuthContext.jsx           now a thin adapter: useAuth() reads Redux, same API as before
src/lib/apiError.js         toApiError(): { status, code, kind, message, retryable }
src/lib/apiDiagnostics.js   dev-only request counters + optional log
src/lib/notify.js           notifyError / notifySuccess (deduplicated toasts)
src/hooks/useDebouncedValue.js
src/components/GlobalFetchIndicator.jsx
```

* **Store**: one slice (`auth`). `serializableCheck` and `immutableCheck`
  stay on (RTK defaults). DevTools are disabled in production builds. In
  development, `actionSanitizer` redacts the login form's identifier and
  password, and `stateSanitizer` redacts the user's email and name.
* **Token**: stays in localStorage (`lib/auth.js`), **never** in Redux, so it
  cannot leak through DevTools or a state dump.
* **Session end**: the API client calls `notifySessionEnded()` (no store
  import, so no circular dependency); the store reacts with `sessionEnded`.
* **RTK Query**: not used, by decision. Server data stays on TanStack Query,
  which already provides caching, deduplication, cancellation, tag-like
  invalidation by query key, polling and SSE-driven refetch.

## C. API migration report

| | Count | Notes |
|---|---|---|
| Distinct endpoints | 38 | across about 55 hooks |
| Moved to createAsyncThunk | 3 endpoints, 4 thunks | `POST /auth/login`, `GET /auth/me` (restoreSession, refreshMe), `POST /auth/logout` |
| Moved to RTK Query | 0 | TanStack Query already owns server data |
| Left on TanStack Query | 35 | changed only where needed: abort signals added to 9 admin queries |
| Direct axios/fetch in components | 0 before, 0 after | |

Why auth moved: it is a multi-step workflow (call, then store the token,
then fall back on failure) and global client state, which suits a thunk.
Why the rest stayed: it is cacheable server data. Moving it to RTK Query
would create a second competing cache, or mean rewriting every page's data
layer, including the SSE live sync and infinite tables.

## D. Performance and behaviour changes (measured, not estimated)

| Check | Before | After | How it was measured |
|---|---|---|---|
| `/auth/me` per page load (dev, StrictMode) | 2 | 1 | Before: browser network capture. After: unit test `validates once even when dispatched twice`, which dispatches twice and records 1 request. |
| `/auth/login` on double submit | 2 | 1 | unit test `ignores a second submit while the first is running` |
| Admin queries cancelled on unmount | 0 / 9 | 9 / 9 | code audit: every `queryFn` now forwards `signal` |
| Background refresh failure | silent | one deduplicated toast | `onQueryError` in `lib/queryClient.js` |
| Duplicate identical toasts | possible | one per message | toast id = message |

**Not measured:** page-level request counts and render counts before and
after in a live browser. The browser automation tool hung during this
session (twice, 30 minutes each), so no real-browser numbers are claimed
here. For server data, request behaviour is unchanged, because TanStack
Query still runs it. To measure in development, open the console and read
`window.__qmApi` (`total`, `duplicates`, `failed`, `cancelled`,
`byEndpoint`), or run `localStorage.setItem("qm.debugApi","1")` and reload
for a per-request log.

## E. Testing report

* Frontend unit tests: **97 / 97 pass** (ESLint: 0 errors; the 7 warnings
  were already there before this work; `vite build` succeeds). New tests:
  * `features/auth/auth.test.js` (11 tests) runs the real thunks, reducers and selectors over a fake axios transport: login success (the token is never in Redux); 401, inactive and network errors mapped to form messages; double-submit guard; restore with no token, once under double dispatch, ended session, server blip that keeps the last user; logout clears everything even if the server call fails; session-end signal; selector identity; DevTools redaction.
  * `lib/apiDiagnostics.test.js` (4 tests): request and duplicate counting, failures vs cancellations, query values never recorded, error classification (only network and 5xx are retryable).
* Bug found by the tests and fixed: a failed login returning `ACCOUNT_INACTIVE` was handled as "session ended" (issue 6).
* **Not done:** the end-to-end browser pass (sign in, reload, sign out)
  could not run because the browser tool hung. Please click through: sign
  in, reload a page, sign out, and sign in again with a wrong password.
* vitest itself does not start on this machine (Node 26 vs vitest 5.0.5).
  Tests were run with a Vite SSR stand-in runner. All new tests use only the
  standard vitest API and a memory `localStorage` (`src/test/memoryStorage.js`),
  so they also run under real vitest.

Scenarios from the brief, and what covers them:

| Scenario | Coverage |
|---|---|
| Success / failure / network / timeout | `toApiError` tests, login tests |
| Unauthorized / expired token | restoreSession "ended session"; interceptor (unchanged behaviour) |
| Token refresh | **N/A**: the backend issues no refresh token. A dead session redirects to login. |
| Simultaneous / duplicate requests | restore and login dedupe tests; TanStack key dedupe (existing) |
| Search debounce, rapid filters, pagination, cancellation | existing `pagedModel` tests (11) + `useDebouncedValue` |
| Logout cleanup | logout test; `queryClient.clear()` in `useAuth().logout` |

## F. Developer guide

**Read session state**

```js
import { useAuth, hasPermission } from "@/features/auth/AuthContext";
const { user, checking, login, logout, refresh } = useAuth();
if (hasPermission(user, "users.view")) { /* … */ }
// or, narrowly:
import { useAppSelector } from "@/app/hooks";
import { makeSelectHasPermission } from "@/features/auth/authSelectors";
const canView = useAppSelector(useMemo(() => makeSelectHasPermission("users.view"), []));
```

**Add server data (the normal case): a TanStack Query hook, not Redux**

```js
// features/<area>/api.js
export function useThing(params) {
  return useApiQuery("/thing", { params });   // cached, deduplicated, cancellable, polled, live-synced
}
```

**Mutation that refreshes affected data**

```js
const qc = useQueryClient();
const save = useMutation({
  mutationFn: (body) => api.post("/thing", body).then((r) => r.data),
  onSuccess: () => qc.invalidateQueries({ queryKey: ["/thing"] }),
  onError: (e) => notifyError(e),
});
<button disabled={save.isPending} onClick={() => save.mutate(form)}>Save</button>  // no double submit
```

**Paged table with search, sort and filters**

```jsx
<PagedDataTable url="/thing/page" params={filters} columns={cols} defaultSort="date" searchable />
// filters change → page 1; search is debounced; superseded requests are cancelled
```

**Debounced search outside a table**

```js
const q = useDebouncedValue(text.trim());   // 300 ms
useApiQuery("/search", { params: { q }, enabled: q.length > 1 });
```

**New global client state (only if several unrelated screens share it)**

```js
// features/x/xSlice.js
const xSlice = createSlice({ name: "x", initialState, reducers: { set: (s, a) => { s.v = a.payload; } } });
// app/rootReducer.js
combineReducers({ auth, x });
```

**A multi-step async workflow → createAsyncThunk**

```js
export const doFlow = createAsyncThunk("x/doFlow", async (arg, { rejectWithValue, signal }) => {
  try { return (await api.post("/x", arg, { signal })).data; }
  catch (e) { return rejectWithValue(toApiError(e)); }
});
```

**Handle errors**: `toApiError(err)` returns `{ kind, status, code, message, retryable }`.
Show one with `notifyError(err)`; cancelled requests are ignored automatically.
