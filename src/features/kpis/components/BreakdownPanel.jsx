import { useState } from "react";
import { BarChart3, ChevronRight, PieChart as PieIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { CHART_COLORS } from "@/constants/charts";
import { formatIndian } from "@/lib/format";
import { LATE_DIMS, SERIES, fmtValue } from "../catalog";
import { ChangePill, ChartSkeleton, EmptyState } from "./kpiParts";

const TOP_N = 10;
const DONUT_SLICES = 6;

function DimTabs({ dims, value, onChange }) {
  return (
    <div className="-mx-1 overflow-x-auto" role="tablist" aria-label="Break down by">
      <div className="flex gap-1 px-1 min-w-max border-b border-gray-100">
        {dims.map((d) => (
          <button key={d.key} type="button" role="tab" aria-selected={value === d.key} onClick={() => onChange(d.key)}
            className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors whitespace-nowrap ${
              value === d.key ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function BarRows({ items, unit, better, isRatio, onItem }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, TOP_N);
  const max = Math.max(1e-9, ...items.map((i) => Math.abs(i.v ?? 0)));
  return (
    <>
      <ul className="space-y-0.5">
        {shown.map((it) => {
          const pct = Math.max(((Math.abs(it.v ?? 0)) / max) * 100, 1.5);
          const body = (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span className={`truncate text-sm text-gray-700 ${onItem ? "group-hover:text-primary-700 group-hover:underline underline-offset-2" : ""}`}>
                  {it.value}
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-gray-900 tabular-nums">{fmtValue(unit, it.v)}</span>
                  {!isRatio && it.share != null && <span className="w-12 text-right text-xs text-gray-500 tabular-nums">{it.share.toFixed(1)}%</span>}
                  <span className="hidden sm:inline-flex w-20 justify-end"><ChangePill item={it} unit={unit} better={better} /></span>
                  {onItem && <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-primary-600" aria-hidden="true" />}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: SERIES.bar }} />
              </div>
              {isRatio && it.den != null && (
                <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums">based on {formatIndian(it.den)}</div>
              )}
            </>
          );
          const tip = `${it.value}: ${fmtValue(unit, it.v, { exact: true })}` +
            (it.prev != null ? ` · previous ${fmtValue(unit, it.prev, { exact: true })}` : "") +
            (it.share != null ? ` · ${it.share}% of total` : "");
          return (
            <li key={it.value} title={tip}>
              {onItem ? (
                <button type="button" onClick={() => onItem(it.value)}
                  className="group w-full text-left rounded-lg px-2 py-1.5 -mx-2 hover:bg-primary-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
                  {body}
                </button>
              ) : <div className="py-1.5">{body}</div>}
            </li>
          );
        })}
      </ul>
      {items.length > TOP_N && (
        <button type="button" onClick={() => setAll((v) => !v)}
          className="mt-2 text-xs font-semibold text-primary-600 hover:text-primary-800">
          {all ? "Show top 10" : `Show all ${items.length}`}
        </button>
      )}
    </>
  );
}

function Donut({ items, unit, onItem }) {
  const head = items.slice(0, DONUT_SLICES);
  const rest = items.slice(DONUT_SLICES);
  const data = [
    ...head.map((it, i) => ({ ...it, color: CHART_COLORS[i] })),
    ...(rest.length ? [{ value: `Other (${rest.length})`, v: rest.reduce((s, r) => s + (r.v || 0), 0),
      share: rest.reduce((s, r) => s + (r.share || 0), 0), color: "#CBD5E1", other: true }] : []),
  ].filter((d) => d.v > 0);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-4 items-center">
      <div className="h-55">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="v" nameKey="value" innerRadius="58%" outerRadius="92%" paddingAngle={1}
              stroke="#fff" strokeWidth={2} isAnimationActive={false}
              onClick={(d) => {   // recharts puts the numeric value on `value`; the row is `payload`
                const row = d?.payload ?? d;
                if (onItem && row && !row.other) onItem(row.value);
              }} className={onItem ? "cursor-pointer" : ""}>
              {data.map((d) => <Cell key={d.value} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v, n, p) => [`${fmtValue(unit, v, { exact: true })} (${p.payload.share?.toFixed(1)}%)`, n]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1">
        {data.map((d) => (
          <li key={d.value}>
            <button type="button" disabled={!onItem || d.other} onClick={() => onItem(d.value)}
              className="group w-full flex items-center justify-between gap-3 rounded-lg px-2 py-1 text-left text-sm enabled:hover:bg-primary-50/60 disabled:cursor-default">
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: d.color }} aria-hidden="true" />
                <span className={`truncate text-gray-700 ${onItem && !d.other ? "group-hover:text-primary-700" : ""}`}>{d.value}</span>
              </span>
              <span className="tabular-nums text-gray-900 font-semibold shrink-0">
                {fmtValue(unit, d.v)} <span className="ml-1 text-xs font-normal text-gray-500">{d.share?.toFixed(1)}%</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Breakdown of the KPI by one dimension at a time (tabs). Bars or donut
 * (donut only for additive KPIs). `onItem(value)` opens the drill-down.
 */
export default function BreakdownPanel({ data, dim, onDim, onItem, loading }) {
  const [view, setView] = useState("bars");
  if (loading) return <ChartSkeleton height={260} />;
  const dims = data?.dims ?? [];
  if (!dims.length) {
    return <EmptyState text="Breakdowns aren't available for this KPI"
      hint="Profile records aren't linked to channel, lender or region, so this KPI shows its trend only." />;
  }
  const active = dims.some((d) => d.key === dim) ? dim : dims[0].key;
  const isRatio = data.unit === "pct" || data.key === "avg_ticket";
  const items = (data.breakdowns?.[active] ?? []).filter((i) => i.v != null || i.prev != null);
  const hasNow = items.some((i) => i.v);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex-1 min-w-0"><DimTabs dims={dims} value={active} onChange={onDim} /></div>
        {!isRatio && (
          <div className="inline-flex rounded-lg bg-gray-100 p-0.5" role="radiogroup" aria-label="Chart type">
            {[["bars", BarChart3, "Bars"], ["donut", PieIcon, "Donut"]].map(([k, Icon, lbl]) => (
              <button key={k} type="button" role="radio" aria-checked={view === k} title={lbl} onClick={() => setView(k)}
                className={`p-1.5 rounded-md ${view === k ? "bg-white text-primary-700 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                <Icon className="w-4 h-4" aria-hidden="true" /><span className="sr-only">{lbl}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {LATE_DIMS[active] && (
        <p className="text-[11px] text-gray-500">{LATE_DIMS[active]} Journeys that never reached that step show as "Not captured" or "Not assigned".</p>
      )}
      {!hasNow ? (
        <EmptyState text="No activity for this breakdown in the selected period" />
      ) : view === "donut" && !isRatio ? (
        <Donut items={items.filter((i) => i.v)} unit={data.unit} onItem={onItem} />
      ) : (
        <BarRows items={items} unit={data.unit} better={data.better} isRatio={isRatio} onItem={onItem} />
      )}
    </div>
  );
}
