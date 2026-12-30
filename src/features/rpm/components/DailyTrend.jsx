import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { moneyAxis } from "@/lib/moneyUnit";
import { fmtCompact, formatIndian } from "@/lib/format";
import { TOOLTIP_STYLE } from "@/constants/charts";
import ChartCard from "@/components/ChartCard";
import ClassTable from "@/features/rpm/components/ClassTable";
import { SegControl } from "@/features/rpm/components/RpmPeriodView";
import { useRpmFlowDaily } from "@/features/rpm/api";
import { FLOW_ORDER, shortRange, weekly } from "@/features/rpm/lib/flow";
import { AXIS, GRID, RPM } from "@/features/rpm/theme";

const day = (s) => new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
const WHAT = [["all", "All four"], ["af_paid", "AF paid"], ["disbursed", "Disbursed"], ["rejected", "Rejected"]];

/** The headline numbers per day; one of them alone shows fresh and repeat. */
export default function DailyTrend({ filter }) {
  const [what, setWhat] = useState("all");
  const [by, setBy] = useState("day");
  const ok = shortRange(filter) && filter.dateFrom !== filter.dateTo;
  const q = useRpmFlowDaily(filter, ok);
  if (!ok) return null;
  const amount = { af_paid: "af_amount", disbursed: "disbursed_amount" }[what];
  const rows = by === "week" ? weekly(q.data) : q.data;
  const label = (s) => (by === "week" ? `Week of ${day(s)}` : day(s));
  const wow = (k) => (r) => (r[`${k}_wow`] === null ? "–" : `${r[`${k}_wow`] > 0 ? "+" : ""}${r[`${k}_wow`].toFixed(1)}%`);
  return (
    <ChartCard title={by === "week" ? "Week by week" : "Day by day"} subtitle={what === "all" ? "The bars add up to the cards above" : "Fresh and repeat customers"}>
      <div className="mb-3 flex flex-wrap gap-3">
        <SegControl value={by} onChange={setBy} options={[["day", "Day"], ["week", "Week"]]} />
        <SegControl value={what} onChange={setWhat} options={WHAT} />
      </div>
      {!q.data ? <p className="py-10 text-center text-sm text-gray-400">{q.isError ? "Could not load the days." : "Loading…"}</p> : (
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={rows}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" {...AXIS} tickFormatter={day} />
            <YAxis yAxisId="l" {...AXIS} tickFormatter={formatIndian} />
            {amount && <YAxis yAxisId="r" orientation="right" {...AXIS} tickFormatter={moneyAxis} width={80} />}
            <Tooltip {...TOOLTIP_STYLE} labelFormatter={label} formatter={(v, n) => [n === "Amount" ? fmtCompact(v) : formatIndian(v), n]} />
            <Legend itemSorter={null} />
            {what === "all" ? [["signups", "Sign-ups", RPM.baseline], ["af_paid", "AF paid", RPM.amount], ["disbursed", "Disbursed", RPM.disbursals], ["rejected", "Rejected", RPM.rejected]]
              .map(([k, l, c]) => <Bar key={k} yAxisId="l" dataKey={k} name={l} fill={c} />)
              : [["fresh", "Fresh", RPM.applications], ["repeat", "Repeat", RPM.disbursals]]
                .map(([k, l, c]) => <Bar key={k} yAxisId="l" dataKey={`${what}_${k}`} name={l} stackId="a" fill={c} />)}
            {amount && <Line yAxisId="r" dataKey={amount} name="Amount" stroke={RPM.amount} dot={false} strokeWidth={2} />}
          </ComposedChart>
        </ResponsiveContainer>
      )}
      {by === "week" && q.data && (
        <ClassTable rows={rows} rowKey={(r) => r.day} note="Weeks start on Monday. The change is against the week before, for full weeks only."
          columns={[{ key: "day", label: "Week from", fmt: "date", render: (r) => day(r.day) }, { key: "days", label: "Days", fmt: "int" },
            ...FLOW_ORDER.flatMap(([k, l]) => [{ key: k, label: l, fmt: "int", group: l },
              { key: `${k}_wow`, label: "Change", fmt: "pct", group: l, total: "none", render: wow(k) }])]} />
      )}
    </ChartCard>
  );
}
