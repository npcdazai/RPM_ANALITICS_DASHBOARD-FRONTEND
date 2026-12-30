import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatIndian } from "@/lib/format";
import { TOOLTIP_STYLE } from "@/constants/charts";
import ChartCard from "@/components/ChartCard";
import InfoTip from "@/components/InfoTip";
import ClassTable from "@/features/rpm/components/ClassTable";
import { SegControl } from "@/features/rpm/components/RpmPeriodView";
import { ReportPage } from "@/features/rpm/components/ReportPage";
import { useRpmCreadyBre } from "@/features/rpm/api";
import { daysAgo, today, useRpmFilter } from "@/features/rpm/filters";
import { COMPARE_BY, alignDays, change, comparePeriods } from "@/features/rpm/lib/periods";
import { AXIS, GRID, RPM } from "@/features/rpm/theme";

// [key in kpis, label, is a percentage, a rise is good (true) / bad (false)]
const LINES = [
  ["sent", "Checked by our CRIF rules", false, null], ["passed", "CRIF passed", false, true], ["pass_pct", "CRIF pass %", true, true],
  ["rejected", "CRIF rejected", false, false], ["reject_pct", "CRIF reject %", true, false], ["proceeded", "Not checked (bureau down)", false, false],
  ["credeau_sent", "Sent to Credeau", false, null], ["credeau_rejected", "Credeau rejected", false, false],
  ["credeau_reject_pct", "Credeau reject %", true, false], ["credeau_cleared", "Credeau cleared", false, true],
  ["disbursed", "Disbursed", false, true], ["sent_to_disbursed_pct", "Disbursed, % of checked", true, true],
];
const DAY_KEYS = [["sent", "Checked"], ["passed", "CRIF passed"], ["rejected", "CRIF rejected"], ["credeau_sent", "Sent to Credeau"], ["credeau_rejected", "Credeau rejected"]];
const show = (v, isPct) => (v == null ? "–" : isPct ? `${Number(v).toFixed(1)}%` : formatIndian(v));

function Change({ v, isPct, good }) {
  if (v === null) return "–";
  const tone = !v || good === null ? "text-gray-600" : v > 0 === good ? "text-emerald-700" : "text-red-600";
  return <span className={`font-semibold ${tone}`}>{v > 0 ? "+" : ""}{v.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{isPct ? " points" : "%"}</span>;
}

/** The BRE funnel against earlier periods of the same length: day, week or month. */
export default function RpmBreComparePage() {
  const rpmF = useRpmFilter();
  const [by, setBy] = useState("month");
  const [withToday, setWithToday] = useState(false);
  const [key, setKey] = useState("sent");
  const latest = withToday ? today() : daysAgo(1);
  const to = rpmF.filter.dateTo;
  const end = to && to < latest ? to : latest;
  const periods = comparePeriods(by, end);
  const f = (p) => ({ ...rpmF.filter, dateFrom: p.from, dateTo: p.to });
  const qs = [useRpmCreadyBre(f(periods[0])), useRpmCreadyBre(f(periods[1])), useRpmCreadyBre(f(periods[2]))];
  const ready = qs.map((q) => (q.isPlaceholderData ? null : q.data));
  const busy = ready.some((d) => !d) && !qs.some((q) => q.isError);
  const rows = LINES.map(([k, label, isPct, good]) => {
    const v = ready.map((d) => (d?.kpis?.sent || d?.kpis?.proceeded ? d.kpis[k] : null));   // no checks ran then
    return { label, isPct, good, v0: v[0], v1: v[1], v2: v[2], c1: change(v[0], v[1], isPct), c2: change(v[0], v[2], isPct) };
  });
  const name = by === "day" ? ["This day", "Day before", "Same day last week"] : by === "week" ? ["This week", "Last week", "Two weeks ago"]
    : ["This month", "Last month", "Two months ago"];
  const col = (i) => ({ key: `v${i}`, label: periods[i].label, fmt: "int", group: name[i], total: "none", render: (r) => show(r[`v${i}`], r.isPct) });
  const chg = (i) => ({ key: `c${i}`, label: "Change", fmt: "dec", group: name[i], total: "none",
    render: (r) => <Change v={r[`c${i}`]} isPct={r.isPct} good={r.good} /> });
  const daysRows = by === "day" ? [] : alignDays(periods, ready.map((d) => d?.days), key);

  return (
    <ReportPage title="BRE: compare" q={qs[0]} rpmF={rpmF} endpoints={["/rpm/bre/cready"]}
      intro="The BRE funnel beside earlier periods with the same number of days.">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-gray-600">Compare by</span>
        <SegControl value={by} onChange={setBy} options={COMPARE_BY} />
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={withToday} onChange={(e) => setWithToday(e.target.checked)} />Include today
        </label>
        <InfoTip>
          Uses the To date of the filter as the last day. Today is left out unless ticked, because an unfinished day looks like a fall.
          An application counts once, by its latest check. The checks started on 12 Nov 2026, so earlier days are empty.
        </InfoTip>
      </div>
      <ClassTable title="Funnel, side by side" totalRow={false} loading={busy} error={qs.find((q) => q.isError)?.error}
        rows={busy ? null : rows} rowKey={(r) => r.label} filename="rpm_bre_compare.xlsx"
        columns={[{ key: "label", label: "Step", fmt: "text" }, col(0), col(1), chg(1), col(2), chg(2)]} />
      {by !== "day" && !busy && (
        <>
          <ChartCard title="Day by day" subtitle="Day 1 beside day 1">
            <div className="mb-3"><SegControl value={key} onChange={setKey} options={DAY_KEYS} /></div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={daysRows}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="i" {...AXIS} />
                <YAxis {...AXIS} tickFormatter={formatIndian} />
                <Tooltip {...TOOLTIP_STYLE} labelFormatter={(i) => `Day ${i}`} formatter={(v, n) => [formatIndian(v), n]} />
                <Legend itemSorter={null} />
                {[RPM.disbursals, RPM.applications, RPM.baseline].map((c, i) => <Bar key={c} dataKey={`v${i}`} name={periods[i].label} fill={c} />)}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ClassTable title={`${DAY_KEYS.find(([k]) => k === key)[1]}, day by day`} rows={daysRows} rowKey={(r) => r.i} maxHeight={480}
            columns={[{ key: "i", label: "Day", fmt: "text" }, ...[0, 1, 2].flatMap((i) => [
              { key: `d${i}`, label: "Date", fmt: "date", group: name[i] },
              { key: `v${i}`, label: DAY_KEYS.find(([k]) => k === key)[1], fmt: "int", group: name[i] }])]} />
        </>
      )}
    </ReportPage>
  );
}
