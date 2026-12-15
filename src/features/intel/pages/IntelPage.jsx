import { lazy, Suspense, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { INTEL_PAGES_BY_KEY, INTEL_PAGES_BY_PATH } from "../pages";
import { cleanIntelParams, useIntelMeta, useIntelPage } from "../api";
import PagedSectionTable from "../components/PagedSectionTable";
import useIntelFilters from "../hooks/useIntelFilters";
import IntelFilterBar from "../components/IntelFilterBar";
import PageBar from "../components/PageBar";
import StickyFilterBar from "@/components/StickyFilterBar";
import NeedsPanel from "../components/NeedsPanel";
import KpiGrid from "../components/KpiGrid";
import SectionTable from "../components/SectionTable";
import ExportButton from "../components/ExportButton";
import LazySection, { ChartSkeleton } from "../components/LazySection";
import { trimKpis, trimSections } from "../lib/pageTrims";

// The chart library (recharts, ~400 kB) loads only when a page has a chart
// section and that section scrolls near the viewport.
const SectionChart = lazy(() => import("../components/SectionChart"));
// Sections rendered immediately (top of the page); the rest render on scroll.
const EAGER_SECTIONS = 2;

function freshnessLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })} ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST`;
}

/** Portal status line (intel.html:579-580): "(refreshed N min ago)". Shown in
 *  amber once the analytics refresh is over an hour old, so a stalled rollup
 *  is visible instead of silently serving old numbers. */
function refreshedAgo(iso) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  const label = min < 120 ? `${min} min` : `${Math.round(min / 60)} h`;
  return (
    <span className={min > 60 ? "text-amber-600 font-semibold" : ""}>
      {" "}(refreshed {label} ago)
    </span>
  );
}

export default function IntelPage({ pageKey: propKey }) {
  const { pathname } = useLocation();
  // An explicit pageKey wins: tabbed pages and the Overview embed intel pages
  // at a path that is not their own.
  const pageConfig =
    INTEL_PAGES_BY_KEY[propKey] ||
    INTEL_PAGES_BY_PATH[pathname] || {
      key: "overview",
      label: "Lending Intelligence",
      question: "",
    };

  const pageKey = pageConfig.key || propKey || "overview";

  const metaQuery = useIntelMeta();
  const filters = useIntelFilters(pageKey, metaQuery.data);
  const pageQuery = useIntelPage(pageKey, filters.apiParams);
  // Paged tables re-use the page's own request filters (minus page-only paging keys).
  const tableParams = useMemo(() => {
    const p = cleanIntelParams(pageKey, filters.apiParams);
    delete p.page;
    delete p.limit;
    delete p.after;
    return p;
  }, [pageKey, filters.apiParams]);

  // Active filters summary string for RowTooltip
  const activeFiltersText = useMemo(() => {
    const parts = [
      filters.from === filters.to ? filters.from : `${filters.from} → ${filters.to}`,
    ];
    if (filters.channel) parts.push(`Channel: ${filters.channel}`);
    if (filters.lf) {
      parts.push(`Lender: ${filters.lf === "none" ? "None" : filters.lf.split(" ")[0]}`);
    }
    for (const [k, v] of Object.entries(filters.pageParams)) {
      if (v && k !== "page" && k !== "q") {
        parts.push(`${k}: ${v}`);
      }
    }
    return parts.join(" · ");
  }, [filters.from, filters.to, filters.channel, filters.lf, filters.pageParams]);

  // Check for 503 "rollup not ready" response
  const is503NotReady =
    pageQuery.error?.response?.status === 503 ||
    (typeof pageQuery.error?.response?.data?.detail === "string" &&
      pageQuery.error.response.data.detail.toLowerCase().includes("not ready"));

  // Repeated cards / sections are trimmed in one place (lib/pageTrims).
  const kpis = useMemo(() => trimKpis(pageKey, pageQuery.data?.kpis), [pageKey, pageQuery.data]);
  const items = useMemo(() => trimSections(pageKey, pageQuery.data?.sections), [pageKey, pageQuery.data]);
  const standards = metaQuery.data?.standards || pageQuery.data?.meta?.standards;

  const renderSection = (section) => {
    const isChart = section.type === "lines" || section.type === "bars";
    if (isChart) {
      return (
        <Suspense fallback={<ChartSkeleton />}>
          <SectionChart section={section} />
        </Suspense>
      );
    }
    return section.paging ? (
      <PagedSectionTable
        section={section}
        pageKey={pageKey}
        tableParams={tableParams}
        standards={standards}
        onLink={(name) => filters.setChannel(name)}
      />
    ) : (
      <SectionTable
        section={section}
        pageKey={pageKey}
        standards={standards}
        activeFilters={activeFiltersText}
        onLink={(name) => filters.setChannel(name)}
      />
    );
  };

  const errorDetail =
    pageQuery.error?.response?.data?.detail || pageQuery.error?.message;

  return (
    <div className="space-y-6">
      {/* Title, global filters and the page's own controls pin together as ONE
          band, below the tab strip TabbedPage pins above it.
          Stacking two independent sticky elements would need the second to
          know the first's height, which changes as the filter row wraps on
          narrow screens; one shell sidesteps that entirely.

          The height cap matters: a few page bars are not one row. TargetBar
          carries a CSV upload panel and a lender x customer-type grid, and
          pinned unbounded it would hold most of the viewport hostage. Capped,
          a tall bar scrolls inside its own band and the page keeps its room.
          The cap is inert for the single-row bars, which is nearly all of
          them. */}
      <StickyFilterBar className="space-y-3 max-h-[60vh] overflow-y-auto">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="page-title">{pageConfig.label}</h1>
            {pageConfig.question && (
              <p className="text-sm text-gray-500 mt-1">{pageConfig.question}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <ExportButton pageKey={pageKey} params={filters.apiParams} />
            <LiveBadge
              lastUpdated={pageQuery.lastUpdated}
              onRefresh={() => {
                metaQuery.refetch();
                pageQuery.refetch();
              }}
            />
          </div>
        </div>

        <IntelFilterBar
          filters={filters}
          meta={metaQuery.data}
          pageKey={pageKey}
          sticky={false}
        />
        <PageBar
          pageKey={pageKey}
          filters={filters}
          data={pageQuery.data}
          meta={metaQuery.data}
        />
      </StickyFilterBar>

      {/* 503 Rollup Not Ready Notice */}
      {is503NotReady && (
        <div className="card p-8 border-amber-200 bg-amber-50/50 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-gray-900">
            Data is being prepared — the analytics rollup is not live or is stale
          </h3>
          <p className="text-sm text-gray-600 max-w-xl mx-auto">
            {typeof errorDetail === "string"
              ? errorDetail
              : "The analytics engine is currently processing new journey facts. Please try again in a few moments."}
          </p>
          <button
            type="button"
            onClick={() => pageQuery.refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Now
          </button>
        </div>
      )}

      {/* Other Errors */}
      {pageQuery.isError && !is503NotReady && !pageQuery.data && (
        <ErrorState error={pageQuery.error} onRetry={pageQuery.refetch} />
      )}

      {/* Loading Spinner */}
      {pageQuery.isPending && !pageQuery.data && !is503NotReady && (
        <div className="py-12">
          <LoadingSpinner />
        </div>
      )}

      {/* Main Content */}
      {pageQuery.data && (
        <>
          {/* Freshness Bar */}
          {pageQuery.data?.meta?.data_until && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live QuickMoney data to{" "}
                <b className="text-gray-700 font-semibold">
                  {freshnessLabel(pageQuery.data.meta.data_until)}
                </b>
                {refreshedAgo(pageQuery.data.meta.built_at)}
              </span>
              {pageQuery.data?.range ? (
                <>
                  <span className="text-gray-300">·</span>
                  <span>
                    comparing <b>{pageQuery.data.range.current}</b> vs{" "}
                    <b>{pageQuery.data.range.prior}</b> ({pageQuery.data.range.label})
                  </span>
                </>
              ) : (
                <>
                  <span className="text-gray-300">·</span>
                  <span>
                    {filters.basis === "event" ? "event dates" : "signups"}{" "}
                    <b>{filters.from}</b> → <b>{filters.to}</b>
                  </span>
                </>
              )}
            </div>
          )}

          {/* Filter change on this page: previous numbers stay (dimmed) until the new response lands */}
          {pageQuery.isPlaceholderData && (
            <div className="flex items-center gap-2 text-xs font-semibold text-primary-600" role="status">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading the new selection…
            </div>
          )}

          <div className={`space-y-6 transition-opacity ${pageQuery.isPlaceholderData ? "opacity-50 pointer-events-none" : ""}`}>
          {/* Needs Panel */}
          <NeedsPanel needs={pageQuery.data.needs} />

          {/* KPIs */}
          <KpiGrid kpis={kpis} standards={standards} />

          {/* Sections */}
          <div className="space-y-6">
            {items.map((item, idx) => {
              const first = item.kind === "toggle" ? item.options[0].section : item.section;
              const isChart = first.type === "lines" || first.type === "bars";
              return (
                <LazySection key={idx} eager={idx < EAGER_SECTIONS} minHeight={item.kind === "collapsed" ? 48 : isChart ? 360 : 240}>
                  {item.kind === "collapsed" ? (
                    <CollapsedSection title={item.section.title}>{renderSection(item.section)}</CollapsedSection>
                  ) : item.kind === "toggle" ? (
                    <SectionToggle item={item} render={renderSection} />
                  ) : (
                    renderSection(item.section)
                  )}
                </LazySection>
              );
            })}
          </div>
          </div>
        </>
      )}
    </div>
  );
}

/** A section that starts closed (e.g. the period pages' history ledger). */
function CollapsedSection({ title, children }) {
  return (
    <details className="group card overflow-hidden">
      <summary className="px-5 py-3 cursor-pointer select-none text-sm font-semibold text-gray-700 hover:bg-gray-50">
        {title} <span className="text-xs font-normal text-gray-400 group-open:hidden">· click to show</span>
      </summary>
      <div className="border-t border-gray-100 p-3">{children}</div>
    </details>
  );
}

/** Two sections with the same rows in different buckets, shown one at a time. */
function SectionToggle({ item, render }) {
  const [at, setAt] = useState(0);
  const shown = item.options[at] || item.options[0];
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={item.label} className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-gray-500">{item.label}:</span>
        {item.options.map((o, i) => (
          <button key={o.label} type="button" role="radio" aria-checked={i === at} onClick={() => setAt(i)}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              i === at ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
            {o.label}
          </button>
        ))}
      </div>
      {render(shown.section)}
    </div>
  );
}
