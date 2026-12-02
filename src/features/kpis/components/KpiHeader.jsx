import { Target } from "lucide-react";
import { KPI_BY_KEY, fmtDay, fmtValue } from "../catalog";
import { ChangePill, StatusBadge } from "./kpiParts";

const range = (p) => (p ? `${fmtDay(p.from)} – ${fmtDay(p.to)}` : "");

/** Name, current value, change, previous period, target vs actual, status. */
export default function KpiHeader({ data, title, subtitle, loading }) {
  const meta = KPI_BY_KEY[data?.key] ?? {};
  const Icon = meta.icon;
  const t = data?.target;
  return (
    <section className="card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <span className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="page-title truncate">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p>}
          </div>
        </div>
        {data && <StatusBadge status={data.status} />}
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{range(data?.period) || "Selected period"}</p>
          {loading ? (
            <span className="mt-2 block h-9 w-40 rounded-lg bg-gray-100 animate-pulse" />
          ) : (
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-bold text-gray-900 tabular-nums"
                title={fmtValue(data?.unit, data?.value, { exact: true })}>
                {fmtValue(data?.unit, data?.value)}
              </span>
              {data && <ChangePill item={data} unit={data.unit} better={data.better} size="lg"
                title={`vs ${range(data.prev_period)}`} />}
            </div>
          )}
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Previous period · {range(data?.prev_period)}</p>
          {loading ? <span className="mt-2 block h-7 w-28 rounded-lg bg-gray-100 animate-pulse" /> : (
            <p className="mt-1 text-xl font-semibold text-gray-700 tabular-nums">{fmtValue(data?.unit, data?.prev, { exact: true })}</p>
          )}
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500 flex items-center gap-1">
            <Target className="w-3.5 h-3.5" aria-hidden="true" /> Target vs actual
          </p>
          {loading ? <span className="mt-2 block h-7 w-28 rounded-lg bg-gray-100 animate-pulse" /> : t ? (
            <div className="mt-1">
              <p className="text-xl font-semibold text-gray-700 tabular-nums">
                {t.pct.toFixed(0)}% <span className="text-sm font-normal text-gray-500">of {fmtValue(data.unit, t.value)}</span>
              </p>
              <div className="mt-1.5 h-2 rounded-full bg-gray-100 overflow-hidden" role="progressbar"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(t.pct))}>
                <span className={`block h-full rounded-full ${t.pct >= 100 ? "bg-emerald-500" : t.pct >= 90 ? "bg-amber-500" : "bg-red-500"}`}
                  style={{ width: `${Math.min(100, t.pct)}%` }} />
              </div>
            </div>
          ) : (
            <p className="mt-1 text-sm text-gray-500"
              title="Day-wise targets are uploaded on the Target page (signups, fees, disbursals, amount disbursed, collections).">
              No target set for this period
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
