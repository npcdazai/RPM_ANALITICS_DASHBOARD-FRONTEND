import { useMemo, useState } from "react";
import { Database, HardDrive, Search, ShieldAlert, Table2 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { formatIndian } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmBiTableHealth } from "@/features/rpm/api";

const FRESH_STYLE = {
  Live: "bg-green-50 text-green-700 border-green-200",
  Delayed: "bg-amber-50 text-amber-800 border-amber-200",
  Stale: "bg-red-50 text-red-700 border-red-200",
  "SQL View": "bg-blue-50 text-blue-700 border-blue-200",
  Unmonitored: "bg-gray-100 text-gray-600 border-gray-200",
};

const SEV_STYLE = {
  critical: "bg-red-50 border-red-200 text-red-900",
  warn: "bg-amber-50 border-amber-200 text-amber-900",
  info: "bg-primary-50 border-primary-200 text-primary-900",
};

export default function RpmDatabaseHealthPage() {
  const q = useRpmBiTableHealth();
  const [search, setSearch] = useState("");
  const [freshFilter, setFreshFilter] = useState("ALL");

  const d = q.data || {};
  const tables = d.rpm_tables || [];
  const checks = d.quality_checks || [];
  const qcmTables = d.qcm_tables || [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tables.filter((t) => {
      if (freshFilter !== "ALL" && t.freshness !== freshFilter) return false;
      return !term || t.table_name.toLowerCase().includes(term);
    });
  }, [tables, search, freshFilter]);

  if (q.isPending && !q.data) return <LoadingSpinner />;
  if (q.isError && !q.data) return <ErrorState error={q.error} onRetry={q.refetch} />;

  const staleCount = tables.filter((t) => t.freshness === "Stale").length;
  const topSized = tables.slice(0, 12).map((t) => ({
    name: t.table_name.replace(/^rapidmoney_/, ""),
    size_mb: t.size_mb,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Database &amp; Data Quality Intelligence</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Read-only telemetry across {d.total_rpm_relations || 0} production RapidMoney relations and {d.total_qcm_tables || 0} local operational tables
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Production Relations" value={d.total_rpm_relations || 0} theme="blue" icon={Database}
          subtitle="Tables + SQL views on rpm_db" />
        <KPICard label="Total Storage Footprint" value={`${((d.total_rpm_size_mb || 0) / 1024).toFixed(1)} GB`} theme="green" icon={HardDrive}
          subtitle={`${formatIndian(Math.round(d.total_rpm_size_mb || 0))} MB indexed`} />
        <KPICard label="Stale Ingestion Tables" value={staleCount} theme={staleCount > 0 ? "red" : "green"} icon={ShieldAlert}
          subtitle="No new rows in > 7 days" />
        <KPICard label="Quality Findings Logged" value={checks.length} theme="amber" icon={Table2}
          subtitle={`${d.total_qcm_tables || 0} local qcm operational tables`} />
      </div>

      <SectionHeader icon={ShieldAlert} title="Active Data Quality Findings & Safeguards" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {checks.map((c) => (
          <div key={c.id} className={`rounded-2xl border p-4 space-y-1.5 ${SEV_STYLE[c.severity] || SEV_STYLE.info}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold">{c.issue}</p>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/70">{c.severity}</span>
            </div>
            <p className="text-[11px] font-mono opacity-80">{c.table}</p>
            <p className="text-xs leading-relaxed">{c.detail}</p>
            <p className="text-[11px] pt-1 border-t border-black/10"><strong>Mitigation:</strong> {c.mitigation}</p>
          </div>
        ))}
      </div>

      <SectionHeader icon={HardDrive} title="Storage Distribution & Schema Inventory" />
      <ChartCard title="Top 12 RapidMoney tables by disk size (MB)" subtitle="Read-only pg_total_relation_size">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={topSized} layout="vertical" margin={{ top: 5, right: 30, bottom: 5, left: 140 }}>
            <CartesianGrid {...GRID} />
            <XAxis type="number" {...AXIS} tickFormatter={formatIndian} />
            <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 11 }} />
            <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${formatIndian(v)} MB`, "Size"]} />
            <Bar dataKey="size_mb" fill={RPM.disbursals} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Complete Production Relation Inventory" subtitle="Searchable table telemetry, indexes, row estimates & ingestion lag">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-1.5 bg-white">
            <Search className="w-3.5 h-3.5 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter relation name..."
              className="text-xs outline-none w-56"
            />
          </div>
          <select
            value={freshFilter}
            onChange={(e) => setFreshFilter(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white"
          >
            <option value="ALL">All statuses</option>
            <option value="Live">Live (&lt;48h)</option>
            <option value="Delayed">Delayed</option>
            <option value="Stale">Stale (&gt;7d)</option>
            <option value="SQL View">SQL View</option>
            <option value="Unmonitored">Unmonitored</option>
          </select>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-primary-50 z-10">
              <tr className="text-left text-gray-600 border-b border-gray-200">
                <th className="py-2.5 pr-3">Relation</th>
                <th className="py-2.5 pr-3">Type</th>
                <th className="py-2.5 pr-3 text-right">Est Rows</th>
                <th className="py-2.5 pr-3 text-right">Size (MB)</th>
                <th className="py-2.5 pr-3 text-right">Cols / Idx</th>
                <th className="py-2.5 pr-3">Freshness</th>
                <th className="py-2.5 pr-3">Latest Timestamp (IST)</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.table_name} className="border-b border-gray-100 hover:bg-gray-50/70">
                  <td className="py-2 pr-3 font-mono font-semibold text-gray-800">{t.table_name}</td>
                  <td className="py-2 pr-3">{t.kind_label}</td>
                  <td className="py-2 pr-3 text-right font-mono">{t.kind === "v" ? "View" : formatIndian(t.est_rows)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{formatIndian(t.size_mb)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{t.col_count} / {t.idx_count}</td>
                  <td className="py-2 pr-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${FRESH_STYLE[t.freshness] || FRESH_STYLE.Unmonitored}`}>
                      {t.freshness} {t.lag_hours != null ? `(${t.lag_hours}h)` : ""}
                    </span>
                  </td>
                  <td className="py-2 pr-3 font-mono text-gray-500">{t.latest_ts ? String(t.latest_ts).slice(0, 19) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <ChartCard title={`Local Operational Schema (qcm · ${qcmTables.length} tables)`} subtitle="Users, RBAC, audit logs, saved filter presets, targets & NPA ledger">
        <div className="flex flex-wrap gap-2">
          {qcmTables.map((qt) => (
            <span key={qt.table_name} className="px-2.5 py-1 rounded-lg bg-primary-50 border border-primary-100 text-xs font-mono text-primary-900">
              qcm.{qt.table_name} <span className="text-gray-500">({qt.est_rows})</span>
            </span>
          ))}
        </div>
      </ChartCard>
    </div>
  );
}
