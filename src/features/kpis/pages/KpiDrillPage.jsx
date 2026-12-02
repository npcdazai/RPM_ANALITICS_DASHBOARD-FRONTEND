import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ErrorState from "@/components/ErrorState";
import useKpiFilters from "../useKpiFilters";
import { useKpiDetail, useKpiDrill } from "../api";
import { KPI_BY_KEY, drillPath, fmtValue } from "../catalog";
import KpiFilterBar from "../components/KpiFilterBar";
import KpiHeader from "../components/KpiHeader";
import TrendChart from "../components/TrendChart";
import BreakdownPanel from "../components/BreakdownPanel";
import DrillTable from "../components/DrillTable";
import { EmptyState, InsightsList, PageNav, Panel } from "../components/kpiParts";

const DIM_LABEL = {
  channel: "Channel", lender: "Lender", region: "Region", segment: "Customer segment",
  platform: "Platform", gender: "Gender", employment: "Employment", income: "Monthly income",
};

/** Level 3: one KPI filtered to one breakdown item (e.g. Fees Paid · Channel = X). */
export default function KpiDrillPage() {
  const { kpi, dim } = useParams();
  const [params] = useSearchParams();
  const item = params.get("item") || "";
  const navigate = useNavigate();
  const filters = useKpiFilters();
  const q = useKpiDrill(kpi, dim, item, filters.apiParams);
  const parent = useKpiDetail(kpi, filters.apiParams).data;   // usually cached from the page we came from
  const data = q.data;
  const loading = q.isPending || q.isPlaceholderData;
  const [subDim, setSubDim] = useState(null);

  const kpiLabel = KPI_BY_KEY[kpi]?.label ?? kpi;
  const dimLabel = DIM_LABEL[dim] ?? dim;
  const detailPath = `/kpi/${kpi}${filters.search}`;
  const siblings = (parent?.breakdowns?.[dim] ?? []).filter((i) => i.v);
  const parentItem = siblings.find((i) => i.value === item);
  const isRatio = data?.unit === "pct" || kpi === "avg_ticket";
  const firstSub = data?.dims?.[0]?.key;

  if (!item) {
    return <EmptyState text="Pick an item to drill into" hint="Open a KPI and click a bar in its breakdown." />;
  }

  return (
    <div className="space-y-4">
      <PageNav backTo={detailPath} backLabel={kpiLabel}
        crumbs={[
          { label: "Overview", to: `/${filters.search}` },
          { label: kpiLabel, to: detailPath },
          { label: `${dimLabel}: ${item}` },
        ]} />
      <KpiFilterBar filters={filters} />

      {siblings.length > 1 && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
          <span>Switch {dimLabel.toLowerCase()}:</span>
          <select value={item} onChange={(e) => navigate(drillPath(kpi, dim, e.target.value, filters.search), { replace: true })}
            className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 shadow-sm outline-none focus:border-primary-400 max-w-full">
            {!parentItem && <option value={item}>{item}</option>}
            {siblings.map((s) => (
              <option key={s.value} value={s.value}>{s.value} · {fmtValue(parent.unit, s.v)}</option>
            ))}
          </select>
        </label>
      )}

      {q.isError && !data ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <>
          <KpiHeader data={data} loading={loading} title={`${kpiLabel} · ${item}`}
            subtitle={[
              `${dimLabel} = ${item}`,
              parentItem?.share != null ? `${parentItem.share.toFixed(1)}% of all ${kpiLabel.toLowerCase()}` : null,
            ].filter(Boolean).join(" · ")} />

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel className="xl:col-span-2" title="Trend" subtitle={`${kpiLabel} for ${item}, with the previous period dashed`}>
              <TrendChart series={data?.series} unit={data?.unit} loading={loading} />
            </Panel>
            <Panel title="Drivers & insights">
              {loading ? <div className="space-y-2">{[0, 1, 2].map((i) => <span key={i} className="block h-4 rounded bg-gray-100 animate-pulse" />)}</div>
                : <InsightsList insights={data?.insights} />}
            </Panel>
          </div>

          <Panel title="Sub-breakdowns" subtitle={`${item}, split by every other dimension`}>
            <BreakdownPanel data={data} dim={subDim ?? firstSub} onDim={setSubDim} loading={loading} />
          </Panel>

          <Panel title="Detailed data"
            subtitle="One row per day, channel, lender, region and segment. Aggregated, no personal data.">
            {loading ? <div className="h-40 rounded-xl bg-gray-50 animate-pulse" /> : (
              <DrillTable rows={data?.rows ?? []} unit={data?.unit} isRatio={isRatio} kpiLabel={kpiLabel}
                fileName={`${kpi}_${dim}_${item.replace(/[^\w-]+/g, "_")}_${filters.from}_${filters.to}`} />
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
