# Frontend performance audit & optimization — report

Date: 25-Nov-2026 · App: `QuickMoney_Frontend_CMS_Revamp` (React 19, Vite 7, TanStack Query 5, axios, react-router 7, recharts 3)

## 1. Architecture as found

| Concern | Implementation |
|---|---|
| Server state / caching | **TanStack Query v5** everywhere (`hooks/useApiQuery.js`, feature `api.js` files). Request dedupe per key, AbortSignal cancellation, `keepPreviousData` placeholders, retry with backoff (`lib/queryClient.js`) |
| Client state | Component `useState`; filters in the URL (`useSearchParams`); one Context (`AuthContext`). **No Redux**, so the Redux items of the brief don't apply. Nothing was added: a second state or caching library would compete with TanStack Query |
| HTTP | One axios client (`lib/apiClient.js`): bearer token, 401 → login, `getErrorMessage` |
| Live data | `LiveSync`: SSE `/api/events`; the server emits `invalidate` when its cached data generation changes (at most every 30 s, `CACHE_MIN_REFRESH_SECONDS`) |
| Routing / code splitting | `React.lazy` per page with hover preload; vendor chunks `react`, `query`, `charts` |
| Tables | Paged record lists use `usePagedInfinite` (server pagination + infinite scroll). Aggregate tables are small by design |

## 2. Bottlenecks found (by impact)

1. **The chart library (406 kB) loaded on every first page load.** `OverviewPage` was the only eagerly imported page, and it uses recharts. So `index.html` modulepreloaded `charts.js` for the login page and all 25 intel pages too, which load charts lazily anyway.
2. **Two refresh mechanisms running at once.**
   - Every `useApiQuery` polled every **30 s** by default (24 call sites).
   - `LiveSync` *also* invalidated every query whenever server data changed.
   - `refetchOnWindowFocus` refetched everything again on each tab focus.

   The backend serves one cached response per data generation, so the polls between generations re-downloaded identical data.
3. **Live-sync invalidation re-downloaded every loaded page of infinite tables.** An unfiltered `invalidateQueries()` refetches all pages of an infinite query in sequence: 40 requests for a user who scrolled 40 pages.
4. **Infinite scroll re-rendered every loaded row on each append.** Cost per append was O(all rows) instead of O(new rows).
5. **No request timeout.** A hung connection left a page spinning indefinitely. Timeouts and cancellations would also have been retried.
6. **Two unused font weights** (300 and 900) were in the render-blocking Google Fonts request.
7. **Dead code:** 20 unused imports, variables and memos across 10 files (lint warnings).

Checked and found fine:
- Effect cleanups: `Modal` and `FunnelPage` key listeners, both IntersectionObservers, the debounce timers, `LiveSync`'s EventSource, timer and listener.
- Request dedupe and cancellation (React Query).
- Retry policy for 4xx.
- Lazy pages with preload.
- Debounced searches: paged tables 300 ms, Lead explorer 400 ms, audit actor 300 ms.

## 3. Changes

| # | Change | Files |
|---|---|---|
| 1 | `OverviewPage` lazy-loaded like every other page | `src/app/routes.jsx` (+ `routes.test.js`) |
| 2 | **Push-aware polling.** While the SSE stream is connected (first `sync` event), queries poll at most every **5 min** as a safety net, and only at their normal cadence while push is down. Refetch-on-focus is likewise off while push is up. On SSE error the active queries refetch once, which resumes normal polling | new `src/lib/liveStatus.js`; `src/hooks/useApiQuery.js`; `src/lib/queryClient.js`; `src/features/auth/LiveSync.jsx`; `src/features/analytics/api.js` |
| 3 | Live-sync invalidation refetches on-screen queries but only **marks paged infinite tables stale** (`refetchType: "none"`). They refresh on the next page, sort, filter or search | `LiveSync.jsx` |
| 4 | Memoized table rows (`React.memo`): appends render only the new rows. The row-click handler is made stable through a ref | `src/features/intel/components/PagedSectionTable.jsx`, `src/components/table/PagedDataTable.jsx` |
| 5 | Global axios **timeout 120 s** (above the slowest cached scans). Opt-outs for long downloads: server CSV of a paged table, export file, `/funnel/stages`. Timeouts and cancellations are **not retried**, and a timeout gets its own message | `src/lib/apiClient.js`, `src/lib/queryClient.js`, `PagedSectionTable.jsx`, `src/features/intel/api.js` |
| 6 | Google Fonts request trimmed to the used weights (400–800) | `index.html` |
| 7 | Dead code removed (no behaviour change) | `BrePage`, `CreditScorePage`, `DropoffPage`, `UtmSourcePage`, `DisbursementsPage`, `RepaymentsPage`, `metrics/api.js`, `OverviewPage` (`mtdFees`), `UsersPage` (`groupById`) |

No business logic, calculation, API contract, auth or permission was changed. React.memo was applied only
where it is measurably useful (rows of growing tables), not across the app.

## 4. Results

### Bundle (production build, gzip level 9)

| | Before | After | Change |
|---|---|---|---|
| **Initial load** (modulepreloaded JS + CSS, every route) | 846 kB raw / **250 kB gzip** | 421 kB raw / **129 kB gzip** | **−48 %** |
| Entry chunk `index.js` | 78 kB | 50 kB (Overview split out: 24 kB, loaded on `/`) | −36 % |
| All chunks | 1,080 kB raw / 327 kB gzip (37 files) | 1,086 kB raw / 332 kB gzip (48 files) | +5 kB gzip (shared-chunk overhead of finer splitting) |
| Font files requested | 7 weights | 5 weights | −2 font files |

### API requests per open tab (server push connected; data unchanged between generations)

`live` queries default to a 30 s cadence. Before: 2 requests per query per minute, plus a refetch of every query on each tab focus. After: 0.2 per query per minute (the 5-min safety poll), plus one refetch whenever the server reports changed data.

| Page | 30 s queries | Before (req/min) | After (req/min) |
|---|---|---|---|
| Overview (dashboard home) | 5 | 10 | 1 |
| UTM sources | 3 | 6 | 0.6 |
| Disbursements, Fees | 2 each | 4 | 0.4 |
| Signups, KYC, Repayments, Rejections, Dropoff, Credit, BRE, Campaign, Executive overview | 1 each | 2 | 0.2 |
| Funnel, all 25 intel pages | 5-min cadence | unchanged polling | unchanged; **no focus refetch** |

- **Idle data:** about **−90 %** of polling requests.
- **When data changes every 30 s:** the polls that duplicated each live-sync refetch are gone, and freshness is unchanged (the live-sync refetch is the update).
- **Infinite tables:** a live-sync event used to cost **N requests** (N = loaded pages); now **0**.
- **Not covered:** these figures are derived from the query inventory and cadences, not recorded in a browser session.

### Rendering

Appending a page to an infinite table now renders that page's rows only, instead of every loaded row. Rows keep object identity (`mergeRows`) and their props stay stable, so `React.memo` skips them. No profiler counts were captured (§6).

## 5. Tests

| Check | Result |
|---|---|
| All frontend unit tests: the 9 existing suites plus new `liveStatus`, `pagedModel`, timeout and retry cases | **63/63 passed** |
| Lint (`eslint src`) | 0 errors; warnings 25 → 5 (4 fast-refresh hints on `AuthContext`, 1 pre-existing hook-dependency warning on `PermissionsPage`, left alone because changing it could change behaviour) |
| Production build | succeeds |
| SSR render of the memoized paged table (real-shaped section) | all rows and formatting render; footer "Showing 1–25 of 4,051 · Page 1 of 163"; infinite-scroll sentinel; sort and search |
| Route config | every route, `/` included, is lazy with `preload` |

The tests ran through Vite's own SSR module pipeline (same aliases and transforms) with a minimal
`describe/it/expect` stand-in, because `vitest` (5.0.5 on Node 26.11.1) currently fails before running
any test on this machine (§6).

## 6. Not measured / remaining

- **Not measured:** Web Vitals (LCP, INP, CLS), React Profiler render counts and heap size. They need a logged-in browser session against the running app, which I did not drive. The bundle and request figures above are exact for the build and the query configuration.
- **vitest is unreliable here:** it fails with `Cannot read properties of undefined (reading 'config')` for every test file, untouched ones included. It worked one file at a time earlier today. To investigate: try Node 22 LTS, or an updated vitest.
- **No virtualization:** a user who scrolls through thousands of rows keeps them all in the DOM. Memoized rows keep appends cheap, and pages arrive 25–100 rows at a time. A virtualization library would be a new dependency; worth it only if very deep scrolling becomes common.
- **`OverviewPage.jsx` is 1,100 lines.** Splitting it would help maintainability, not measurable speed, so it's left as is.
- **Export poller:** `pollAndDownloadExport` keeps polling after the user navigates away, by design, so the file still downloads.
- **Live-sync families:** the server sends which metric families changed, but queries are not tagged with families, so every on-screen query refetches. Tagging them would narrow refetches further.
