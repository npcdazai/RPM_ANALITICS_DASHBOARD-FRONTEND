import { useMemo, useState } from "react";
import {
  Calendar, RotateCcw, TableProperties, Users, CheckCheck, Eye, MousePointerClick, Percent, Receipt, Wallet, XCircle,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend,
} from "recharts";
import { formatNumber, formatCurrency, fmtPct, fmtDate } from "@/lib/format";
import SectionHeader from "@/components/SectionHeader";
import KPICard from "@/components/common/KPICard";
import ChartCard from "@/components/ChartCard";
import DataTable from "@/components/DataTable";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import LiveBadge from "@/components/LiveBadge";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { campaignListParams, useCampaignSummary } from "@/features/analytics/api";
import PagedDataTable from "@/components/table/PagedDataTable";
import { useStickyDateRange } from "@/hooks/useStickyFilters";
import StickyFilterBar from "@/components/StickyFilterBar";

// IST-safe local-date formatter (toISOString() would emit the UTC date).
const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayStr = toDateStr(new Date());
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
};
const monthStartStr = () => {
  const d = new Date();
  return toDateStr(new Date(d.getFullYear(), d.getMonth(), 1));
};
const DATE_PRESETS = [
  { label: "Today",        range: () => [todayStr, todayStr] },
  { label: "Yesterday",    range: () => [daysAgo(1), daysAgo(1)] },
  { label: "Last 7 Days",  range: () => [daysAgo(6), todayStr] },
  { label: "Last 30 Days", range: () => [daysAgo(29), todayStr] },
  { label: "MTD",          range: () => [monthStartStr(), todayStr] },
  { label: "All Time",     range: () => ["", ""] },
];

const ENTITIES = ["QCY", "Quick.Money P&L"];
const SEGMENT_LABELS = {
  acquisition: "Acquisition · not signed up",
  signup_af_not_paid: "Signed up · AF not paid",
  af_paid_not_disbursed: "AF paid · not disbursed",
  other: "Other",
};

const rupee2 = (v) => `₹${Number(v || 0).toFixed(2)}`;
const rupee3 = (v) => `₹${Number(v || 0).toFixed(3)}`;

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
        active
          ? "bg-primary-700 text-white shadow-sm"
          : "bg-white text-primary-700 border border-primary-100 hover:bg-primary-50"
      }`}
    >
      {children}
    </button>
  );
}

/*
 * Funnel steps in QuickMoney colours: navy → blue for the reach steps, and the
 * brand orange for Clicked — the step that actually converts.
 */
const STEP_TONES = {
  navy:   { badge: "bg-primary-700", bar: "from-primary-500 to-primary-700", value: "text-primary-900" },
  blue:   { badge: "bg-primary-600", bar: "from-primary-400 to-primary-600", value: "text-primary-900" },
  sky:    { badge: "bg-primary-500", bar: "from-primary-300 to-primary-500", value: "text-primary-900" },
  orange: { badge: "bg-accent-600",  bar: "from-accent-400 to-accent-600",   value: "text-accent-700" },
};

/** One step of the funnel strip: icon, big number, progress bar, ratio line. */
function FunnelStep({ label, icon: Icon, tone = "navy", value, pct, note, detail }) {
  const t = STEP_TONES[tone];
  return (
    <div className={`p-5 flex flex-col gap-2 min-w-0 ${tone === "orange" ? "bg-accent-50/60" : ""}`}>
      <div className="flex items-center gap-2">
        <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${t.badge} shadow-sm`}>
          <Icon className="w-3.5 h-3.5 text-white" />
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-700/80">{label}</span>
      </div>
      <span className={`text-[26px] font-extrabold tracking-tight tabular-nums ${t.value}`}>{value}</span>
      <div className="h-1.5 rounded-full bg-primary-100 overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${t.bar}`}
          style={{ width: `${Math.min(Math.max(pct || 0, 2), 100)}%` }}
        />
      </div>
      <span className="text-xs font-medium text-primary-800/80">{note}</span>
      {detail && <span className="text-[11px] text-primary-700/50">{detail}</span>}
    </div>
  );
}

/** Metric tile: the shared KPI card; `accent` / `danger` pick its theme. */
function Metric({ label, value, note, icon, accent = "primary", danger = false }) {
  const theme = danger ? "red" : accent === "accent" ? "orange" : "blue";
  return <KPICard icon={icon} theme={theme} label={label} value={value} subtitle={note} />;
}

export default function CampaignPage() {
  // Campaigns are judged day by day, so open on Today.
  /* Sticky: the range carries over from whatever page the user came
   * from; todayStr/todayStr is only the fallback for a fresh tab. */
  const { dateFrom, dateTo, setDateFrom, setDateTo } =
    useStickyDateRange(todayStr, todayStr);
  const [entity, setEntity] = useState("");
  const [segment, setSegment] = useState("");

  const summary = useCampaignSummary({ dateFrom, dateTo, entity, segment });
  const data = summary.data;
  const listParams = useMemo(
    () => campaignListParams({ dateFrom, dateTo, entity, segment }),
    [dateFrom, dateTo, entity, segment],
  );
  const [listTotal, setListTotal] = useState(null);

  const rangeLabel =
    !dateFrom || !dateTo ? "All Time"
      : dateFrom === dateTo ? dateFrom : `${dateFrom} to ${dateTo}`;

  if (summary.isPending && !data) return <LoadingSpinner />;
  if (summary.isError && !data) return <ErrorState error={summary.error} onRetry={summary.refetch} />;

  const t = data.totals;
  const meta = data.meta;
  const segments = data.segments || [];
  const daily = data.daily || [];
  const multiDay = daily.length > 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Campaign Analysis</h1>
          <p className="text-xs text-gray-500 mt-1">
            Quick.Money WhatsApp campaigns · stats synced{" "}
            <span className="font-mono text-gray-700">{meta.last_synced || "—"}</span> IST
            {meta.latest_campaign_date && (
              <> · latest campaign <span className="font-mono text-gray-700">{meta.latest_campaign_date}</span></>
            )}
          </p>
        </div>
        <LiveBadge lastUpdated={summary.lastUpdated} onRefresh={summary.refetch} />
      </div>

      {/* Date range */}
      <StickyFilterBar>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">From</span>
          <input type="date" value={dateFrom} max={dateTo || todayStr}
            onChange={(e) => setDateFrom(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm">
          <Calendar className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-medium">To</span>
          <input type="date" value={dateTo} min={dateFrom} max={todayStr}
            onChange={(e) => setDateTo(e.target.value)}
            className="text-sm font-semibold text-gray-700 border-none outline-none bg-transparent cursor-pointer" />
        </div>
        {DATE_PRESETS.map((p) => {
          const [from, to] = p.range();
          const active = dateFrom === from && dateTo === to;
          return (
            <button
              key={p.label}
              onClick={() => { setDateFrom(from); setDateTo(to); }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                active ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {p.label}
            </button>
          );
        })}
        <button
          onClick={() => { setDateFrom(todayStr); setDateTo(todayStr); setEntity(""); setSegment(""); }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 transition-colors border border-red-200"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <span className="text-xs text-primary-600 font-medium bg-primary-50 px-3 py-1.5 rounded-lg">Showing: {rangeLabel}</span>
        {summary.isFetching && <span className="text-xs text-gray-400">Refreshing…</span>}
      </div>
      </StickyFilterBar>

      {/* Entity + segment chips */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-16 text-[11px] font-semibold uppercase tracking-wider text-primary-700/60">Entity</span>
          <Chip active={!entity} onClick={() => setEntity("")}>All</Chip>
          {ENTITIES.map((e) => (
            <Chip key={e} active={entity === e} onClick={() => setEntity(e)}>{e}</Chip>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-16 text-[11px] font-semibold uppercase tracking-wider text-primary-700/60">Segment</span>
          <Chip active={!segment} onClick={() => setSegment("")}>All</Chip>
          {Object.entries(SEGMENT_LABELS).map(([key, label]) => {
            const s = segments.find((x) => x.key === key);
            if (!s && segment !== key) return null;
            return (
              <Chip key={key} active={segment === key} onClick={() => setSegment(key)}>
                {label}{s ? ` (${s.campaigns})` : ""}
              </Chip>
            );
          })}
        </div>
      </div>

      {/* Funnel strip */}
      <div className="card overflow-hidden p-0">
        <div className="h-1 bg-gradient-to-r from-primary-700 via-primary-500 to-accent-500" />
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-primary-100">
          <FunnelStep label="Audience" icon={Users} tone="navy" value={formatNumber(t.audience)} pct={100}
            note={`${formatNumber(t.campaigns)} campaigns`} />
          <FunnelStep label="Delivered" icon={CheckCheck} tone="blue" value={formatNumber(t.delivered)} pct={t.delivered_pct}
            note={`${fmtPct(t.delivered_pct)} of audience`} detail={`failed ${formatNumber(t.failed)}`} />
          <FunnelStep label="Read" icon={Eye} tone="sky" value={formatNumber(t.read)} pct={t.read_pct}
            note={`${fmtPct(t.read_pct)} of delivered`} />
          <FunnelStep label="Clicked" icon={MousePointerClick} tone="orange" value={formatNumber(t.clicked)} pct={t.click_pct_of_read}
            note={`${fmtPct(t.click_pct_of_read)} of read`} detail={`${fmtPct(t.click_rate)} of delivered`} />
        </div>
      </div>

      {/* Metric tiles */}
      <div className="kpi-grid">
        <Metric label="Campaign cost" icon={Wallet} value={formatCurrency(t.cost)} accent="accent"
          note={`${rupee3(t.cost_per_delivered)} per delivered`} />
        <Metric label="Cost per click" icon={MousePointerClick} value={rupee2(t.cost_per_click)} accent="accent"
          note={`${formatNumber(t.clicked)} clicks`} />
        <Metric label="Read rate" icon={Eye} value={fmtPct(t.read_pct)}
          note={`click rate ${fmtPct(t.click_rate)} of delivered`} />
        <Metric label="Click-through (of read)" icon={Percent} value={fmtPct(t.click_pct_of_read)}
          note={`${formatNumber(t.read)} read`} />
        <Metric label="Delivery rate" icon={CheckCheck} value={fmtPct(t.delivered_pct)}
          note={`${formatNumber(t.sent)} sent`} />
        <Metric label="Failed" icon={XCircle} value={formatNumber(t.failed)} danger={t.failed_pct > 5}
          note={`${fmtPct(t.failed_pct)} of audience`} />
        <Metric label="Cost per 1,000 audience" icon={Users} accent="accent"
          value={formatCurrency(t.audience ? (t.cost / t.audience) * 1000 : 0)}
          note="spend per 1,000 messaged" />
        <Metric label="Rates" icon={Receipt} accent="accent" value={`₹${meta.rates.utility}`}
          note={`utility per delivered · marketing ₹${meta.rates.marketing}`} />
      </div>

      {/* Segment comparison */}
      <SectionHeader icon={TableProperties} title="By Segment" />
      <DataTable
        columns={[
          { key: "label", label: "Segment" },
          { key: "campaigns", label: "Campaigns", render: (v) => formatNumber(v) },
          { key: "audience", label: "Audience", render: (v) => formatNumber(v) },
          { key: "delivered", label: "Delivered", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.delivered_pct)}` },
          { key: "read", label: "Read", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.read_pct)}` },
          { key: "clicked", label: "Clicked", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.click_rate)}` },
          { key: "cost", label: "Cost", render: (v) => formatCurrency(v) },
          { key: "cost_per_click", label: "Cost / click", render: (v) => rupee2(v) },
        ]}
        data={segments}
        maxHeight={320}
      />

      {multiDay && (
        <ChartCard title="Daily Trend" subtitle="Delivered and click rate (clicked / delivered) per day">
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={daily} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDate} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip {...TOOLTIP_STYLE} labelFormatter={fmtDate}
                formatter={(v, n) => (n === "Click rate" ? [fmtPct(v), n] : [formatNumber(v), n])} />
              <Legend />
              <Bar yAxisId="left" dataKey="delivered" name="Delivered" fill="#2F8EE0" radius={[4, 4, 0, 0]} maxBarSize={48} />
              <Line yAxisId="right" type="monotone" dataKey="click_rate" name="Click rate" stroke="#EC6206" strokeWidth={2.5} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      {/* By sending account */}
      <SectionHeader icon={TableProperties} title="By Sending Account" />
      <DataTable
        columns={[
          { key: "account", label: "Account" },
          { key: "campaigns", label: "Campaigns", render: (v) => formatNumber(v) },
          { key: "audience", label: "Audience", render: (v) => formatNumber(v) },
          { key: "delivered", label: "Delivered", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.delivered_pct)}` },
          { key: "read", label: "Read", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.read_pct)}` },
          { key: "clicked", label: "Clicked", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.click_rate)}` },
          { key: "failed", label: "Failed", render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.failed_pct)}` },
          { key: "cost", label: "Cost", render: (v) => formatCurrency(v) },
        ]}
        data={data.accounts || []}
        maxHeight={260}
      />

      {/* Campaign list */}
      <SectionHeader icon={TableProperties} title={`Campaigns (${formatNumber(listTotal ?? t.campaigns ?? 0)})`} />
      <PagedDataTable
        url="/campaign/list"
        params={listParams}
        defaultSort="date"
        searchable
        searchPlaceholder="Search name, account, entity, status…"
        onTotal={setListTotal}
        columns={[
          { key: "date", label: "Date", sortable: true },
          { key: "name", label: "Campaign", sortable: true, render: (v) => <span className="font-mono text-xs">{v}</span> },
          { key: "entity", label: "Entity", sortable: true },
          { key: "account", label: "Account", sortable: true },
          { key: "segment", label: "Segment", sortable: true, render: (v) => SEGMENT_LABELS[v] || v },
          { key: "audience", label: "Audience", sortable: true, render: (v) => formatNumber(v) },
          { key: "delivered", label: "Delivered", sortable: true, render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.delivered_pct)}` },
          { key: "read", label: "Read", sortable: true, render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.read_pct)}` },
          { key: "clicked", label: "Clicked", sortable: true, render: (v, r) => `${formatNumber(v)} · ${fmtPct(r.click_rate)}` },
          { key: "failed", label: "Failed", sortable: true, render: (v) => formatNumber(v) },
          { key: "cost", label: "Cost", sortable: true, render: (v) => rupee2(v) },
          { key: "status", label: "Status", sortable: true },
        ]}
        maxHeight={520}
      />
    </div>
  );
}
