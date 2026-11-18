import { useMemo } from "react";
import {
  Banknote,
  IndianRupee,
  Receipt,
  TrendingUp,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useGlobalFilters from "@/hooks/useGlobalFilters";
import FilterBar from "@/components/FilterBar";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import {
  formatCurrency,
  formatNumber,
  fmtCompact,
  fmtPct,
} from "@/lib/format";
import { useExecutiveOverview } from "../api";

const GROUP_ICON = {
  "Assessment fee (AF)": Receipt,
  Disbursal: Banknote,
  "Volume & conversion": TrendingUp,
  Money: IndianRupee,
};

/** Render a KPI value using the backend's `fmt` hint. `text` values arrive
 *  already formatted server-side (e.g. "123 | 45") and are passed through. */
function renderValue(kpi) {
  if (kpi.value === null || kpi.value === undefined) {
    return <span className="text-gray-400">—</span>;
  }
  switch (kpi.fmt) {
    case "inr":
      return formatCurrency(Number(kpi.value));
    case "pct":
      return fmtPct(Number(kpi.value));
    case "text":
      return kpi.value;
    case "int":
    default:
      return formatNumber(Number(kpi.value));
  }
}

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

function KpiCard({ kpi }) {
  const pending = kpi.pending;
  return (
    <div
      className={`card p-4 ${pending ? "border-dashed border-gray-300 bg-gray-50/60" : ""}`}
      title={pending ? "Pending: source not yet migrated to the revamp backend" : undefined}
    >
      <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">
        {kpi.label}
        {pending && (
          <span className="ml-1 text-[9px] font-bold text-amber-600">PENDING</span>
        )}
      </p>
      <p
        className={`text-2xl font-extrabold mt-1 ${
          pending ? "text-gray-400" : "text-gray-900"
        }`}
      >
        {renderValue(kpi)}
      </p>
      {kpi.note && <p className="text-[11px] text-gray-500 mt-1">{kpi.note}</p>}
    </div>
  );
}

function fmtCell(value, fmt) {
  if (value === null || value === undefined) return "—";
  if (fmt === "inr") return fmtCompact(Number(value));
  if (fmt === "pct") return fmtPct(Number(value));
  if (fmt === "int") return formatNumber(Number(value));
  return value;
}

function SectionTable({ section }) {
  const cols = section.columns ?? [];
  const rows = section.rows ?? [];
  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-100">
        <span className="text-sm font-semibold text-gray-700">{section.title}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {cols.map((c) => (
                <th
                  key={c.key}
                  className={`px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide ${
                    c.fmt === "text" ? "text-left" : "text-right"
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                className={`${row.total ? "bg-primary-50 font-semibold" : i % 2 ? "bg-gray-50/50" : "bg-white"}`}
              >
                {cols.map((c) => (
                  <td
                    key={c.key}
                    className={`px-5 py-3 ${
                      c.fmt === "text"
                        ? "text-left text-gray-700"
                        : "text-right font-medium text-gray-800"
                    }`}
                  >
                    {fmtCell(row[c.key], c.fmt)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {section.note && (
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">
          {section.note}
        </div>
      )}
    </div>
  );
}

const LINE_COLORS = ["#00457F", "#C24D05", "#9A3D08"];

function SectionLines({ section }) {
  const rows = section.rows ?? [];
  const series = section.series ?? [];
  const x = section.x ?? "date";
  return (
    <div className="card">
      <div className="px-5 py-3 border-b border-gray-100">
        <span className="text-sm font-semibold text-gray-700">{section.title}</span>
      </div>
      <div className="p-4">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey={x}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatNumber(v)}
            />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [formatNumber(v), name]} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            {series.map(([key, label], i) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={label}
                stroke={LINE_COLORS[i % LINE_COLORS.length]}
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function renderSection(section) {
  if (section.type === "lines") return <SectionLines key={section.title} section={section} />;
  return <SectionTable key={section.title} section={section} />;
}

/** Pretty-print the data-freshness ISO timestamp as "11-Nov-2026 18:25 IST". */
function freshnessLabel(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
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
                {items.map((kpi) => (
                  <KpiCard key={kpi.label} kpi={kpi} />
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
