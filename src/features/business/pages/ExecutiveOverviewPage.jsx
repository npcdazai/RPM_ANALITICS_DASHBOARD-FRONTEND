import { useMemo } from "react";
import {
  Banknote,
  IndianRupee,
  Receipt,
  TrendingUp,
} from "lucide-react";
import useGlobalFilters from "@/hooks/useGlobalFilters";
import FilterBar from "@/components/FilterBar";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { KpiCard } from "@/features/intel/components/KpiGrid";
import SectionTable from "@/features/intel/components/SectionTable";
import SectionChart from "@/features/intel/components/SectionChart";
import { useExecutiveOverview } from "../api";

const GROUP_ICON = {
  "Assessment fee (AF)": Receipt,
  Disbursal: Banknote,
  "Volume & conversion": TrendingUp,
  Money: IndianRupee,
};

function groupKpis(kpis) {
  const groups = [];
  let current = null;
  for (const k of kpis) {
    if (k.group) {
      current = { group: k.group, Icon: GROUP_ICON[k.group] ?? TrendingUp, items: [] };
      groups.push(current);
    }
    if (current) current.items.push(k);
  }
  return groups;
}

function renderSection(section, idx) {
  if (section.type === "lines" || section.type === "bars") {
    return <SectionChart key={section.title || idx} section={section} />;
  }
  return <SectionTable key={section.title || idx} section={section} />;
}

/** Pretty-print the data-freshness ISO timestamp as "11-Nov-2026 18:25 IST". */
function freshnessLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST`;
}

export default function ExecutiveOverviewPage() {
  const filters = useGlobalFilters();
  const query = useExecutiveOverview(filters);

  const groups = useMemo(
    () => (query.data ? groupKpis(query.data.kpis) : []),
    [query.data],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Executive Overview</h1>
          <p className="text-sm text-gray-500 mt-1">
            How is the business doing, and what needs attention?
          </p>
        </div>
        <div className="flex items-center gap-3">
          <LiveBadge lastUpdated={query.lastUpdated} onRefresh={query.refetch} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <FilterBar filters={filters} />
        {/* Basis toggle. Signup cohort = attribute AF/disbursal to the users
            who signed up in this window. Event = count events that fell in
            the window. Matches the toggle on the Manish Executive overview. */}
        <div className="inline-flex rounded-xl bg-gray-100 p-1 shadow-sm">
          {[
            ["cohort", "Signup cohort"],
            ["event", "Event dates"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => filters.setBasis(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filters.basis === key
                  ? "bg-primary-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {query.data?.meta?.data_until && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Live QuickMoney data to <b>{freshnessLabel(query.data.meta.data_until)}</b>
          </span>
          <span className="text-gray-300">·</span>
          <span>Basis: {query.data.filters.basis}</span>
        </div>
      )}

      {query.isPending && <LoadingSpinner />}
      {query.isError && !query.data && (
        <ErrorState error={query.error} onRetry={query.refetch} />
      )}

      {query.data && (
        <>
          {groups.map(({ group, Icon, items }) => (
            <section key={group} className="space-y-3">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary-600" />
                <h2 className="text-xs font-bold uppercase tracking-widest text-primary-700">
                  {group}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {items.map((kpi, idx) => (
                  <KpiCard key={kpi.label || idx} kpi={kpi} />
                ))}
              </div>
            </section>
          ))}

          {(query.data.sections ?? []).map(renderSection)}
        </>
      )}
    </div>
  );
}
