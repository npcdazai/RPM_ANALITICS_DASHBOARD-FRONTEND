# Frontend Architecture

## Folder layout

```
src/
├── main.jsx               React root; imports global styles
├── index.css              Tailwind v4 entry + theme tokens
├── app/                   App wiring: providers, router, route + nav config
├── config/                Runtime config: API base URL, polling intervals, cache times
├── lib/                   Framework-free helpers: HTTP client, query client, formatting
├── hooks/                 Cross-feature React hooks (useApiQuery)
├── constants/             Shared chart styling
├── components/            Shared presentational components (unchanged by the migration)
└── features/
    ├── auth/              Session provider, route guard, login page
    ├── overview/          Landing dashboard
    ├── analytics/         Funnel, trends, geography, UTM, loans, drop-off, credit, BRE
    ├── metrics/           Sign-ups, KYC, fees, disbursements, repayments
    └── affiliate/         Partner reports, uploads, tracker, branch metrics
```

Each feature owns:

```
features/<name>/
├── api.js  (or api/*.js)  Query/mutation hooks — the only place endpoint paths appear
└── pages/                 One component per route (default export)
```

**Dependency direction:** `features → components → lib/config`. Components never import from features, and features don't import each other, with one exception: a shared *query hook* (e.g. `useHourlyFees` in `features/overview/api.js`) may be imported by another feature. Sharing the hook means sharing the query key, so those pages share one cache entry and one request.

## Data fetching

Everything goes through **TanStack Query** on top of the axios client in `lib/apiClient.js`.

```js
// features/metrics/api.js
import useApiQuery from "@/hooks/useApiQuery";

export const useSignupsSummary = () => useApiQuery("/signups/summary");
```

```jsx
// features/metrics/pages/SignupsPage.jsx
const q = useSignupsSummary();
if (q.isPending) return <LoadingSpinner />;
if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;
const data = q.data;
…
<LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
```

What this buys, and why it matters as usage grows:

| Concern | Before | Now |
|---|---|---|
| Hidden tabs | polled every 30s forever | polling pauses while hidden, catches up on focus |
| Navigating back to a page | refetched everything, showed a spinner | cached data renders instantly; background refresh if older than 15s |
| Same endpoint on two pages | two requests | one request, one cache entry |
| Filter changed quickly | responses could land out of order | superseded requests are cancelled (`AbortSignal`) |
| Endpoint slower than the interval | overlapping `setInterval` calls | one in-flight request per key |
| 5xx / network blip | page stuck on a spinner | 2 retries with backoff, then an error card with Retry |
| Logout | cached data stayed in memory | query cache cleared |

**Rules**
- Never call `fetch()`. The backend requires the bearer token, and only `lib/apiClient.js` attaches it.
- Endpoint paths live in the feature's api module. Pages call hooks.
- Polling intervals come from `REFRESH` in `config/env.js`. No magic numbers.
- Writes use `useMutation`, then `queryClient.invalidateQueries({ queryKey: ["/some/path"] })`. Keys start with the path, so that invalidates every parameter variant.
- Error text comes from `getErrorMessage(err, fallback)`, which understands FastAPI's `detail`.

## Routing

`app/routes.jsx` is the single source of truth: the router *and* the sidebar are generated from `NAV_SECTIONS`. Every page except Overview is lazy-loaded, and hovering a sidebar link preloads that page's chunk. `UNLISTED_ROUTES` (`/utm`, `/dropoff`, `/credit`, `/bre`) are routed but deliberately absent from the sidebar.

Pages render inside `components/Layout.jsx`, which wraps the outlet in a `Suspense` boundary and a `RouteErrorBoundary`, so a crashing page shows an error card while the sidebar keeps working.

## Build

`vite.config.js` splits long-lived vendor code into `react`, `query` and `charts` chunks, so a deploy that only changes app code doesn't bust the browser cache for ~600 kB of libraries. `@` is aliased to `src`.

## Checks

```bash
npm run lint    # ESLint (flat config, react-hooks rules)
npm test        # Vitest unit tests
npm run check   # lint + test + build
```

## Adding a page

1. Create `features/<feature>/pages/MyPage.jsx` (default export).
2. Add its query hooks to that feature's api module.
3. Add one entry to `NAV_SECTIONS` (or `UNLISTED_ROUTES`) in `app/routes.jsx`.
4. Run `npm run check`.
