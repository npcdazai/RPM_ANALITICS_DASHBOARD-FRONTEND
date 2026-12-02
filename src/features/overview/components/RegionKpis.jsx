import KPICard from "@/components/common/KPICard";
import ErrorState from "@/components/ErrorState";
import { useKpiSummary } from "@/features/kpis/api";
import { KPI_BY_KEY, fmtChange, fmtValue } from "@/features/kpis/catalog";

/*
 * KPI cards for one region (or all regions) and the selected dates, on the
 * Dashboard's "By Region" tab. Data: /api/kpis/summary with ?region=…
 * (journey records when a region is chosen; exact daily rollups for "All
 * regions"). Each card opens its KPI page with the same dates and region.
 */
const KEYS = [
  "signups", "fees", "fee_amount", "fee_conversion", "disbursals",
  "disbursed_amount", "avg_ticket", "repayments", "collections", "rejection_rate",
];

export default function RegionKpis({ dateFrom, dateTo, region }) {
  const q = useKpiSummary({ date_from: dateFrom, date_to: dateTo, region: region || undefined });
  const loading = q.isPending || q.isPlaceholderData;
  const byKey = Object.fromEntries((q.data?.kpis ?? []).map((k) => [k.key, k]));
  const search = `?date_from=${dateFrom}&date_to=${dateTo}${region ? `&region=${encodeURIComponent(region)}` : ""}`;

  if (q.isError && !q.data) return <ErrorState compact error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 xl:gap-4"
      data-testid="region-kpis">
      {KEYS.map((key) => {
        const meta = KPI_BY_KEY[key];
        const k = byKey[key];
        // Region is recorded at KYC, after the fee: per region, fee conversion
        // is always ~100% (not a conversion), and the rejection rate covers
        // only journeys that reached KYC.
        if (region && key === "fee_conversion") {
          return (
            <KPICard key={key} theme={meta.theme} icon={meta.icon} eyebrow={meta.label} label={region}
              value="—" dashed testId={`region-kpi-${key}`}
              subtitle="Not meaningful for one region: the region is recorded at KYC, after the fee is paid."
              title="Use All regions for fee conversion" />
          );
        }
        const change = k && fmtChange(k, k.unit);
        const v = k?.unit === "pct" ? k.change_pp : k?.change_pct;
        const arrow = v > 0 ? "▲" : v < 0 ? "▼" : "•";
        const note = region && key === "rejection_rate" ? "Of journeys that reached KYC · " : "";
        return (
          <KPICard
            key={key}
            theme={meta.theme}
            icon={meta.icon}
            eyebrow={meta.label}
            label={region || "All regions"}
            loading={loading}
            to={`/kpi/${key}${search}`}
            testId={`region-kpi-${key}`}
            title={`${meta.label}${region ? ` in ${region}` : ""}: open the detailed analysis`}
            value={k?.available === false ? "—" : fmtValue(k?.unit, k?.value)}
            subtitle={k?.available === false
              ? "Not available for one region"
              : `${note}Previous period: ${fmtValue(k?.unit, k?.prev)}`}
            badge={change ? `${arrow} ${change} vs previous` : undefined}
          />
        );
      })}
    </div>
  );
}
