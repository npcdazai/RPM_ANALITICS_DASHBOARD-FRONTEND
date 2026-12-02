import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SERIES, fmtDay, fmtValue } from "../catalog";
import { ChartSkeleton, EmptyState } from "./kpiParts";

function TrendTip({ active, payload, unit }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const diff = p.v != null && p.prev_v ? ((p.v - p.prev_v) / Math.abs(p.prev_v)) * 100 : null;
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs shadow-md min-w-[11rem]">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-gray-600">
          <span className="w-2.5 h-0.5 rounded" style={{ background: SERIES.current }} />{fmtDay(p.d)}
        </span>
        <span className="font-semibold text-gray-900 tabular-nums">{fmtValue(unit, p.v, { exact: true })}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-gray-500">
          <span className="w-2.5 border-t-2 border-dashed" style={{ borderColor: SERIES.previous }} />{fmtDay(p.prev_d)}
        </span>
        <span className="text-gray-600 tabular-nums">{fmtValue(unit, p.prev_v, { exact: true })}</span>
      </div>
      {diff !== null && unit !== "pct" && (
        <div className={`mt-1.5 pt-1.5 border-t border-gray-100 font-semibold ${diff >= 0 ? "text-emerald-700" : "text-red-700"}`}>
          {diff >= 0 ? "+" : "−"}{Math.abs(diff).toFixed(1)}% vs same day of previous period
        </div>
      )}
    </div>
  );
}

/** Daily value for the selected range, with the previous range (same length) dashed underneath. */
export default function TrendChart({ series, unit, loading, height = 300 }) {
  if (loading) return <ChartSkeleton height={height} />;
  if (!series?.length || series.every((p) => !p.v && !p.prev_v)) {
    return <EmptyState text="No activity in this period" height={height} />;
  }
  const ticks = Math.min(series.length, 8);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
        <CartesianGrid stroke="#F1F5F9" vertical={false} />
        <XAxis dataKey="d" tickFormatter={fmtDay} interval={Math.max(0, Math.ceil(series.length / ticks) - 1)}
          tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v) => fmtValue(unit, v)} width={64}
          tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
        <Tooltip content={<TrendTip unit={unit} />} cursor={{ stroke: "#CBD5E1", strokeDasharray: "3 3" }} />
        <Legend verticalAlign="top" align="right" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        <Line name="Previous period" dataKey="prev_v" stroke={SERIES.previous} strokeWidth={2} strokeDasharray="5 4"
          dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
        <Line name="Selected period" dataKey="v" stroke={SERIES.current} strokeWidth={2.5}
          dot={series.length <= 31 ? { r: 2.5, strokeWidth: 0, fill: SERIES.current } : false}
          activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
