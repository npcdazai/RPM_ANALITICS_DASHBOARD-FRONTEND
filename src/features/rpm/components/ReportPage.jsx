import LiveBadge from "@/components/LiveBadge";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

/** Heading, refresh badge and shared filters of a report page. */
export function ReportPage({ title, intro, q, rpmF, endpoints, dates, support, children }) {
  const r = q?.data?.range;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">{title}</h1>
        {intro && <p className="text-sm text-gray-500 mt-1">{intro}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {q && <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />}
        {rpmF && <RpmFilterBar f={rpmF} endpoints={endpoints} dates={dates} support={support} />}
      </div>
      {r?.shortened && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900" role="status">
          These reports cover up to {r.max_days} days at a time, so this shows {r.from} to {r.to}.
        </p>
      )}
      {children}
    </div>
  );
}

/** Hours as minutes, hours or days, whichever reads best. */
export const hrs = (v) => {
  if (v == null) return "–";
  if (v < 1) return `${Math.round(v * 60)} min`;
  return v < 48 ? `${(+v).toFixed(1)} hrs` : `${(v / 24).toFixed(1)} days`;
};
export const mins = (v) => (v == null ? "–" : hrs(v / 60));
export const days = (v) => (v == null ? "–" : `${v} ${Number(v) === 1 ? "day" : "days"}`);
