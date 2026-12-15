import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  UserPlus,
  Users,
  FileCheck,
  IndianRupee,
  Banknote,
  TrendingUp,
  Calendar,
  BarChart3,
  Activity,
  RefreshCcw,
  RotateCcw,
  Ban,
  LayoutDashboard,
  MapPin,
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
  fmtPct,
} from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import {
  useOverviewKpis,
  useOverviewToday,
  useHourlySignups,
  useHourlyFees,
  usePlatformSummary,
} from "../api";
import { useKpiSummary } from "@/features/kpis/api";
import RegionTab from "../components/RegionTab";
import IntelPage from "@/features/intel/pages/IntelPage";
import { hasPermission, useAuth } from "@/features/auth/AuthContext";
import { useStickyDateRange } from "@/hooks/useStickyFilters";
import StickyFilterBar from "@/components/StickyFilterBar";
import useStickyOffset from "@/hooks/useStickyOffset";

// Local-date formatter. toISOString() would emit the UTC date, which in IST
// (UTC+5:30) is the *previous* day between 00:00 and 05:30 — that would make
// the Today/Yesterday presets select the wrong day every morning.
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const todayStr = toDateStr(new Date());
const yesterdayStr = toDateStr(new Date(Date.now() - 864e5));

/** "NN% repeat share" for a first-time / repeat pair, or undefined when both are 0. */
function repeatShare(first, repeat) {
  const total = (first ?? 0) + (repeat ?? 0);
  return total > 0 ? `${Math.round(((repeat ?? 0) / total) * 100)}% repeat share` : undefined;
}

/**
 * Overview ("/"): the live Today / hourly strip on top, then the Lending
 * Intelligence Executive overview (it replaced the old Dashboard's range
 * cards, monthly breakdown, sign-up tracker and pipeline, which the period
 * pages and the Executive overview now carry). Each half renders only for a
 * user holding its permission (dash.overview / dash.executive_overview).
 */
export default function OverviewPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const canLive = hasPermission(user, "dash.overview");
  const canExec = hasPermission(user, "dash.executive_overview");
  const regionTab = searchParams.get("tab") === "region";
  return (
    <div className="space-y-10">
      {canLive && <LiveToday />}
      {canExec && !(canLive && regionTab) && <IntelPage pageKey="overview" />}
    </div>
  );
}

function LiveToday() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { ref: stripRef, offsetStyle } = useStickyOffset();
  /* The range comes back in the URL when the user returns from a KPI page;
   * that link still wins. Otherwise the range is sticky — whatever was picked
   * on the last page visited — and `todayStr` is only the fresh-tab fallback.
   * Aliased to rangeFrom/rangeTo: this is the PICKER's value, which the live
   * strip below overrides with Today off the By Region tab. */
  const { dateFrom: rangeFrom, dateTo: rangeTo, setDateFrom, setDateTo } = useStickyDateRange(
    searchParams.get("from") || searchParams.get("date_from") || todayStr,
    searchParams.get("to") || searchParams.get("date_to") || todayStr,
  );

  // Dashboard tabs (?tab=region), kept in the URL so the tab is linkable and
  // survives Back.
  const tab = searchParams.get("tab") === "region" ? "region" : "overview";
  // The live strip is always Today; only By Region takes a date range.
  const dateFrom = tab === "region" ? rangeFrom : todayStr;
  const dateTo = tab === "region" ? rangeTo : todayStr;
  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    navigate({ search: next.toString() ? `?${next}` : "" }, { replace: true });
  };
  const setTab = (t) => {
    const next = new URLSearchParams(searchParams);
    if (t === "region") next.set("tab", "region");
    else { next.delete("tab"); next.delete("region"); }
    navigate({ search: next.toString() ? `?${next}` : "" }, { replace: true });
  };
  // By Region tab: "" = all regions (?region=Maharashtra)
  const regionFilter = searchParams.get("region") || "";

  // Every KPI card opens its detail page (/kpi/:kpi) for a date range:
  // by default the range picked above; fixed cards pass their own.
  // Cards are real links (<a href>): keyboard, middle-click and test friendly.
  const kpiHref = (kpi, from = dateFrom, to = dateTo) =>
    `/kpi/${kpi}?date_from=${from}&date_to=${to}`;
  const openKpi = (kpi, from, to) => navigate(kpiHref(kpi, from, to));
  const kpiLink = (kpi, from, to, id = kpi) => ({
    to: kpiHref(kpi, from, to),
    testId: `kpi-card-${id}`,
    title: "Open the detailed analysis",
  });

  const kpisQ = useOverviewKpis();
  const hourlyQ = useHourlySignups();
  const hourlyFeesQ = useHourlyFees();
  const todayQ = useOverviewToday();
  const breakdownQ = usePlatformSummary(dateFrom, dateTo);
  // Rejection rate for the selected range (KPI explorer summary; journeys started in the range).
  const rejQ = useKpiSummary({ date_from: dateFrom, date_to: dateTo });
  const rej = rejQ.data?.kpis?.find((k) => k.key === "rejection_rate");

  const kpis = kpisQ.data ?? {};
  const hourly = hourlyQ.data ?? [];
  const hourlyFees = hourlyFeesQ.data ?? [];
  const today = todayQ.data;
  const breakdown = breakdownQ.data;

  // The five live panels used to load as one batch, so the page still waits
  // for all of them and one Refresh reloads the whole set.
  const live = [kpisQ, hourlyQ, hourlyFeesQ, todayQ];
  const refreshLive = () => live.forEach((q) => q.refetch());
  const failed = live.find((q) => q.isError && !q.data);

  // No page-wide wait: the page renders at once and every card / chart shows
  // a skeleton until ITS query arrives (/today alone took 2-16 s and used to
  // hold the whole Dashboard). Full error page only when nothing loaded.
  if (failed && live.every((q) => q.isError && !q.data)) {
    return <ErrorState error={failed.error} onRetry={refreshLive} />;
  }

  const ytdFrom = `${new Date().getFullYear()}-01-01`;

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
    isToday || isYesterday
      ? !today
      : breakdownQ.isPending || breakdownQ.isPlaceholderData;
  const blurredValue = (value, formatter = formatNumber) =>
    valuesLoading ? (
      <span className="value-skeleton" aria-label="Loading value" />
    ) : (
      <span>{formatter(value ?? 0)}</span>
    );

  const NOT_RECORDED =
    "No platform is recorded for this metric — only payments carry one.";


  const BD_KPI = { signups: "signups", fees: "fees", disbursals: "disbursals", repayments: "repayments" };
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
    <div className="space-y-6" style={offsetStyle}>
      {/* Title + tabs pin as the top layer; the date band (By Region only)
          pins beneath them via --qm-sticky-offset. Full-bleed backdrop so
          content scrolls under an opaque band, not past floating text. */}
      <div
        ref={stripRef}
        className="sticky top-0 z-40 space-y-3
                   -mx-4 px-4 sm:-mx-6 sm:px-6 xl:-mx-8 xl:px-8 pt-2
                   bg-primary-50/95 supports-[backdrop-filter]:bg-primary-50/80 supports-[backdrop-filter]:backdrop-blur"
      >
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Overview</h1>
        <span className="text-xs text-gray-500">Live today · hourly</span>
        <LiveBadge lastUpdated={kpisQ.lastUpdated} onRefresh={refreshLive} />
      </div>

      <div role="tablist" aria-label="Dashboard view"
        className="flex gap-1 border-b border-gray-200">
        {[["overview", "Overview", LayoutDashboard], ["region", "By Region", MapPin]].map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} data-testid={`dashboard-tab-${key}`}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 -mb-px border-b-2 text-sm font-semibold transition-colors ${
              tab === key ? "border-primary-600 text-primary-700" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      </div>

      {/* Date range: By Region only (the live strip is always Today). */}
      {tab === "region" && (
        <StickyFilterBar>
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
            setDateFrom(todayStr.slice(0, 7) + "-01");   // local (IST) month, not UTC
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
        </StickyFilterBar>
      )}

      {tab === "region" ? (
        <RegionTab dateFrom={dateFrom} dateTo={dateTo} rangeLabel={isToday ? "Today" : rangeLabel}
          region={regionFilter} onRegion={(r) => setParam("region", r)} />
      ) : (
      <>
      {/* KPI cards follow the selected date range (except Ready for
          Disbursement, which is a current-state backlog). */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7 gap-3.5 xl:gap-4">
        <KPICard
          theme="blue"
          icon={UserPlus}
          eyebrow="Sign ups"
          {...kpiLink("signups")}
          label={`${periodLabel} Sign Ups`}
          value={blurredValue(selected.signups)}
          loading={valuesLoading}
          subtitle={isToday ? `Yesterday: ${formatNumber(today?.yesterday_signup_count || 0)}` : rangeLabel}
        />
        <KPICard
          theme="orange"
          icon={IndianRupee}
          eyebrow="Fees"
          {...kpiLink("fees")}
          label={`${periodLabel} Fees`}
          value={blurredValue(selected.fees)}
          loading={valuesLoading}
          subtitle={[
            isToday ? `Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)}` : rangeLabel,
            isToday
              ? `${fmtCompact(today?.today_fresh_fees_amt || 0)} | Yest: ${fmtCompact(today?.yesterday_fresh_fees_amt || 0)}`
              : null,
          ]}
        />
        <KPICard
          theme="blue"
          icon={Users}
          eyebrow="Fees Split"
          {...kpiLink("fees", undefined, undefined, "fees_split")}
          label="First-time / Repeat"
          value={<>{blurredValue(selected.feesFirst)} / {blurredValue(selected.feesRepeat)}</>}
          loading={valuesLoading}
          meta={<>Total: {blurredValue((selected.feesFirstAmt || 0) + (selected.feesRepeatAmt || 0), fmtCompact)}</>}
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)} | ₹${formatIndian(
                  (today?.yesterday_fresh_fees_amt ?? 0) + (today?.yesterday_repeat_fees_amt ?? 0),
                )}`
              : rangeLabel
          }
          badge={repeatShare(selected.feesFirst, selected.feesRepeat)}
        />
        <KPICard
          theme="brown"
          icon={Banknote}
          eyebrow="Disbursement"
          {...kpiLink("disbursals")}
          label="First-time / Repeat"
          value={blurredValue(selected.disbursals)}
          valueSuffix={<>({blurredValue(selected.disbursalsFirst)} / {blurredValue(selected.disbursalsRepeat)})</>}
          loading={valuesLoading}
          meta={
            <>Total: {blurredValue((selected.disbursalsFirstAmt ?? 0) + (selected.disbursalsRepeatAmt ?? 0), fmtCompact)}</>
          }
          subtitle={
            isToday
              ? `Yesterday: ${formatNumber(
                  (today?.yesterday_fresh_disb_count ?? 0) + (today?.yesterday_repeat_disb_count ?? 0),
                )} | ₹${formatIndian((today?.yesterday_fresh_disb_amt ?? 0) + (today?.yesterday_repeat_disb_amt ?? 0))}`
              : rangeLabel
          }
          badge={repeatShare(selected.disbursalsFirst, selected.disbursalsRepeat)}
        />
        <KPICard
          theme="navy"
          icon={RefreshCcw}
          eyebrow="Repayments"
          {...kpiLink("repayments")}
          label={`${periodLabel} Repayments`}
          value={blurredValue(selected.repayments)}
          loading={valuesLoading}
          subtitle={[
            isToday ? `Yesterday: ${formatNumber(today?.yesterday_repayments || 0)}` : rangeLabel,
            isToday
              ? `${fmtCompact(today?.today_repayments_amt || 0)} | Yest: ${fmtCompact(today?.yesterday_repayments_amt || 0)}`
              : null,
          ]}
        />
        {/* Point-in-time backlog: the same value regardless of the selected
            date range, so it always reads from the /today snapshot. */}
        <KPICard
          theme="sunset"
          icon={FileCheck}
          eyebrow="Ready for Disbursement"
          to="/disbursements"
          testId="kpi-card-ready_for_disbursement"
          title="Open the Disbursements page"
          label="Awaiting disbursement"
          value={blurredValue(today?.ready_for_disbursement_cnt)}
          loading={valuesLoading}
          subtitle={`${fmtCompact(today?.ready_for_disbursement_amt || 0)} queued to disburse`}
        />
        {/* Share of journeys started in the selected range that were rejected
            (lower is better). Opens the Rejection Rate KPI page. */}
        <KPICard
          theme="red"
          icon={Ban}
          eyebrow="Rejections"
          {...kpiLink("rejection_rate")}
          label={`${periodLabel} Rejection Rate`}
          value={rej?.value != null ? `${rej.value.toFixed(1)}%` : "—"}
          loading={rejQ.isPending || rejQ.isPlaceholderData}
          subtitle={[
            rej?.prev != null ? `Previous period: ${rej.prev.toFixed(1)}%` : null,
            isToday ? "Journeys started today" : rangeLabel,
          ]}
          badge={rej?.change_pp != null
            ? `${rej.change_pp > 0 ? "▲" : rej.change_pp < 0 ? "▼" : ""} ${Math.abs(rej.change_pp).toFixed(1)} pts`
            : undefined}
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
                    role="link"
                    tabIndex={0}
                    title={`Open ${row.label} details`}
                    onClick={() => openKpi(BD_KPI[row.key])}
                    onKeyDown={(e) => { if (e.key === "Enter") openKpi(BD_KPI[row.key]); }}
                    className={`cursor-pointer hover:bg-primary-50/60 focus:outline-none focus-visible:bg-primary-50 ${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}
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
                        <Link
                          to={kpiHref(BD_KPI[row.key])}
                          data-testid={`kpi-row-${BD_KPI[row.key]}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-gray-700 hover:text-primary-700 hover:underline underline-offset-2"
                        >
                          {row.label}
                        </Link>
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
            {!hourlyQ.data ? <div className="h-[400px] rounded-xl bg-gray-50 animate-pulse" aria-label="Loading chart" /> : (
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
            )}
          </ChartCard>
        </div>
        <div className="grid grid-cols-2 auto-rows-fr gap-3">
          <KPICard loading={!today}
            size="sm" theme="blue" icon={UserPlus} label="Today Sign Ups" {...kpiLink("signups", todayStr, todayStr, "signups-today")}
            value={formatNumber(today?.today_signup_count || 0)}
            subtitle={`Yesterday: ${formatNumber(today?.yesterday_signup_count || 0)}`}
          />
          <KPICard loading={!today}
            size="sm" theme="blue" icon={FileCheck} label="Today Profile Submitted" {...kpiLink("profiles", todayStr, todayStr, "profiles-today")}
            value={formatNumber(today?.today_kyc || 0)}
            subtitle={`Yesterday: ${formatNumber(today?.yesterday_kyc || 0)}`}
          />
          <KPICard loading={!today}
            size="sm" theme="orange" icon={IndianRupee} label="Today Fees" {...kpiLink("fees", todayStr, todayStr, "fees-today")}
            value={formatNumber(today?.today_fees_count || 0)}
            subtitle={`Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)}`}
          />
          <KPICard loading={!kpisQ.data}
            size="sm" theme="neutral" icon={Users} label="Total Sign Ups" {...kpiLink("signups", ytdFrom, todayStr, "signups-total")}
            value={formatNumber(kpis.total_signups)}
            subtitle="All time registrations"
          />
          <KPICard loading={!today}
            size="sm" theme="navy" icon={RefreshCcw} label="Today Repayments" {...kpiLink("repayments", todayStr, todayStr, "repayments-today")} className="col-span-2"
            value={formatNumber(today?.today_repayments || 0)}
            subtitle={`Yesterday: ${formatNumber(today?.yesterday_repayments || 0)}`}
          />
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
            {!hourlyFeesQ.data ? <div className="h-[400px] rounded-xl bg-gray-50 animate-pulse" aria-label="Loading chart" /> : (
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
            )}
          </ChartCard>
        </div>
        <div className="grid grid-cols-2 auto-rows-fr gap-3">
          <KPICard loading={!today}
            size="sm" theme="orange" icon={IndianRupee} label="Today Fees Paid" {...kpiLink("fees", todayStr, todayStr, "fees-paid-today")}
            value={formatNumber(today?.today_fees_count || 0)}
            subtitle={`Yesterday: ${formatNumber(today?.yesterday_fees_count || 0)}`}
          />
          <KPICard loading={!hourlyFeesQ.data}
            size="sm" theme="orange" icon={Banknote} label="Today Amount Collected" {...kpiLink("fee_amount", todayStr, todayStr, "fee_amount-today")}
            value={formatCurrency(hourlyFees.reduce((s, h) => s + (h.today_amt || 0), 0))}
            subtitle={`Yesterday: ${formatCurrency(hourlyFees.reduce((s, h) => s + (h.yesterday_amt || 0), 0))}`}
          />
          <KPICard loading={!kpisQ.data}
            size="sm" theme="neutral" icon={BarChart3} label="Total Fees Paid" {...kpiLink("fees", ytdFrom, todayStr, "fees-total")}
            value={formatNumber(kpis.total_fees)}
            subtitle={`${formatCurrency(kpis.total_fees_amt)} all time`}
          />
          <KPICard loading={!kpisQ.data}
            size="sm" theme="orange" icon={TrendingUp} label="Fee Rate" {...kpiLink("fee_conversion", ytdFrom, todayStr, "fee_conversion")}
            value={fmtPct(kpis.fee_rate)}
            subtitle="of profiles submitted"
          />
        </div>
      </div>

      </>
      )}
    </div>
  );
}
