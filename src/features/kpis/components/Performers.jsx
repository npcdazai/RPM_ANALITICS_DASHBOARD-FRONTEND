import { ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { formatIndian } from "@/lib/format";
import { PLACEHOLDERS, fmtValue } from "../catalog";
import { ChangePill, ChartSkeleton, EmptyState } from "./kpiParts";

function RankTable({ title, icon: Icon, tone, rows, unit, better, isRatio, onItem, metric }) {
  return (
    <div className="rounded-xl border border-gray-100 overflow-hidden">
      <div className={`flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wide ${
        tone === "good" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
        <Icon className="w-4 h-4" aria-hidden="true" />{title}
      </div>
      {!rows.length ? (
        <p className="px-3 py-6 text-center text-xs text-gray-400">Nothing to rank</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="sr-only"><tr><th>Rank</th><th>Item</th><th>{metric}</th><th>Change</th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r, i) => (
              <tr key={r.value} tabIndex={onItem ? 0 : undefined} role={onItem ? "link" : undefined}
                onClick={onItem ? () => onItem(r.value) : undefined}
                onKeyDown={onItem ? (e) => { if (e.key === "Enter") onItem(r.value); } : undefined}
                title={`${r.value}: ${fmtValue(unit, r.v, { exact: true })}${isRatio && r.den != null ? ` (based on ${formatIndian(r.den)})` : ""}`}
                className={onItem ? "group cursor-pointer hover:bg-primary-50/60 focus:outline-none focus-visible:bg-primary-50" : ""}>
                <td className="w-8 pl-3 py-2 text-xs text-gray-400 tabular-nums">{i + 1}</td>
                <td className="py-2 pr-2 max-w-0 w-full">
                  <span className="block truncate text-gray-700 group-hover:text-primary-700">{r.value}</span>
                </td>
                <td className="py-2 pr-2 text-right font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                  {isRatio ? fmtValue(unit, r.v) : r._metric}
                </td>
                <td className="py-2 pr-2 text-right whitespace-nowrap"><ChangePill item={r} unit={unit} better={better} /></td>
                <td className="w-6 pr-2">{onItem && <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-primary-600" aria-hidden="true" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/**
 * Best and worst contributors in the active dimension.
 *  - additive KPIs: largest contributors, and the biggest declines vs previous period
 *  - rate KPIs: best and worst rate among items with a meaningful base
 * Placeholder buckets ("Not captured"…) are left out of the ranking.
 */
export default function Performers({ data, dim, onItem, loading }) {
  if (loading) return <ChartSkeleton height={220} />;
  const items = (data?.breakdowns?.[dim] ?? []).filter((i) => !PLACEHOLDERS.has(i.value));
  if (!data?.dims?.length) return null;
  if (!items.length) return <EmptyState text="Nothing to rank in this breakdown" height={140} />;
  const unit = data.unit;
  const isRatio = unit === "pct" || data.key === "avg_ticket";
  const dimLabel = data.dims.find((d) => d.key === dim)?.label ?? "";

  let top, bottom, titles;
  if (isRatio) {
    const totalDen = items.reduce((s, i) => s + (i.den || 0), 0);
    const minDen = Math.max(100, totalDen * 0.01);
    const ok = items.filter((i) => (i.den || 0) >= minDen && i.v != null);
    const asc = [...ok].sort((a, b) => a.v - b.v);
    const good = data.better === "up" ? [...asc].reverse() : asc;
    top = good.slice(0, 5);
    bottom = [...good].reverse().slice(0, 5);
    titles = [`Best ${dimLabel.toLowerCase()}`, `Weakest ${dimLabel.toLowerCase()}`];
  } else {
    top = items.filter((i) => i.v).slice(0, 5).map((i) => ({ ...i, _metric: `${fmtValue(unit, i.v)} · ${i.share?.toFixed(0)}%` }));
    bottom = items.filter((i) => i.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5)
      .map((i) => ({ ...i, _metric: `−${fmtValue(unit, Math.abs(i.delta))}` }));
    titles = ["Top contributors", "Biggest declines"];
  }
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      <RankTable title={titles[0]} icon={TrendingUp} tone="good" rows={top} unit={unit} better={data.better}
        isRatio={isRatio} onItem={onItem} metric="Value" />
      <RankTable title={titles[1]} icon={TrendingDown} tone="bad" rows={bottom} unit={unit} better={data.better}
        isRatio={isRatio} onItem={onItem} metric={isRatio ? "Value" : "Change"} />
    </div>
  );
}
