import LiveBadge from "@/components/LiveBadge";
import ErrorState from "@/components/ErrorState";
import useKpiFilters from "@/features/kpis/useKpiFilters";
import { useKpiSummary } from "@/features/kpis/api";
import { KPI_LIST, STATUS, fmtDay } from "@/features/kpis/catalog";
import KpiFilterBar from "@/features/kpis/components/KpiFilterBar";
import KpiTile from "@/features/kpis/components/KpiTile";

/*
 * Level 1 of the KPI explorer: high-level cards only. Every card opens its
 * own detail page (/kpi/:kpi), which opens drill-downs (/kpi/:kpi/:dim).
 * Filters live in the URL and follow the user down and back up.
 */
function TileSkeleton() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm" aria-hidden="true">
      <div className="flex items-center gap-2">
        <span className="h-8 w-8 rounded-lg bg-gray-100 animate-pulse" />
        <span className="h-4 w-24 rounded bg-gray-100 animate-pulse" />
      </div>
      <span className="mt-4 block h-7 w-32 rounded bg-gray-100 animate-pulse" />
      <span className="mt-2 block h-3 w-40 rounded bg-gray-100 animate-pulse" />
      <span className="mt-3 block h-12 w-full rounded bg-gray-50 animate-pulse" />
    </div>
  );
}

export default function OverviewPage() {
  const filters = useKpiFilters();
  const q = useKpiSummary(filters.apiParams);
  const data = q.data;
  const loading = q.isPending || q.isPlaceholderData;
  const prevLabel = data ? `${fmtDay(data.prev_period.from)} – ${fmtDay(data.prev_period.to)}` : "previous period";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="mt-0.5 text-sm text-gray-500">
            {data
              ? <>{fmtDay(data.period.from)} – {fmtDay(data.period.to)} compared with {prevLabel}. Click a card for details.</>
              : "Key metrics for the selected period. Click a card for details."}
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={() => q.refetch()} />
      </div>

      <KpiFilterBar filters={filters} />

      {q.isError && !data ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4" aria-busy={loading}>
          {loading
            ? KPI_LIST.map((k) => <TileSkeleton key={k.key} />)
            : data.kpis.map((k) => <KpiTile key={k.key} kpi={k} search={filters.search} prevLabel={prevLabel} />)}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-500" aria-label="Status legend">
        {["good", "warn", "bad", "neutral"].map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${STATUS[s].dot}`} aria-hidden="true" />{STATUS[s].label}
          </span>
        ))}
        <span>· Status compares with the previous period (or the target, when one is uploaded).</span>
        {data?.source === "journeys" && <span>· Filtered values come from journey records.</span>}
      </div>
    </div>
  );
}
