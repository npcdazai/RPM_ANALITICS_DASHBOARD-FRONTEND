import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { L, ok } from "../lib/format";

/* Charts of the Collections MIS (recharts, the app's tooltip style). Inputs in rupees / %. */

export const COLLECTED = "#00457F";
export const UNPAID = "#FFA723";
const lakh = (v) => +(v / 1e5).toFixed(2);
const axis = { tick: { fontSize: 11, fill: "#526278" }, tickLine: false, axisLine: { stroke: "#e3eaf3" } };

/** Stacked collected / unpaid bars (₹ Lakhs on the axis). rows: [{label, paidAmt, recvAmt}] */
export function DuesBars({ rows, height = 300 }) {
  const data = rows.map((r) => ({ label: r.label, Collected: lakh(r.paidAmt || 0), Unpaid: lakh(r.recvAmt || 0) }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={64} label={{ value: "₹ Lakhs", angle: -90, position: "insideLeft", fontSize: 11, fill: "#526278" }} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [`₹ ${L(v * 1e5)} L`, n]} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Collected" stackId="a" fill={COLLECTED} maxBarSize={48} />
        <Bar dataKey="Unpaid" stackId="a" fill={UNPAID} radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** % lines. series: [{name, color, v: [%|null], dash}] */
export function PctLines({ labels, series, height = 300 }) {
  const data = labels.map((label, i) => Object.fromEntries([["label", label], ...series.map((s) => [s.name, ok(s.v[i]) ? +s.v[i].toFixed(2) : null])]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} tickFormatter={(v) => `${v}%`} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v, n) => [`${Number(v).toFixed(2)}%`, n]} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        {series.map((s) => (
          <Line key={s.name} type="monotone" dataKey={s.name} stroke={s.color} strokeWidth={s.dash ? 2 : 2.6}
            strokeDasharray={s.dash ? "6 5" : undefined} dot={labels.length <= 40 ? { r: s.dash ? 2.5 : 3 } : false} connectNulls={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 100 % stacked bars (share of collected). series: [{name, color, v: [rupees]}] */
export function Stack100({ labels, series, height = 320 }) {
  const data = labels.map((label, i) => Object.fromEntries([["label", label], ...series.map((s) => [s.name, s.v[i] || 0])]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} stackOffset="expand" margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v, n, item) => {
          const tot = series.reduce((s, x) => s + (item?.payload?.[x.name] || 0), 0);
          return [`₹ ${L(v)} L · ${tot ? ((100 * v) / tot).toFixed(2) : "0.00"}%`, n];
        }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {series.map((s) => <Bar key={s.name} dataKey={s.name} stackId="a" fill={s.color} maxBarSize={56} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
