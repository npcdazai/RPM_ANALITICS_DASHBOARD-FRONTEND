import { useState } from "react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import ChartCard from "@/components/ChartCard";
import { formatIndian, fmtCompact } from "@/lib/format";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import { useRpmHourlyCompare } from "@/features/rpm/api";

/* Live today: one hourly chart for Sign ups or AF payments, a chosen day
   against a chosen comparison day (24-Dec-2026, owner request). Defaults:
   today vs yesterday, IST. */

const istToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const dayBefore = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const METRICS = [
  { key: "signups", label: "Sign ups", color: RPM.disbursals },
  { key: "fees", label: "AF payments", color: "#D97706" },
];

const fmtDay = (iso) => {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });
};

export default function RpmHourlyCompare() {
  const today = istToday();
  const [metric, setMetric] = useState("signups");
  const [day, setDay] = useState(today);
  const [compare, setCompare] = useState(dayBefore(today));
  const q = useRpmHourlyCompare({ metric, date: day, compare });
  const d = q.data || {};
  const t = d.totals || {};
  const m = METRICS.find((x) => x.key === metric);
  const fees = metric === "fees";
  const aName = day === today ? "Today" : fmtDay(day);
  const bName = compare === dayBefore(today) && day === today ? "Yesterday" : fmtDay(compare);
  const sameNote = d.is_today ? ` by ${String(d.as_of_hour).padStart(2, "0")}:59` : "";

  const cards = [
    [`${aName} ${m.label.toLowerCase()}`, formatIndian(t.a),
     fees ? fmtCompact(t.a_amount) : (d.is_today ? "so far today" : "full day"), "text-primary-600"],
    [`${bName}${sameNote}`, formatIndian(d.is_today ? t.b_same_time : t.b),
     fees ? fmtCompact(d.is_today ? t.b_same_time_amount : t.b_amount) : "same hours, comparison day", "text-gray-700"],
    [`${bName} full day`, formatIndian(t.b), fees ? fmtCompact(t.b_amount) : "all 24 hours", "text-gray-500"],
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <div className="xl:col-span-2">
        <ChartCard title={`${m.label} — Hourly`} subtitle={`${aName} against ${bName}, IST`}>
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <div className="inline-flex rounded-lg border border-gray-200 p-0.5" role="tablist" aria-label="Metric">
              {METRICS.map((x) => (
                <button key={x.key} type="button" role="tab" aria-selected={metric === x.key}
                        onClick={() => setMetric(x.key)}
                        className={`px-3 py-1 text-sm rounded-md ${metric === x.key ? "bg-primary-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                  {x.label}
                </button>
              ))}
            </div>
            <label className="text-sm text-gray-600 flex items-center gap-1">
              Date
              <input type="date" value={day} max={today} className="input input-sm border rounded px-2 py-1"
                     onChange={(e) => e.target.value && setDay(e.target.value)} />
            </label>
            <label className="text-sm text-gray-600 flex items-center gap-1">
              Compare with
              <input type="date" value={compare} max={today} className="input input-sm border rounded px-2 py-1"
                     onChange={(e) => e.target.value && setCompare(e.target.value)} />
            </label>
            {(day !== today || compare !== dayBefore(today)) && (
              <button type="button" className="text-xs text-primary-700 underline"
                      onClick={() => { setDay(today); setCompare(dayBefore(today)); }}>
                Reset to today vs yesterday
              </button>
            )}
          </div>
          {q.isError ? (
            <p className="text-sm text-gray-500 p-6">Hourly comparison not available yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={340}>
              <ComposedChart data={d.hours || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                <XAxis dataKey="label" {...AXIS} interval={1} />
                <YAxis {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} />
                <Legend itemSorter={null} />
                <Bar dataKey="a" name={aName} fill={m.color} radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="b" name={bName}
                      stroke="#9CA3AF" strokeDasharray="4 4" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
      <div className="space-y-4">
        {cards.map(([label, value, sub, tone]) => (
          <div key={label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold tracking-wide text-gray-500 uppercase">{label}</p>
            <p className={`text-3xl font-bold mt-1 ${tone}`}>{q.isPending ? "…" : value}</p>
            <p className="text-xs text-gray-500 mt-1">{sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
