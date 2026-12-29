import { useState } from "react";
import { Calendar, History, MoveRight, UserPlus } from "lucide-react";
import KPICard from "@/components/common/KPICard";
import LiveBadge from "@/components/LiveBadge";
import ClassTable from "@/features/rpm/components/ClassTable";
import { useRpmMovement, useRpmMovementDaily } from "@/features/rpm/api";
import { daysBefore, isoToday } from "@/features/rpm/lib/dates";
import { useRpmFilter } from "@/features/rpm/filters";
import { RpmFilterBar } from "@/features/rpm/FilterBar";

const fmtN = (n) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("en-IN"));

const STEP_COLS = [
  { key: "label", label: "Step", fmt: "text" },
  { key: "moved", label: "Moved today", fmt: "int", group: "Journeys that completed the step" },
  { key: "signed_up_same_day", label: "New sign-ups", fmt: "int", group: "Journeys that completed the step" },
  { key: "earlier", label: "Past users", fmt: "int", group: "Journeys that completed the step" },
  { key: "new_journey", label: "New journey today", fmt: "int", group: "Past users by when the journey they moved in started" },
  { key: "age_1d", label: "1 day", fmt: "int", group: "Past users by when the journey they moved in started" },
  { key: "age_2_7d", label: "2–7 d", fmt: "int", group: "Past users by when the journey they moved in started" },
  { key: "age_8_30d", label: "8–30 d", fmt: "int", group: "Past users by when the journey they moved in started" },
  { key: "age_31d_plus", label: "31+ d", fmt: "int", group: "Past users by when the journey they moved in started" },
  { key: "pct_earlier", label: "% past users", fmt: "pct", ratio: ["earlier", "moved"] },
];

const TREND_COLS = [
  { key: "date", label: "Date", fmt: "text" },
  { key: "journeys_moved", label: "Journeys moved", fmt: "int" },
  { key: "same_day", label: "New sign-ups", fmt: "int", pctOf: "journeys_moved", pctLabel: "% new" },
  { key: "earlier", label: "Past users", fmt: "int", pctOf: "journeys_moved", pctLabel: "% past" },
];

/**
 * Convert → Pipeline now → Moved today (24-Dec-2026, contract M).
 * How many journeys moved forward on a day, and were they new sign-ups
 * (the person registered that day) or past users coming back? A journey "moved"
 * at a step when it completed that step on the date.
 */
export default function RpmMovedTodayPage() {
  const rpmF = useRpmFilter();
  const { filter } = rpmF;
  const [date, setDate] = useState(isoToday);
  const q = useRpmMovement(date, filter);
  const trendQ = useRpmMovementDaily({ ...filter, dateFrom: daysBefore(date, 29), dateTo: date });

  const d = q.data || {};
  const steps = d.steps || [];
  const trend = Array.isArray(trendQ.data) ? trendQ.data : trendQ.data?.rows || trendQ.data?.days || [];
  const notReady = q.isError && [404, 405, 501].includes(q.error?.response?.status);
  const moved = d.journeys_moved;
  const earlier = d.of_which_earlier;
  const newMoved = d.of_which_same_day;
  // All sign-ups of the day, as on the other pages; null when a filter is on.
  const allNew = d.new_signups ?? undefined;
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}% of journeys moved` : undefined);
  const dayLabel = date === isoToday() ? "today" : date;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Moved today</h1>
          <p className="text-sm text-gray-500 mt-1">
            Journeys that completed a step on the day, split into new sign-ups (registered that day) and past users.
          </p>
        </div>
        <LiveBadge lastUpdated={q.lastUpdated} onRefresh={q.refetch} />
      </div>

      <RpmFilterBar f={rpmF} dates={false}
        endpoints={["/rpm/funnel/movement", "/rpm/funnel/movement/daily"]} responses={[q.data]}
        extra={(
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm">
            <Calendar className="w-4 h-4 text-gray-400" />
            <span className="text-xs text-gray-500">Day</span>
            <input type="date" aria-label="Day" value={date} max={isoToday()}
              onChange={(e) => setDate(e.target.value || isoToday())}
              className="text-sm font-semibold text-gray-800 bg-transparent focus:outline-none" />
          </div>
        )} />

      {notReady ? (
        <div className="card p-6 text-sm text-gray-500">
          Not available yet: the server does not provide /api/rpm/funnel/movement. This screen fills in once the
          backend change is deployed.
        </div>
      ) : (
        <>
          <div className="kpi-grid kpi-grid--thirds">
            <KPICard label={`Journeys moved ${dayLabel}`} value={q.isPending ? null : fmtN(moved)} loading={q.isPending}
              theme="purple" icon={MoveRight} subtitle="each journey once, however many steps it moved" />
            <KPICard label="Past users who moved" value={q.isPending ? null : fmtN(earlier)} loading={q.isPending}
              theme="amber" icon={History} 
              subtitle={pct(earlier, moved) && `${pct(earlier, moved)} · ${fmtN(d.of_which_new_journey)} started a new journey`} />
            <KPICard label={allNew !== undefined ? `New sign-ups ${dayLabel}` : "New sign-ups who moved"}
              value={q.isPending ? null : fmtN(allNew ?? newMoved)} loading={q.isPending}
              theme="green" icon={UserPlus} 
              subtitle={allNew !== undefined ? pct(newMoved, moved) : pct(newMoved, moved)} />
          </div>

          <ClassTable
            title={`Steps completed on ${date}`}
            subtitle="Journey order. New = the person registered that day; past = registered before."
            columns={STEP_COLS}
            rows={q.isPending ? null : steps}
            loading={q.isPending}
            error={q.error}
            rowKey={(r) => r.step}
            note={["The Total row adds step completions: a journey that moved two steps counts in both. The cards count each journey once.",
              ...(d.excluded_steps || []).map((x) => `${x.step}: ${x.note}`)].join(" ")}
            filename={`rpm_moved_${date}.xlsx`}
          />

          <ClassTable
            title="Last 30 days"
            subtitle="Journeys moved per day: new sign-ups vs past users (the first load can take ~2 min)"
            columns={TREND_COLS}
            rows={trendQ.isPending ? null : trend}
            loading={trendQ.isPending}
            error={trendQ.error}
            rowKey={(r) => r.date}
            chart={{ x: "date", series: ["same_day", "earlier"], type: "bar", stacked: true }}
            defaultView="chart"
            filename={`rpm_moved_trend_${date}.xlsx`}
          />
        </>
      )}
    </div>
  );
}
