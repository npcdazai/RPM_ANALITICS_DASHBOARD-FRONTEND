import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ErrorState from "@/components/ErrorState";
import useKpiFilters, { toDateStr } from "../useKpiFilters";
import { useKpiDetail } from "../api";
import { HOURLY_KPIS, KPI_BY_KEY, drillPath } from "../catalog";
import KpiFilterBar from "../components/KpiFilterBar";
import KpiHeader from "../components/KpiHeader";
import TrendChart from "../components/TrendChart";
import BreakdownPanel from "../components/BreakdownPanel";
import Performers from "../components/Performers";
import HourlyToday from "../components/HourlyToday";
import { InsightsList, KpiSwitcher, PageNav, Panel, RelatedKpis } from "../components/kpiParts";

/** Level 2: one KPI in depth. */
export default function KpiDetailPage() {
  const { kpi } = useParams();
  const navigate = useNavigate();
  const filters = useKpiFilters();
  const q = useKpiDetail(kpi, filters.apiParams);
  const data = q.data;
  const loading = q.isPending || q.isPlaceholderData;
  const [dim, setDim] = useState("channel");
  const label = KPI_BY_KEY[kpi]?.label ?? data?.label ?? kpi;

  const openItem = (d, value) => navigate(drillPath(kpi, d, value, filters.search));
  const openInDim = (value) => openItem(dim, value);
  const showHourly = HOURLY_KPIS.has(kpi) && filters.to === toDateStr(new Date());

  return (
    <div className="space-y-4">
      <PageNav backTo={`/${filters.search}`} backLabel="Overview"
        crumbs={[{ label: "Overview", to: `/${filters.search}` }, { label }]} />
      <KpiSwitcher active={kpi} search={filters.search} />
      <KpiFilterBar filters={filters} />

      {q.isError && !data ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <>
          <KpiHeader data={data} loading={loading} title={label} subtitle={data?.description} />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel className="xl:col-span-2" title="Trend"
              subtitle="Daily value for the selected period, with the previous period (same length) dashed">
              <TrendChart series={data?.series} unit={data?.unit} loading={loading} />
            </Panel>
            <Panel title="Drivers & insights" subtitle="Generated from this period's data">
              {loading ? <div className="space-y-2">{[0, 1, 2].map((i) => <span key={i} className="block h-4 rounded bg-gray-100 animate-pulse" />)}</div>
                : <InsightsList insights={data?.insights} onItem={openItem} />}
            </Panel>
          </div>

          {showHourly && <HourlyToday kpi={kpi} />}

          <Panel title="Breakdown" subtitle="Click any item to drill down">
            <BreakdownPanel data={data} dim={dim} onDim={setDim} onItem={openInDim} loading={loading} />
          </Panel>

          {(loading || data?.dims?.length > 0) && (
            <Panel title="Top & bottom performers"
              subtitle={`By ${(data?.dims?.find((d) => d.key === dim)?.label ?? "the selected breakdown").toLowerCase()} — change the breakdown tab above to rank another dimension`}>
              <Performers data={data} dim={dim} onItem={openInDim} loading={loading} />
            </Panel>
          )}

          <Panel title="Related KPIs">
            <RelatedKpis related={data?.related} search={filters.search} />
          </Panel>

          {data && (
            <p className="text-[11px] text-gray-500">
              {data.source === "rollup"
                ? "Headline and trend: daily rollups (exact). Breakdowns: journey records"
                : "Values come from journey records (filtered view)"}
              {data.coverage != null && `, which add up to ${data.coverage}% of the headline`}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
