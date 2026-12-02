import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatIndian, formatNumber, fmtCompact } from "@/lib/format";
import { useHourlyFees, useHourlySignups } from "@/features/overview/api";
import { SERIES } from "../catalog";
import { ChartSkeleton, EmptyState, Panel } from "./kpiParts";

/* Live hour-by-hour view of today vs yesterday (the old Overview charts),
   shown on the KPIs that have an hourly feed. */
const FEEDS = {
  signups: { hook: useHourlySignups, today: "today", yesterday: "yesterday", fmt: formatNumber, axis: formatIndian },
  fees: { hook: useHourlyFees, today: "today", yesterday: "yesterday", fmt: formatNumber, axis: formatIndian },
  fee_amount: { hook: useHourlyFees, today: "today_amt", yesterday: "yesterday_amt", fmt: (v) => fmtCompact(v), axis: (v) => fmtCompact(v) },
};   // keys must match HOURLY_KPIS in ../catalog

function Chart({ feed }) {
  const q = feed.hook();
  if (q.isPending) return <ChartSkeleton height={240} />;
  const rows = q.data ?? [];
  const data = Array.from({ length: 24 }, (_, h) => {
    const r = rows.find((x) => x.hour === h);
    return { label: `${String(h).padStart(2, "0")}:00`, today: r?.[feed.today] ?? 0, yesterday: r?.[feed.yesterday] ?? 0 };
  });
  if (!data.some((d) => d.today || d.yesterday)) return <EmptyState text="No activity yet today" height={240} />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#F1F5F9" vertical={false} />
        <XAxis dataKey="label" interval={2} tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={feed.axis} width={56} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(v, n) => [feed.fmt(v), n]} labelFormatter={(l) => `${l} IST`} />
        <Legend verticalAlign="top" align="right" height={26} wrapperStyle={{ fontSize: 12 }} />
        <Bar name="Today" dataKey="today" fill={SERIES.bar} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        <Line name="Yesterday" dataKey="yesterday" stroke={SERIES.previous} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default function HourlyToday({ kpi }) {
  const feed = FEEDS[kpi];
  if (!feed) return null;
  return (
    <Panel title="Today, hour by hour" subtitle="Live · today (bars) vs yesterday (dashed), IST">
      <Chart feed={feed} />
    </Panel>
  );
}
