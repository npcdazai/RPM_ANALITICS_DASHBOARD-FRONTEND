import { memo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { KPI_BY_KEY, STATUS, fmtDay, fmtValue } from "../catalog";
import { ChangePill, StatusBadge } from "./kpiParts";

function SparkTip({ active, payload, unit }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] shadow-sm">
      <span className="text-gray-500">{fmtDay(p.d)}</span>{" "}
      <span className="font-semibold text-gray-900 tabular-nums">{fmtValue(unit, p.v)}</span>
    </div>
  );
}

/** Overview card: value, change vs previous period, sparkline, status. The whole card is a link. */
function KpiTile({ kpi, search, prevLabel }) {
  const meta = KPI_BY_KEY[kpi.key] ?? {};
  const Icon = meta.icon;
  const status = STATUS[kpi.status] ?? STATUS.neutral;
  const gradId = `spark-${kpi.key}`;
  const color = kpi.status === "bad" ? "#DC2626" : kpi.status === "good" ? "#059669" : kpi.status === "warn" ? "#D97706" : "#64748B";
  const tip = [
    kpi.description,
    kpi.available ? `Previous period: ${fmtValue(kpi.unit, kpi.prev, { exact: true })}` : null,
    kpi.target ? `Target: ${fmtValue(kpi.unit, kpi.target.value, { exact: true })} (${kpi.target.pct}%)` : null,
  ].filter(Boolean).join("\n");

  return (
    <Link to={`/kpi/${kpi.key}${search}`} title={tip}
      className="group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
      <span className={`absolute left-0 top-4 bottom-4 w-1 rounded-r ${status.dot}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
              <Icon className="w-4 h-4" aria-hidden="true" />
            </span>
          )}
          <h3 className="text-sm font-semibold text-gray-700 truncate">{kpi.label}</h3>
        </div>
        <StatusBadge status={kpi.status} compact />
      </div>

      {kpi.available ? (
        <>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-2xl font-bold text-gray-900 tabular-nums">{fmtValue(kpi.unit, kpi.value)}</span>
            <ChangePill item={kpi} unit={kpi.unit} better={kpi.better} title={`vs ${prevLabel}`} />
          </div>
          <p className="mt-0.5 text-xs text-gray-500 tabular-nums">
            vs {fmtValue(kpi.unit, kpi.prev)} previous
            {kpi.target && <> · {kpi.target.pct}% of target</>}
          </p>
          <div className="mt-2 h-12 -mx-1" aria-hidden="true">
            {kpi.spark?.length > 1 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={kpi.spark} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
                  <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  <Tooltip content={<SparkTip unit={kpi.unit} />} cursor={{ stroke: "#CBD5E1", strokeWidth: 1 }} />
                  <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${gradId})`}
                    dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      ) : (
        <p className="mt-3 text-sm text-gray-500">Not available with these filters.</p>
      )}
      <span className="mt-1 flex items-center gap-0.5 text-xs font-semibold text-primary-600 opacity-70 group-hover:opacity-100">
        View details <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

export default memo(KpiTile);
