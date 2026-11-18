import { useState } from "react";
import {
  UserPlus,
  Users,
  FileCheck,
  IndianRupee,
  Banknote,
  TrendingUp,
  Calendar,
  CalendarDays,
  BarChart3,
  TableProperties,
  Activity,
  RefreshCcw,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  formatNumber,
  formatIndian,
  formatCurrency,
  fmtCompact,
  fmtMonth,
  fmtPct,
} from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import TimeCard from "@/components/TimeCard";
import SectionHeader from "@/components/SectionHeader";
import MonthCard from "@/components/MonthCard";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import {
  useOverviewKpis,
  useOverviewToday,
  useOverviewMonthly,
  useHourlySignups,
  useHourlyFees,
  usePlatformSummary,
} from "../api";

// Local-date formatter. toISOString() would emit the UTC date, which in IST
// (UTC+5:30) is the *previous* day between 00:00 and 05:30 — that would make
// the Today/Yesterday presets select the wrong day every morning.
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));

export default function OverviewPage() {
  const [chartView, setChartView] = useState("chart");
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);

  const kpisQ = useOverviewKpis();
  const hourlyQ = useHourlySignups();
  const hourlyFeesQ = useHourlyFees();
  const todayQ = useOverviewToday();
  const monthlyQ = useOverviewMonthly();
  const breakdownQ = usePlatformSummary(dateFrom, dateTo);

  const kpis = kpisQ.data;
  const hourly = hourlyQ.data ?? [];
  const hourlyFees = hourlyFeesQ.data ?? [];
  const today = todayQ.data;
  const monthly = monthlyQ.data;
  const breakdown = breakdownQ.data;

  // The five live panels used to load as one batch, so the page still waits
  // for all of them and one Refresh reloads the whole set.
  const live = [kpisQ, hourlyQ, hourlyFeesQ, todayQ, monthlyQ];
  const refreshLive = () => live.forEach((q) => q.refetch());
  const failed = live.find((q) => q.isError && !q.data);

  if (live.some((q) => q.isPending)) return <LoadingSpinner />;
  if (failed) return <ErrorState error={failed.error} onRetry={refreshLive} />;

  const currentMonth = new Date().toISOString().slice(0, 7);
  const currentYear = new Date().getFullYear().toString();

  // Compute MTD/YTD from monthly signups data
  const mtdSignups =
    monthly?.signups?.find((d) => d.month === currentMonth)?.cnt || 0;
  const mtdKyc = monthly?.kyc?.find((d) => d.month === currentMonth)?.cnt || 0;
  const mtdFees =
    monthly?.fees?.find((d) => d.month === currentMonth)?.cnt || 0;
  const avgSignupsPerDay = Math.round(mtdSignups / new Date().getDate());

  const ytdSignups =
    monthly?.signups
      ?.filter((d) => d.month.startsWith(currentYear))
      .reduce((s, d) => s + d.cnt, 0) || 0;
  const ytdKyc =
    monthly?.kyc
      ?.filter((d) => d.month.startsWith(currentYear))
      .reduce((s, d) => s + d.cnt, 0) || 0;

  // Previous month for comparison
  const prevMonth = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const prevMonthSignups =
    monthly?.signups?.find((d) => d.month === prevMonth)?.cnt || 0;
  const momGrowth =
    prevMonthSignups > 0
      ? ((mtdSignups - prevMonthSignups) / prevMonthSignups) * 100
      : 0;

  const isToday = dateFrom === todayStr && dateTo === todayStr;
  const isYesterday = dateFrom === yesterdayStr && dateTo === yesterdayStr;
  const periodLabel = isToday
    ? "Today"
    : isYesterday
      ? "Yesterday"
      : "Selected";
  const rangeLabel =
    dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;

  // Today/Yesterday read from the /today snapshot; any other range reads from
  // the platform-summary breakdown. Card values go through `selected` so the
  // markup below never has to branch on the period.
  const selectedSnapshot = isYesterday
    ? {
        signups: today?.yesterday_signup_count,
        fees: today?.yesterday_fees_count,
        feesFirst: today?.yesterday_fresh_fees_count,
        feesRepeat: today?.yesterday_repeat_fees_count,
        feesFirstAmt: today?.yesterday_fresh_fees_amt,
        feesRepeatAmt: today?.yesterday_repeat_fees_amt,
        disbursals: today?.yesterday_disb_count,
        disbursalsFirst: today?.yesterday_fresh_disb_count,
        disbursalsRepeat: today?.yesterday_repeat_disb_count,
        disbursalsFirstAmt: today?.yesterday_fresh_disb_amt,
        disbursalsRepeatAmt: today?.yesterday_repeat_disb_amt,
        repayments: today?.yesterday_repayments,
        repaymentsAmt: today?.yesterday_repayments_amt,
      }
    : {
        signups: today?.today_signup_count,
        fees: today?.today_fees_count,
        feesFirst: today?.today_fresh_fees_count,
        feesRepeat: today?.today_repeat_fees_count,
        feesFirstAmt: today?.today_fresh_fees_amt,
        feesRepeatAmt: today?.today_repeat_fees_amt,
        disbursals: today?.today_disb_count,
        disbursalsFirst: today?.today_fresh_disb_count,
        disbursalsRepeat: today?.today_repeat_disb_count,
        disbursalsFirstAmt: today?.today_fresh_disb_amt,
        disbursalsRepeatAmt: today?.today_repeat_disb_amt,
        repayments: today?.today_repayments,
        repaymentsAmt: today?.today_repayments_amt,
      };

  const selected = isToday || isYesterday
    ? selectedSnapshot
    : {
        signups: breakdown?.signups?.all,
        fees: breakdown?.fees?.all,
        feesFirst: breakdown?.fees_first?.all,
        feesRepeat: breakdown?.fees_repeat?.all,
        feesFirstAmt: breakdown?.fees_first_amt?.all,
        feesRepeatAmt: breakdown?.fees_repeat_amt?.all,
        disbursals: breakdown?.disbursals?.all,
        disbursalsFirst: breakdown?.disbursals_first?.all,
        disbursalsRepeat: breakdown?.disbursals_repeat?.all,
        disbursalsFirstAmt: breakdown?.disbursals_first_amt?.all,
        disbursalsRepeatAmt: breakdown?.disbursals_repeat_amt?.all,
        repayments: breakdown?.repayments?.all,
      };
  // keepPreviousData keeps the prior range's numbers on screen while the new
  // range loads (isPlaceholderData); show a skeleton instead of stale values.
  const valuesLoading =
    !isToday &&
    !isYesterday &&
    (breakdownQ.isPending || breakdownQ.isPlaceholderData);
  const blurredValue = (value, formatter = formatNumber) =>
    valuesLoading ? (
      <span className="value-skeleton" aria-label="Loading value" />
    ) : (
      <span>{formatter(value ?? 0)}</span>
    );

  const NOT_RECORDED =
    "No platform is recorded for this metric — only payments carry one.";


  const BD_ROWS = [
    {
      label: "Sign Ups",
      key: "signups",
      color: "#00457F",
      bg: "#EDF5FA",
      icon: UserPlus,
    },
    {
      label: "Fees Paid",
      key: "fees",
      color: "#C24D05",
      bg: "#FFF3DE",
      icon: IndianRupee,
    },
    {
      label: "Disbursals",
      key: "disbursals",
      color: "#9A3D08",
      bg: "#FDE8D7",
      icon: Banknote,
    },
    {
      label: "Repayments",
      key: "repayments",
      color: "#003663",
      bg: "#E3EAF2",
      icon: RefreshCcw,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Overview</h1>
        <LiveBadge lastUpdated={kpisQ.lastUpdated} onRefresh={refreshLive} />
      </div>

      {/* Date Range Filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">From</span>
          <input
            type="date"
            value={dateFrom}
            max={dateTo}
            onChange={(e) => setDateFrom(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer"
          />
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">To</span>
          <input
            type="date"
            value={dateTo}
            min={dateFrom}
            max={todayStr}
            onChange={(e) => setDateTo(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer"
          />
        </div>
        <button
          onClick={() => {
            setDateFrom(todayStr);
            setDateTo(todayStr);
          }}
          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
            isToday
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          Today
        </button>
        <button
          onClick={() => {
            setDateFrom(yesterdayStr);
            setDateTo(yesterdayStr);
          }}
          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
            isYesterday
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          Yesterday
        </button>
        <button
          onClick={() => {
            const d = new Date();
            d.setDate(d.getDate() - 6);
            setDateFrom(toDateStr(d));
            setDateTo(todayStr);
          }}
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
        >
          Last 7 Days
        </button>
        <button
          onClick={() => {
            const d = new Date();
            d.setDate(d.getDate() - 29);
            setDateFrom(toDateStr(d));
            setDateTo(todayStr);
          }}
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
        >
          Last 30 Days
        </button>
        <button
          onClick={() => {
            setDateFrom(new Date().toISOString().slice(0, 7) + "-01");
            setDateTo(todayStr);
          }}
          className="px-3 py-2 rounded-xl text-xs font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
        >
          MTD
        </button>
        <button
          onClick={() => {
            setDateFrom(todayStr);
            setDateTo(todayStr);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        {!isToday && (
          <span className="text-xs text-primary-600 font-medium bg-primary-50 px-3 py-1.5 rounded-lg">
            Showing: {rangeLabel}
          </span>
        )}
      </div>

      {/* KPI cards follow the selected date range (except Ready for
          Disbursement, which is a current-state backlog). */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 xl:gap-4">
        <ProductCard
          title={`${periodLabel} Sign Ups`}
          heading="Sign ups"
          value={blurredValue(selected.signups)}
          loading={valuesLoading}
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber(today?.yesterday_signup_count || 0)}`
              : rangeLabel
          }
          bgColor="#EDF5FA"
          iconColor="#00457F"
          icon={UserPlus}
        />
        <ProductCard
          title={`${periodLabel} Fees`}
          heading="Fees"
          value={blurredValue(selected.fees)}
          loading={valuesLoading}
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)}`
              : rangeLabel
          }
          subtitle2={
            isToday
              ? `${fmtCompact(today?.today_fresh_fees_amt || 0)} | Yest: ${fmtCompact(today?.yesterday_fresh_fees_amt || 0)}`
              : undefined
          }
          bgColor="#FFF3DE"
          iconColor="#C24D05"
          icon={IndianRupee}
        />
          <ProductCard
            heading="Fees Split"
            title="First-time / Repeat"
            loading={valuesLoading}
            value={
              <>
                {blurredValue(selected.feesFirst)} / {blurredValue(selected.feesRepeat)}
              </>
            }
            subtitle={
              isToday
                ? `Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)} | ₹${formatIndian(
                    (today?.yesterday_fresh_fees_amt ?? 0) +
                      (today?.yesterday_repeat_fees_amt ?? 0),
                  )}`
                : rangeLabel
            }
            subtitle4={
              <>
                {blurredValue(
                  (selected.feesFirstAmt || 0) + (selected.feesRepeatAmt || 0),
                  fmtCompact,
                )}
              </>
            }
            subtitle3={
              (selected.feesRepeat ?? 0) + (selected.feesFirst ?? 0) >
              0
                ? `${Math.round(
                    ((selected.feesRepeat ?? 0) /
                      ((selected.feesFirst ?? 0) +
                        (selected.feesRepeat ?? 0))) *
                      100,
                  )}% repeat share`
                : undefined
            }
            bgColor="#DCEBF8"
            iconColor="#00457F"
            icon={Users}
          />
        <ProductCard
          title="First-time / Repeat"
          heading="Disbursement"
          value={blurredValue(selected.disbursals)}
          loading={valuesLoading}
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber((today?.yesterday_fresh_disb_count ?? 0) + (today?.yesterday_repeat_disb_count ?? 0))} | ₹${formatIndian(
                  (today?.yesterday_fresh_disb_amt ?? 0) +
                    (today?.yesterday_repeat_disb_amt ?? 0),
                )}`
              : rangeLabel
          }
          subtitle5={
            <>
              ({blurredValue(selected.disbursalsFirst)} / {blurredValue(selected.disbursalsRepeat)})
            </>
          }
          subtitle4={
            <>
              {blurredValue(
                (selected.disbursalsFirstAmt ?? 0) +
                  (selected.disbursalsRepeatAmt ?? 0),
                fmtCompact,
              )}
            </>
          }
          subtitle3={
            (selected.disbursalsRepeat ?? 0) +
              (selected.disbursalsFirst ?? 0) >
            0
              ? `${Math.round(
                  ((selected.disbursalsRepeat ?? 0) /
                    ((selected.disbursalsFirst ?? 0) +
                      (selected.disbursalsRepeat ?? 0))) *
                    100,
                )}% repeat share`
              : undefined
          }
          bgColor="#FDE8D7"
          iconColor="#9A3D08"
          icon={Banknote}
        />
        <ProductCard
          title={`${periodLabel} Repayments`}
          heading="Repayments"
          value={blurredValue(selected.repayments)}
          loading={valuesLoading}
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber(today?.yesterday_repayments || 0)}`
              : rangeLabel
          }
          subtitle2={
            isToday
              ? `${fmtCompact(today?.today_repayments_amt || 0)} | Yest: ${fmtCompact(today?.yesterday_repayments_amt || 0)}`
              : undefined
          }
          bgColor="#E3EAF2"
          iconColor="#003663"
          icon={RefreshCcw}
        />
        {/* Point-in-time backlog: the same value regardless of the selected
            date range, so it always reads from the /today snapshot. */}
        <ProductCard
          title="Awaiting disbursement"
          heading="Ready for Disbursement"
          value={blurredValue(today?.ready_for_disbursement_cnt)}
          loading={valuesLoading}
          subtitle={`${fmtCompact(today?.ready_for_disbursement_amt || 0)} queued to disburse`}
          bgColor="#FDE8D7"
          iconColor="#EC6206"
          icon={FileCheck}
        />
      </div>

      {/* Platform Breakdown Table — single query, All = Web + App guaranteed */}
      {/* test  */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold text-gray-700">
              {isToday ? "Today's Breakdown" : `Breakdown: ${rangeLabel}`}
            </span>
            <span className="ml-2 text-xs text-gray-400">
              All = Web + App, where platform is recorded
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide w-40">
                  Metric
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  All
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-primary-600 uppercase tracking-wide">
                  Web
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-accent-600 uppercase tracking-wide">
                  App
                </th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                  App %
                </th>
              </tr>
            </thead>
            <tbody>
              {BD_ROWS.map((row, i) => {
                const d = breakdown?.[row.key];
                // `tracked` is false for metrics with no platform column in the
                // schema (sign-ups, disbursals). Those show a total only — a 0
                // in Web/App would read as a measurement we haven't made.
                const tracked = d?.tracked === true;
                const denom = tracked ? d.all - (d.unknown || 0) : 0;
                const appPct =
                  denom > 0 ? ((d.app / denom) * 100).toFixed(1) : "—";
                return (
                  <tr
                    key={row.key}
                    className={i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center"
                          style={{ background: row.bg }}
                        >
                          <row.icon
                            className="w-3.5 h-3.5"
                            style={{ color: row.color }}
                          />
                        </div>
                        <span className="font-medium text-gray-700">
                          {row.label}
                        </span>
                      </div>
                    </td>
                    <td className="text-right px-5 py-3 font-bold text-gray-900">
                      {d ? blurredValue(d.all) : "—"}
                    </td>
                    <td
                      className="text-right px-5 py-3 font-semibold text-primary-700"
                      title={tracked ? undefined : NOT_RECORDED}
                    >
                      {tracked ? blurredValue(d.web) : "—"}
                    </td>
                    <td
                      className="text-right px-5 py-3 font-semibold text-accent-700"
                      title={tracked ? undefined : NOT_RECORDED}
                    >
                      {tracked ? blurredValue(d.app) : "—"}
                    </td>
                    <td className="text-right px-5 py-3 text-gray-400 text-xs">
                      {tracked && denom > 0
                        ? blurredValue(`${appPct}%`, (value) => value)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-2.5 border-t border-gray-100 text-xs text-gray-400">
          "—" means no platform is recorded for that metric — disbursements
          carry no platform field.
          {BD_ROWS.some((r) => (breakdown?.[r.key]?.unknown || 0) > 0) &&
            " Rows with no platform value are excluded from App %."}
        </div>
      </div>

      {/* Live Hourly Sign Ups */}
      <SectionHeader icon={Activity} title="Live Hourly Sign Ups" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ChartCard
            title="Today's Sign Ups — Hourly"
            subtitle={`Live data • Today vs Yesterday • ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`}
          >
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart
                data={Array.from({ length: 24 }, (_, i) => {
                  const h = hourly.find((r) => r.hour === i);
                  return {
                    hour: i,
                    label: `${i.toString().padStart(2, "0")}:00`,
                    today: h?.today || 0,
                    yesterday: h?.yesterday || 0,
                  };
                })}
              >
                <defs>
                  <linearGradient
                    id="barGradHourly"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#7FB8EA" />
                    <stop offset="100%" stopColor="#2F8EE0" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                />
                <YAxis
                  tickFormatter={(v) => formatIndian(v)}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  {...TOOLTIP_STYLE}
                  formatter={(v, name) => [
                    formatNumber(v),
                    name === "today" ? "Today" : "Yesterday",
                  ]}
                  labelFormatter={(l) => `${l} IST`}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(v) => (v === "today" ? "Today" : "Yesterday")}
                />
                <Bar
                  dataKey="today"
                  name="today"
                  fill="url(#barGradHourly)"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  dataKey="yesterday"
                  name="yesterday"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
        <div className="space-y-3">
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Sign Ups
            </p>
            <p className="text-2xl font-extrabold text-primary-700 mt-1">
              {formatNumber(today?.today_signup_count || 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday: {formatNumber(today?.yesterday_signup_count || 0)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Profile Submitted
            </p>
            <p className="text-2xl font-extrabold text-primary-700 mt-1">
              {formatNumber(today?.today_kyc || 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday: {formatNumber(today?.yesterday_kyc || 0)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Fees
            </p>
            <p className="text-2xl font-extrabold text-accent-700 mt-1">
              {formatNumber(today?.today_fees_count || 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday: {formatNumber(today?.yesterday_fees_count || 0)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Total Sign Ups
            </p>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">
              {formatNumber(kpis.total_signups)}
            </p>
            <p className="text-xs text-gray-400 mt-1">All time registrations</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Repayments
            </p>
            <p className="text-2xl font-extrabold text-primary-800 mt-1">
              {formatNumber(today?.today_repayments || 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday: {formatNumber(today?.yesterday_repayments || 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Live Hourly Fee Collection */}
      <SectionHeader icon={IndianRupee} title="Live Hourly Fee Collection" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ChartCard
            title="Today's Fee Payments — Hourly"
            subtitle={`Live data • Today vs Yesterday • ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`}
          >
            <ResponsiveContainer width="100%" height={400}>
              <ComposedChart
                data={Array.from({ length: 24 }, (_, i) => {
                  const h = hourlyFees.find((r) => r.hour === i);
                  return {
                    hour: i,
                    label: `${i.toString().padStart(2, "0")}:00`,
                    today: h?.today || 0,
                    yesterday: h?.yesterday || 0,
                  };
                })}
              >
                <defs>
                  <linearGradient id="barGradFees" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFA723" />
                    <stop offset="100%" stopColor="#EC6206" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                />
                <YAxis
                  tickFormatter={(v) => formatIndian(v)}
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  {...TOOLTIP_STYLE}
                  formatter={(v, name) => [
                    formatNumber(v),
                    name === "today" ? "Today" : "Yesterday",
                  ]}
                  labelFormatter={(l) => `${l} IST`}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                  formatter={(v) => (v === "today" ? "Today" : "Yesterday")}
                />
                <Bar
                  dataKey="today"
                  name="today"
                  fill="url(#barGradFees)"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  dataKey="yesterday"
                  name="yesterday"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
        <div className="space-y-3">
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Fees Paid
            </p>
            <p className="text-2xl font-extrabold text-accent-700 mt-1">
              {formatNumber(today?.today_fees_count || 0)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday: {formatNumber(today?.yesterday_fees_count || 0)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Today Amount Collected
            </p>
            <p className="text-2xl font-extrabold text-accent-700 mt-1">
              {formatCurrency(
                hourlyFees.reduce((s, h) => s + (h.today_amt || 0), 0),
              )}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Yesterday:{" "}
              {formatCurrency(
                hourlyFees.reduce((s, h) => s + (h.yesterday_amt || 0), 0),
              )}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Total Fees Paid
            </p>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">
              {formatNumber(kpis.total_fees)}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {formatCurrency(kpis.total_fees_amt)} all time
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
              Fee Rate
            </p>
            <p className="text-2xl font-extrabold text-accent-700 mt-1">
              {fmtPct(kpis.fee_rate)}
            </p>
            <p className="text-xs text-gray-400 mt-1">of profiles submitted</p>
          </div>
        </div>
      </div>

      {/* All-Time Product Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ProductCard
          title="Sign Ups"
          value={formatNumber(kpis.total_signups)}
          subtitle="Total user registrations"
          bgColor="#EDF5FA"
          iconColor="#00457F"
          icon={UserPlus}
        />
        <ProductCard
          title="Profile Submitted"
          value={formatNumber(kpis.total_kyc)}
          subtitle={`${kpis.kyc_rate}% conversion rate`}
          bgColor="#DCEBF8"
          iconColor="#1A70BE"
          icon={FileCheck}
        />
        <ProductCard
          title="Fees Paid"
          value={formatNumber(kpis.total_fees)}
          subtitle={`${formatCurrency(kpis.total_fees_amt)} collected`}
          bgColor="#FFF3DE"
          iconColor="#C24D05"
          icon={IndianRupee}
        />
        <ProductCard
          title="Disbursed"
          value={formatNumber(kpis.total_disb)}
          subtitle={`${formatCurrency(kpis.total_disb_amt)} disbursed`}
          bgColor="#FDE8D7"
          iconColor="#9A3D08"
          icon={Banknote}
        />
      </div>

      {/* Today / MTD / YTD — Sign Ups focused */}
      <SectionHeader icon={Calendar} title="Sign Up Tracker" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <TimeCard
          label="Today"
          period={new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
          amount={formatNumber(today?.today_signup_count || 0)}
          stats={[
            {
              value: formatNumber(today?.today_kyc || 0),
              label: "Profile Submitted today",
            },
            {
              value: formatNumber(today?.yesterday_signup_count || 0),
              label: "yesterday",
            },
          ]}
          colorScheme="navy"
        />
        <TimeCard
          label="MTD"
          period={fmtMonth(currentMonth)}
          amount={formatNumber(mtdSignups)}
          stats={[
            { value: formatNumber(mtdKyc), label: "Profile Submitted" },
            { value: formatNumber(avgSignupsPerDay), label: "avg/day" },
          ]}
          colorScheme="blue"
        />
        <TimeCard
          label="YTD"
          period={currentYear}
          amount={formatNumber(ytdSignups)}
          stats={[
            { value: formatNumber(ytdKyc), label: "Profile Submitted" },
            {
              value: `${momGrowth >= 0 ? "+" : ""}${momGrowth.toFixed(1)}%`,
              label: "MoM growth",
            },
          ]}
          colorScheme="orange"
        />
      </div>

      {/* Monthly Breakdown — Sign Ups + KYC */}
      <SectionHeader icon={CalendarDays} title="Monthly Breakdown" />
      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={() => setChartView("chart")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            chartView === "chart"
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" /> Chart
        </button>
        <button
          onClick={() => setChartView("cards")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            chartView === "cards"
              ? "bg-primary-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          <TableProperties className="w-3.5 h-3.5" /> Cards
        </button>
      </div>

      {chartView === "chart" ? (
        <ChartCard
          title="Monthly Sign Ups & Profile Submitted"
          subtitle="Sign ups (bars) vs profiles submitted (line)"
        >
          <ResponsiveContainer width="100%" height={360}>
            <ComposedChart
              data={
                monthly?.signups?.map((s) => {
                  const kyc = monthly?.kyc?.find((k) => k.month === s.month);
                  return { month: s.month, signups: s.cnt, kyc: kyc?.cnt || 0 };
                }) || []
              }
            >
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7FB8EA" />
                  <stop offset="100%" stopColor="#2F8EE0" />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#f1f5f9"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tickFormatter={fmtMonth}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                tickFormatter={(v) => formatIndian(v)}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tickFormatter={(v) => formatIndian(v)}
                tick={{ fontSize: 11, fill: "#00457F" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(v, name) => [formatNumber(v), name]}
                labelFormatter={fmtMonth}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                yAxisId="left"
                dataKey="signups"
                name="Sign Ups"
                fill="url(#barGrad)"
                radius={[6, 6, 0, 0]}
              />
              <Line
                yAxisId="right"
                dataKey="kyc"
                name="Profile Submitted"
                stroke="#00457F"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#00457F" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {(monthly?.signups || [])
            .slice()
            .reverse()
            .map((d) => (
              <MonthCard
                key={d.month}
                month={d.month}
                amount={formatIndian(d.cnt)}
                count={monthly?.kyc?.find((k) => k.month === d.month)?.cnt || 0}
                label="Profile Submitted"
                isCurrent={d.month === currentMonth}
              />
            ))}
        </div>
      )}

      {/* Conversion Pipeline */}
      <SectionHeader icon={TrendingUp} title="Conversion Pipeline" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: "Sign Ups",
            count: kpis.total_signups,
            color: "#1A70BE",
            bg: "#EDF5FA",
          },
          {
            label: "Profile Submitted",
            count: kpis.total_kyc,
            color: "#00457F",
            bg: "#DCEBF8",
            rate: kpis.kyc_rate,
          },
          {
            label: "Fee Paid",
            count: kpis.total_fees,
            color: "#C24D05",
            bg: "#FFF3DE",
            rate: kpis.fee_rate,
          },
          {
            label: "Disbursed",
            count: kpis.total_disb,
            color: "#9A3D08",
            bg: "#FDE8D7",
            rate: kpis.disb_rate,
          },
        ].map((stage) => (
          <div
            key={stage.label}
            className="rounded-xl p-4"
            style={{ background: stage.bg }}
          >
            <p
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: stage.color }}
            >
              {stage.label}
            </p>
            <p
              className="text-2xl font-bold mt-1"
              style={{ color: stage.color }}
            >
              {formatNumber(stage.count)}
            </p>
            {stage.rate != null && (
              <>
                <div className="mt-2 h-1 rounded-full bg-black/5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(stage.rate, 100)}%`,
                      background: stage.color,
                    }}
                  />
                </div>
                <p
                  className="text-[11px] mt-1 opacity-60"
                  style={{ color: stage.color }}
                >
                  {stage.rate}% conversion
                </p>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
