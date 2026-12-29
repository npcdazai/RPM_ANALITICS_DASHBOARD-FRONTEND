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
  { key: "signed_up_same_day", label: "Signed up today", fmt: "int", group: "Journeys that completed the step" },
  { key: "earlier", label: "Earlier (journey started before)", fmt: "int", group: "Journeys that completed the step" },
  { key: "user_earlier", label: "Returning users (registered before)", fmt: "int", group: "Journeys that completed the step" },
  { key: "age_1d", label: "1 day", fmt: "int", group: "Past users by days since sign-up" },
  { key: "age_2_7d", label: "2–7 d", fmt: "int", group: "Past users by days since sign-up" },
  { key: "age_8_30d", label: "8–30 d", fmt: "int", group: "Past users by days since sign-up" },
  { key: "age_31d_plus", label: "31+ d", fmt: "int", group: "Past users by days since sign-up" },
  { key: "pct_earlier", label: "% earlier", fmt: "pct", ratio: ["earlier", "moved"] },
];

const TREND_COLS = [
  { key: "date", label: "Date", fmt: "text" },
  { key: "journeys_moved", label: "Journeys moved", fmt: "int" },
  { key: "same_day", label: "Signed up same day", fmt: "int", pctOf: "journeys_moved", pctLabel: "% same day" },
  { key: "earlier", label: "Earlier (past users)", fmt: "int", pctOf: "journeys_moved", pctLabel: "% earlier" },
];

/**
 * Convert → Pipeline now → Moved today (24-Dec-2026, contract M).
 * How many journeys moved forward on a day, and were they new (signed up the
 * same day) or past users coming back? A journey "moved" at a step when it
 * completed that step on the date; age = completion date − sign-up date.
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
  const sameDay = moved !== undefined && earlier !== undefined ? moved - earlier : undefined;
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}% of journeys moved` : undefined);
  const dayLabel = date === isoToday() ? "today" : date;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Moved today</h1>
          <p className="text-sm text-gray-500 mt-1">
            Journeys that completed a step on the day, split into users who signed up that day and past users.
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
            <KPICard label="Of which past users" value={q.isPending ? null : fmtN(earlier)} loading={q.isPending}
              theme="amber" icon={History} subtitle={pct(earlier, moved)} />
            <KPICard label="Signed up the same day" value={q.isPending ? null : fmtN(sameDay)} loading={q.isPending}
              theme="green" icon={UserPlus} subtitle={pct(sameDay, moved)} />
          </div>

          <ClassTable
            title={`Steps completed on ${date}`}
            subtitle="Journey order. Age = completion date − sign-up date."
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
            subtitle="Journeys moved per day: signed up the same day vs past users (the first load can take ~2 min)"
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
