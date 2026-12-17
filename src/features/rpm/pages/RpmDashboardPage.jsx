import {
  UserPlus, IndianRupee, Users, Banknote, RefreshCw, Clock,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatIndian, fmtCompact } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { RPM, GRID, AXIS } from "@/features/rpm/theme";
import {
  useRpmTodaySnapshot, useRpmTodayBreakdown, useRpmTodayHourly,
} from "@/features/rpm/api";

/* The live day. Deliberately has no date filter: the page IS today, and a
   date control would turn it into a worse copy of the period pages. Every
   figure carries yesterday beside it, because a count alone cannot tell you
   whether the day is going well. */

function Tile({ tone, icon: Icon, title, children }) {
  return (
    <div className={`rounded-2xl border p-5 ${tone}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl bg-white/70 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <span className="text-sm font-semibold text-gray-600">{title}</span>
      </div>
      {children}
    </div>
  );
}

const Big = ({ children }) => (
  <p className="text-3xl font-bold tracking-tight text-gray-900">{children}</p>
);
const Sub = ({ children }) => <p className="text-xs text-gray-500 mt-1">{children}</p>;

export default function RpmDashboardPage() {
  const snap = useRpmTodaySnapshot();
  const breakdown = useRpmTodayBreakdown();
  const hourly = useRpmTodayHourly();

  if (snap.isPending && !snap.data) return <LoadingSpinner />;
  if (snap.isError && !snap.data) return <ErrorState error={snap.error} onRetry={snap.refetch} />;

  const d = snap.data || {};
  const su = d.signups || {}, fe = d.fees || {}, fs = d.fees_split || {};
  const di = d.disbursals || {}, rp = d.repayments || {}, rfd = d.rfd || {};
  const pr = d.profiles || {};
  const rows = breakdown.data || [];
  const hours = hourly.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Dashboard</h1>
        <LiveBadge lastUpdated={snap.lastUpdated} onRefresh={snap.refetch} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <Tile tone="bg-primary-50/60 border-primary-100" icon={UserPlus} title="Sign ups">
          <Big>{formatIndian(su.today)}</Big>
          <p className="text-sm font-semibold text-gray-700 mt-1">Today Sign Ups</p>
          <Sub>Yesterday: {formatIndian(su.yesterday)}</Sub>
        </Tile>

        <Tile tone="bg-amber-50/70 border-amber-100" icon={IndianRupee} title="Fees">
          <Big>{formatIndian(fe.today)}</Big>
          <p className="text-sm font-semibold text-gray-700 mt-1">Today Fees</p>
          <Sub>Yesterday: {formatIndian(fe.yesterday)}</Sub>
          <Sub>{fmtCompact(fe.today_amount)} | Yest: {fmtCompact(fe.yesterday_amount)}</Sub>
        </Tile>

        <Tile tone="bg-blue-50/70 border-blue-100" icon={Users} title="Fees Split">
          <Big>{formatIndian(fs.first)} / {formatIndian(fs.repeat)}</Big>
          <Sub>Total: {fmtCompact(fs.first_amount)} / {fmtCompact(fs.repeat_amount)}</Sub>
          <p className="text-sm font-semibold text-gray-700 mt-1">First-time / Repeat</p>
          <Sub>Yesterday: {fmtCompact(fs.yesterday_first_amount)} / {fmtCompact(fs.yesterday_repeat_amount)}</Sub>
          <Sub><strong>{fs.repeat_share_pct ?? 0}% repeat share</strong></Sub>
        </Tile>

        <Tile tone="bg-rose-50/70 border-rose-100" icon={Banknote} title="Disbursement">
          <Big>{formatIndian(di.today)}</Big>
          <Sub>Total: {fmtCompact(di.today_amount)}</Sub>
          <p className="text-sm font-semibold text-gray-700 mt-1">Disbursed today</p>
          <Sub>Yesterday: {formatIndian(di.yesterday)} | {fmtCompact(di.yesterday_amount)}</Sub>
        </Tile>

        <Tile tone="bg-violet-50/70 border-violet-100" icon={RefreshCw} title="Repayments">
          <Big>{formatIndian(rp.today)}</Big>
          <p className="text-sm font-semibold text-gray-700 mt-1">Today Repayments</p>
          <Sub>Yesterday: {formatIndian(rp.yesterday)}</Sub>
          <Sub>{fmtCompact(rp.today_amount)} | Yest: {fmtCompact(rp.yesterday_amount)}</Sub>
        </Tile>

        {/* A queue, not a day's flow: the whole backlog, with the recent slice
            beside it. Showing only the last week hides what is stuck longest. */}
        <Tile tone="bg-sky-50/70 border-sky-100" icon={Clock} title="RFD">
          <Big>{formatIndian(rfd.queued)}</Big>
          <p className="text-sm font-semibold text-gray-700 mt-1">Ready for Disbursement</p>
          <Sub>{fmtCompact(rfd.queued_amount)} queued</Sub>
          <Sub>{formatIndian(rfd.recent)} applied in last 7 days</Sub>
        </Tile>
      </div>

      <ChartCard title="Today's Breakdown" subtitle="All = Web + App, where the platform is recorded">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-4 font-medium">METRIC</th>
                <th className="py-2 pr-4 font-medium text-right">ALL</th>
                <th className="py-2 pr-4 font-medium text-right text-blue-600">WEB</th>
                <th className="py-2 pr-4 font-medium text-right text-primary-600">APP</th>
                <th className="py-2 pr-4 font-medium text-right">APP %</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.metric} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium text-gray-800">{r.metric}</td>
                  <td className="py-2 pr-4 text-right font-semibold">{formatIndian(r.all)}</td>
                  {/* A metric with no platform column says so, rather than
                      filing everything under web and reading as "the app
                      brings in nobody". */}
                  {r.web == null ? (
                    <td colSpan={3} className="py-2 pr-4 text-right text-xs text-gray-400 italic">
                      {r.note}
                    </td>
                  ) : (
                    <>
                      <td className="py-2 pr-4 text-right text-blue-600">{formatIndian(r.web)}</td>
                      <td className="py-2 pr-4 text-right text-primary-600">{formatIndian(r.app)}</td>
                      <td className="py-2 pr-4 text-right">{r.app_pct ?? 0}%</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <SectionHeader title="Live hourly sign ups" />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <ChartCard title="Today's Sign Ups — Hourly" subtitle="today against yesterday, IST">
            <ResponsiveContainer width="100%" height={340}>
              <ComposedChart data={hours}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
                <XAxis dataKey="hour" {...AXIS} interval={1} />
                <YAxis {...AXIS} />
                <Tooltip {...TOOLTIP_STYLE} />
                <Legend />
                <Bar dataKey="today" name="Today" fill={RPM.disbursals} radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="yesterday" name="Yesterday"
                      stroke="#9CA3AF" strokeDasharray="4 4" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="space-y-4">
          {[
            ["TODAY SIGN UPS", formatIndian(su.today), `Yesterday: ${formatIndian(su.yesterday)}`, "text-primary-600"],
            ["TODAY PROFILE SUBMITTED", formatIndian(pr.today), `Yesterday: ${formatIndian(pr.yesterday)}`, "text-blue-600"],
            ["TODAY FEES", formatIndian(fe.today), `Yesterday: ${formatIndian(fe.yesterday)}`, "text-amber-600"],
            ["TOTAL SIGN UPS", formatIndian(su.all_time), "All time registrations", "text-violet-600"],
          ].map(([label, value, sub, tone]) => (
            <div key={label} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <p className="text-[11px] font-semibold tracking-wide text-gray-500">{label}</p>
              <p className={`text-3xl font-bold mt-1 ${tone}`}>{value}</p>
              <p className="text-xs text-gray-500 mt-1">{sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
