import { useLocation } from "react-router-dom";
import {
  ArrowLeft, XCircle, IndianRupee, Clock, RefreshCcw, TrendingUp, Users, Gauge, FileText, Send, Download, Layers,
  ListX, Route, Timer, Zap,
} from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { formatIndian, formatNumber, fmtCompact } from "@/lib/format";
import KPICard from "@/components/common/KPICard";
import SectionHeader from "@/components/SectionHeader";
import ChartCard from "@/components/ChartCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import ErrorState from "@/components/ErrorState";
import Breadcrumb from "@/components/Breadcrumb";
import { TOOLTIP_STYLE } from "@/constants/charts";
import { navTrail } from "@/lib/navTrail";
import { useRejectionDrill, useRejectionDrillExtra } from "@/features/metrics/api";
import { BarList, Table, Empty } from "./rejectionsUi";
import {
  CAT, CREDIT_COLOR, OVERALL_COLOR, KPI_VIEWS, humanize, fmtHours, fmtPeriod, pctOr, downloadCsv,
} from "./rejectionsShared";

/*
 * Deep-dive opened from the Rejection Analysis page. One component, five kinds
 * of page (`view.kind`):
 *   kpi:total      every rejection                       (Total rejected card)
 *   kpi:af         rejections that had paid AF — ₹ focus  (AF paid, then rejected card)
 *   kpi:ttr        every rejection — speed focus          (Median time to rejection card)
 *   kpi:recovered  customers who later got a loan         (Rejected, later got a loan card)
 *   cat            one category                          (category cards / share list)
 *   reason         one reason                            (any reason on the page)
 * Data: GET /rejections/drill with the page's filters. Category and reason
 * lists are clickable (onOpen), so Total -> category -> reason chains.
 * Single-series charts only, in the slice's colour.
 */
const axis = { tick: { fontSize: 11, fill: "#6B7280" }, tickLine: false };
const BRAND = "#1A70BE";

export default function RejectionDrill({ view, filters, onBack, onOpen }) {
  const kpi = view.kind === "kpi" ? KPI_VIEWS[view.kpi] : null;
  const focus = kpi?.focus || "count";
  const cat = view.category ? CAT[view.category] : null;
  const color = cat?.color || BRAND;
  const slice = {
    category: view.category, reason: view.kind === "reason" ? view.reason : undefined, subset: kpi?.subset, ...filters,
  };
  const q = useRejectionDrill(slice);
  const d = q.data;
  // slow half (segments + bureau-score bands) loads in parallel
  const qx = useRejectionDrillExtra(slice);
  const extra = qx.data;
  const extraPending = (text) => (
    <div className="py-10 text-center text-xs text-gray-400">
      {qx.isError ? `Could not load ${text} — refresh to retry.` : `Loading ${text}…`}
    </div>
  );
  const { pathname } = useLocation();

  // ── breadcrumb: Section › Page › [Category ›] current ──────────────────
  const trail = navTrail(pathname);
  const crumbs = [...trail.slice(0, -1),
    { label: trail.at(-1)?.label || "Rejection Analysis", onClick: onBack, title: "Back to the overview" }];
  if (view.kind === "reason") {
    crumbs.push({ label: cat.short, color, onClick: () => onOpen({ kind: "cat", category: view.category }),
      title: `${cat.label} deep-dive` });
    crumbs.push({ label: view.reason });
  } else if (view.kind === "cat") {
    crumbs.push({ label: cat.label, color });
  } else {
    crumbs.push({ label: kpi.label });
  }
  const title = view.kind === "reason" ? view.reason : view.kind === "cat" ? cat.label : kpi.label;
  const eyebrow = view.kind === "reason" ? `${cat.label} · reason deep-dive`
    : view.kind === "cat" ? `Category deep-dive · ${cat.help}` : `KPI deep-dive · ${kpi.blurb}`;

  const header = (
    <div className="space-y-2.5">
      <Breadcrumb items={crumbs} />
      <div className="flex flex-wrap items-start gap-3">
        <button onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 shadow-sm">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
        <div className="min-w-0">
          <div className="text-xs text-gray-500">{eyebrow}</div>
          <h2 className="text-xl font-semibold text-primary-900 mt-0.5 wrap-break-word">{title}</h2>
        </div>
      </div>
    </div>
  );

  if (q.isPending && !d) return <div className="space-y-6">{header}<LoadingSpinner /></div>;
  if (q.isError && !d) return <div className="space-y-6">{header}<ErrorState error={q.error} onRetry={q.refetch} /></div>;
  if (!d.found) {
    return (
      <div className="space-y-6">{header}
        <div className="card"><Empty text="No rejections in this slice for the current filters. Try a wider date range." /></div>
      </div>
    );
  }

  const t = d.totals;
  const grain = d.grain;
  const series = d.series.map((s) => ({ ...s, label: fmtPeriod(s.period, grain) }));
  const ttrB = d.time_to_rejection;
  const within1h = ttrB[0]?.n || 0;
  const slowestCat = [...(d.categories || [])].filter((c) => c.n >= 30).sort((a, b) => (b.med_hrs ?? 0) - (a.med_hrs ?? 0))[0];
  const openCat = (k) => onOpen({ kind: "cat", category: k });
  const openReason = (k, r) => onOpen({ kind: "reason", category: k, reason: r });

  // metric shown on category / reason lists, by focus
  const metric = {
    count: { of: (x) => x.n, fmt: (v) => formatIndian(v), sub: "rejections" },
    af: { of: (x) => x.af_amount, fmt: (v) => fmtCompact(v), sub: "AF ₹ at stake" },
    ttr: { of: (x) => x.med_hrs ?? x.avg_hrs ?? 0, fmt: (v) => fmtHours(v), sub: "time to rejection" },
  }[focus];

  // ── headline cards, by focus ─────────────────────────────────────────────
  const cards = {
    count: [
      <KPICard key="n" label={view.kind === "kpi" ? kpi.label : "Rejections"} value={formatIndian(t.n)} icon={kpi?.icon || XCircle}
        accent={color} tint={`${color}14`}
        subtitle={[
          `${pctOr(t.pct_of_all_rejected)} of all rejections${view.kind === "reason" ? ` · ${pctOr(t.pct_of_category)} of ${cat.short}` : ""}`,
          `${pctOr(t.pct_of_signups)} of ${formatIndian(t.signups)} applications`]}
        progress={t.pct_of_all_rejected ?? undefined} />,
      <KPICard key="af" label="AF paid before the rejection" value={fmtCompact(t.af_amount)} theme="orange" icon={IndianRupee}
        subtitle={`${formatIndian(t.af_n)} of ${formatIndian(t.n)} had paid the assessment fee`} />,
      <KPICard key="t" label="Median time to rejection" value={fmtHours(t.med_hrs)} theme="navy" icon={Clock}
        subtitle={`90% within ${fmtHours(t.p90_hrs)} of signup`} />,
      <KPICard key="r" label="Rejected, later got a loan" value={formatIndian(t.recovered)} theme="green" icon={RefreshCcw}
        subtitle={`${pctOr(t.recovered_pct)} of ${formatIndian(t.customers)} customers`} />,
    ],
    af: [
      <KPICard key="af" label="AF ₹ at stake" value={fmtCompact(t.af_amount)} theme="orange" icon={IndianRupee}
        subtitle={[`paid by ${formatIndian(t.af_n)} customers who were then rejected`, "refund / complaint exposure"]} />,
      <KPICard key="n" label="Rejected after paying AF" value={formatIndian(t.n)} icon={XCircle} accent={BRAND} tint={`${BRAND}14`}
        subtitle={`${pctOr(t.all_rejected ? (100 * t.n) / t.all_rejected : null)} of all ${formatIndian(t.all_rejected)} rejections`}
        progress={t.all_rejected ? (100 * t.n) / t.all_rejected : undefined} />,
      <KPICard key="avg" label="Average AF per rejection" value={t.af_n ? fmtCompact(Math.round(t.af_amount / t.af_n)) : "—"}
        theme="amber" icon={IndianRupee} subtitle="AF ₹ ÷ customers who paid it" />,
      <KPICard key="t" label="Median time from signup to rejection" value={fmtHours(t.med_hrs)} theme="navy" icon={Clock}
        subtitle={`90% within ${fmtHours(t.p90_hrs)} — AF is collected before most checks run`} />,
    ],
    ttr: [
      <KPICard key="med" label="Median time to rejection" value={fmtHours(t.med_hrs)} theme="navy" icon={Clock}
        subtitle={`over ${formatIndian(t.n)} rejections`} />,
      <KPICard key="p90" label="90th percentile" value={fmtHours(t.p90_hrs)} theme="purple" icon={Timer}
        subtitle="1 in 10 customers waits at least this long" />,
      <KPICard key="1h" label="Rejected within 1 hour" value={pctOr(t.n ? (100 * within1h) / t.n : null)} theme="green" icon={Zap}
        subtitle={`${formatIndian(within1h)} of ${formatIndian(t.n)} rejections`} progress={t.n ? (100 * within1h) / t.n : undefined} />,
      <KPICard key="slow" label="Slowest category" value={slowestCat ? CAT[slowestCat.key].short : "—"} theme="orange" icon={Layers}
        subtitle={slowestCat ? `median ${fmtHours(slowestCat.med_hrs)} · 90% within ${fmtHours(slowestCat.p90_hrs)}` : ""} />,
    ],
  }[focus];

  // ── main trend, by focus (one series, one axis) ─────────────────────────
  const trendTitle = { count: "Rejections", af: "AF ₹ paid by rejected customers", ttr: "Median time to rejection" }[focus];
  const trend = focus === "ttr" ? (
    <LineChart data={series} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
      <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
      <XAxis dataKey="label" {...axis} axisLine={{ stroke: "#E5E7EB" }} interval="preserveStartEnd" minTickGap={14} />
      <YAxis tickFormatter={(v) => fmtHours(v)} {...axis} axisLine={false} width={56} />
      <Tooltip {...TOOLTIP_STYLE} formatter={(v, _n, p) => [`${fmtHours(v)} (${formatNumber(p?.payload?.n)} rejections)`, "Median"]} />
      <Line type="linear" dataKey="med_hrs" stroke={OVERALL_COLOR} strokeWidth={2} connectNulls
        dot={series.length <= 12 ? { r: 4 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
    </LineChart>
  ) : (
    <BarChart data={series} margin={{ top: 12, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
      <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
      <XAxis dataKey="label" {...axis} axisLine={{ stroke: "#E5E7EB" }} interval="preserveStartEnd" minTickGap={14} />
      <YAxis tickFormatter={(v) => (focus === "af" ? fmtCompact(v) : formatIndian(v))} {...axis} axisLine={false} width={56} />
      <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "rgba(0,69,127,0.05)" }}
        formatter={(v, _n, p) => (focus === "af"
          ? [`${fmtCompact(v)} (${formatNumber(p?.payload?.n)} rejections)`, "AF ₹"]
          : [`${formatNumber(v)} (${pctOr(p?.payload?.rate)} of ${formatNumber(p?.payload?.signups)} signups)`, "Rejections"])} />
      <Bar dataKey={focus === "af" ? "af_amount" : "n"} fill={focus === "af" ? "#EC6206" : color}
        radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
    </BarChart>
  );

  const sortedReasons = [...d.reasons]
    .filter((r) => focus !== "ttr" || r.n >= 30)
    .sort((a, b) => metric.of(b) - metric.of(a) || b.n - a.n)
    .slice(0, 12);

  return (
    <div className="space-y-6">
      {header}
      {q.isFetching && <span className="text-xs text-gray-400">Refreshing…</span>}

      <div className="kpi-grid">{cards}</div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500">
        <span className="flex items-center gap-1.5"><Send className="w-3.5 h-3.5" />{formatIndian(t.reached_lender)} had been sent to a lender</span>
        {view.kind === "reason" && (
          <span className="flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" />{formatNumber(t.distinct_texts)} distinct raw texts</span>)}
        {t.first_seen && <span>First seen {new Date(t.first_seen).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>}
        {t.last_seen && <span>Last seen {new Date(t.last_seen).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>}
      </div>

      <ChartCard title={`${trendTitle} per ${grain === "day" ? "day" : "month"}`}
        subtitle={focus === "count" ? `Hover for the rate (÷ signups) · overall ${pctOr(t.pct_of_signups)}` : "Hover for the number of rejections"}>
        {series.length ? <ResponsiveContainer width="100%" height={260}>{trend}</ResponsiveContainer> : <Empty />}
      </ChartCard>

      {/* ── drill paths: category → reason ──────────────────────────────── */}
      {(view.kind !== "reason") && (
        <div className={`grid grid-cols-1 ${view.kind === "kpi" && d.categories.length > 1 ? "lg:grid-cols-5" : ""} gap-4 items-start`}>
          {view.kind === "kpi" && d.categories.length > 1 && (
            <div className="lg:col-span-2">
              <ChartCard title="By who rejected" subtitle={`${metric.sub} · click a category for its deep-dive`}>
                <BarList
                  items={d.categories.map((c) => ({ key: c.key, label: c.cat, color: CAT[c.key].color, n: metric.of(c),
                    pct: focus === "count" ? c.pct : null, title: `${c.cat} · click for its deep-dive` }))}
                  valueLabel={(it) => metric.fmt(it.n)}
                  sub={(it) => {
                    const c = d.categories.find((x) => x.key === it.key);
                    return `${formatIndian(c.n)} rejections · AF ${fmtCompact(c.af_amount)} · median ${fmtHours(c.med_hrs)}`;
                  }}
                  onItemClick={(it) => openCat(it.key)} />
              </ChartCard>
            </div>
          )}
          <div className={view.kind === "kpi" && d.categories.length > 1 ? "lg:col-span-3" : ""}>
            <ChartCard title={focus === "ttr" ? "Slowest reasons" : focus === "af" ? "Reasons with the most AF at stake" : "Top reasons"}
              subtitle={`${metric.sub}${focus === "ttr" ? " (average, reasons with ≥ 30 rejections)" : ""} · click a reason for its deep-dive`}>
              <BarList
                items={sortedReasons.map((r) => ({ key: `${r.cat_key}|${r.reason}`, label: r.reason, color: CAT[r.cat_key].color,
                  n: metric.of(r), pct: focus === "count" ? r.pct : null, cat_key: r.cat_key, reason: r.reason,
                  title: `${r.reason} — ${CAT[r.cat_key].label} · click for its deep-dive` }))}
                valueLabel={(it) => metric.fmt(it.n)}
                sub={(it) => {
                  const r = sortedReasons.find((x) => `${x.cat_key}|${x.reason}` === it.key);
                  return `${CAT[r.cat_key].short} · ${formatIndian(r.n)} rejections · AF ${fmtCompact(r.af_amount)} · avg ${fmtHours(r.avg_hrs)} after signup`;
                }}
                onItemClick={(it) => openReason(it.cat_key, it.reason)} />
            </ChartCard>
          </div>
        </div>
      )}

      {/* ── who / where / when ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="By lender" subtitle={`Lender on the journey · ${metric.sub}`}>
          <BarList color={color} valueLabel={(it) => metric.fmt(it.n)}
            items={d.by_lender.map((x) => ({ key: x.lender, label: x.lender, n: metric.of(x), pct: focus === "count" ? x.pct : null }))} />
        </ChartCard>
        <ChartCard title="Journey step at rejection" subtitle={focus === "ttr" ? "Median time to rejection at each step" : "In journey order"}>
          <BarList color={color} valueLabel={(it) => (focus === "ttr" ? fmtHours(it.n) : formatIndian(it.n))}
            items={d.steps.map((s) => ({ key: s.step, label: humanize(s.step), n: focus === "ttr" ? (s.med_hrs ?? 0) : s.n,
              pct: focus === "ttr" ? null : s.pct, title: `${humanize(s.step)}: ${formatNumber(s.n)} rejections` }))}
            sub={focus === "ttr" ? (it) => `${formatNumber(d.steps.find((s) => s.step === it.key).n)} rejections` : undefined} />
        </ChartCard>
        <ChartCard title="Time from signup to rejection" subtitle="How long customers waited for the answer">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={ttrB} margin={{ top: 12, right: 4, bottom: 0, left: 0 }} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="#eef0f3" vertical={false} />
              <XAxis dataKey="bucket" axisLine={{ stroke: "#E5E7EB" }} interval={0} tickLine={false} tick={{ fontSize: 10, fill: "#6B7280" }} />
              <YAxis tickFormatter={(v) => formatIndian(v)} {...axis} axisLine={false} width={40} />
              <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "rgba(0,69,127,0.05)" }} formatter={(v) => [formatNumber(v), "Rejections"]} />
              <Bar dataKey="n" fill={color} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ── credit rules in this slice ───────────────────────────────────── */}
      {d.credit && (
        <>
          <SectionHeader icon={Gauge} title={`Credit rules in this slice — ${formatIndian(d.credit.n)} (${pctOr(d.credit.pct)})`} />
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
            <div className="lg:col-span-2">
              <ChartCard title="Rules failed" subtitle="% of this slice's rejections failing each rule (one can fail several)">
                <BarList color={CREDIT_COLOR} items={d.credit.rules.map((r) => ({ key: r.key, label: r.label, n: r.n, pct: r.pct }))} />
                {d.credit.fail_scores.length > 0 && (
                  <div className="mt-5">
                    <div className="text-xs font-semibold text-gray-600 mb-2">Score value that failed the cut-off</div>
                    <BarList color={CREDIT_COLOR} items={d.credit.fail_scores.map((f) => ({ key: f.bucket, label: f.bucket, n: f.n }))} />
                  </div>
                )}
              </ChartCard>
            </div>
            <div className="lg:col-span-3">
              <Table maxHeight={440}
                footer="Policy thresholds exactly as written in the lender's BRE result."
                columns={[
                  { key: "label", label: "Rule" },
                  { key: "variant", label: "Threshold that failed", render: (v) => <span className="font-medium text-gray-900">{v}</span> },
                  { key: "bre_lender", label: "Policy", render: (v) => (v === "Bureau check" ? v : `${v} BRE`) },
                  { key: "n", label: "Rejections", num: true, render: formatNumber },
                ]}
                rows={d.credit.variants.map((v) => ({ ...v, _key: `${v.label}|${v.variant}|${v.bre_lender}` }))} />
            </div>
          </div>
        </>
      )}

      {/* ── channels & bureau score ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <div className="lg:col-span-3">
          <SectionHeader icon={TrendingUp} title="Channels" />
          <Table maxHeight={420}
            footer={`Rate = rejections ÷ the channel's signups. Red = more than 1.5× the overall ${pctOr(t.pct_of_signups)} (channels with ≥ 50 signups).`}
            columns={[
              { key: "channel", label: "Channel", render: (v) => <span className="font-medium text-gray-900">{v}</span> },
              { key: "n", label: "Rejections", num: true, render: formatNumber },
              { key: "share", label: "Share", num: true, render: pctOr },
              { key: "signups", label: "Signups", num: true, render: formatNumber },
              { key: "rate", label: "Rate", num: true, render: pctOr,
                style: (r) => (r.rate != null && t.pct_of_signups != null && r.signups >= 50 && r.rate > t.pct_of_signups * 1.5
                  ? { color: "#B42318", fontWeight: 600 } : undefined) },
            ]}
            rows={d.channels.map((c) => ({ ...c, _key: c.channel }))} />
        </div>
        <div className="lg:col-span-2">
          <SectionHeader icon={Gauge} title="Bureau score of these customers" />
          <ChartCard>
            {extra ? (
              <BarList color={OVERALL_COLOR}
                items={extra.score_bands.map((b) => ({ key: b.band, label: b.avg_score ? `${b.band}  (avg ${Math.round(b.avg_score)})` : b.band, n: b.n, pct: b.pct }))} />
            ) : extraPending("bureau scores")}
            <p className="mt-3 text-[11px] text-gray-500">Latest KYC credit pull per application. Scores below 300 are not real scores.</p>
          </ChartCard>
        </div>
      </div>

      {/* ── segments ─────────────────────────────────────────────────────── */}
      <SectionHeader icon={Users} title="Who is in this slice" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* a dimension with a single segment (e.g. every income "Unknown") says nothing — skip it */}
        {!extra && <div className="card md:col-span-2 xl:col-span-3">{extraPending("segments")}</div>}
        {Object.entries(extra?.segments || {}).filter(([, rows]) => rows.length > 1).map(([dim, rows]) => (
          <ChartCard key={dim} title={`Rate by ${dim.toLowerCase()}`} subtitle={`Rejections ÷ segment signups · overall ${pctOr(t.pct_of_signups)}`}>
            <BarList color={color}
              items={rows.map((s) => ({ key: s.segment, label: s.segment, n: s.rate ?? 0,
                title: `${s.segment}: ${formatNumber(s.n)} of ${formatNumber(s.signups)} signups` }))}
              valueLabel={(it) => pctOr(it.n)}
              sub={(it) => {
                const s = rows.find((x) => x.segment === it.key);
                return `${formatNumber(s.n)} rejections · ${pctOr(s.share)} of this slice · ${formatNumber(s.signups)} signups`;
              }} />
          </ChartCard>
        ))}
      </div>

      {/* ── raw texts (reason pages) ─────────────────────────────────────── */}
      {view.kind === "reason" && d.texts.length > 0 && (
        <>
          <SectionHeader icon={FileText} title="Exact rejection texts behind this reason" />
          <div className="flex justify-end -mt-2">
            <button
              onClick={() => downloadCsv(`reason_${view.reason.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}.csv`,
                [{ key: "text", label: "Rejection text" }, { key: "n", label: "Rejections" }, { key: "pct", label: "% of reason" }], d.texts)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <Table maxHeight={480}
            footer={`Top ${d.texts.length} of ${formatNumber(t.distinct_texts)} distinct texts, as recorded on the journey (and the lender's own reason when it adds detail).`}
            columns={[
              { key: "text", label: "Rejection text", render: (v) => <span className="text-gray-900 wrap-break-word">{v}</span> },
              { key: "n", label: "Rejections", num: true, render: formatNumber },
              { key: "pct", label: "% of reason", num: true, render: pctOr },
            ]}
            rows={d.texts.map((x, i) => ({ ...x, _key: i }))} />
        </>
      )}

      {/* reason list for category pages that stayed below the fold: link out to the full table */}
      {view.kind !== "reason" && d.reasons.length > sortedReasons.length && (
        <p className="text-xs text-gray-500 flex items-center gap-1.5">
          <ListX className="w-3.5 h-3.5" /> Showing the top {sortedReasons.length} of {d.reasons.length}+ reasons ·
          <button onClick={onBack} className="text-primary-700 hover:underline flex items-center gap-1"><Route className="w-3.5 h-3.5" />full reasons table on the overview</button>
        </p>
      )}
    </div>
  );
}
