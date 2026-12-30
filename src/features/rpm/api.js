/*
 * RapidMoney analytics API (/api/rpm/*).
 *
 * Every hook takes the same filter object so the KPI cards, the charts and the
 * tables on a page move together: { dateFrom, dateTo, lender }. Omitting the
 * dates means all history, which is what the backend does too.
 */
import { useQueries } from "@tanstack/react-query";
import api from "@/lib/apiClient";
import useApiQuery, { apiKey } from "@/hooks/useApiQuery";
import { REFRESH } from "@/config/env";
import { triggerBlobDownload } from "@/features/intel/api";
import { normaliseChannelOptions } from "@/features/rpm/filters";

/** Only send what is set — an empty lender must mean "all", not "none". */
const params = ({ dateFrom, dateTo, lender } = {}) => {
  const p = {};
  if (dateFrom && dateTo) {
    p.date_from = dateFrom;
    p.date_to = dateTo;
  }
  if (lender) p.lender = lender;
  return Object.keys(p).length ? p : undefined;
};

/* Reference data the shared filter bar reads on EVERY page (/rpm/filters,
   /rpm/channels, /rpm/meta/filter-support: the top 3 calls in the nginx log,
   24-Dec). One query key each, so every page reuses the same cache entry;
   fresh for 10 min, kept 1 h, no polling, no refetch on focus, and LiveSync's
   data-change refresh skips them (meta.reference). They still refetch when
   invalidated: a channel-group save invalidates every query. */
export const REFERENCE_QUERY = {
  refresh: false,
  staleTime: 10 * 60_000,
  gcTime: 60 * 60_000,
  refetchOnWindowFocus: false,
  meta: { reference: true },
};

export const useRpmFilters = () => useApiQuery("/rpm/filters", REFERENCE_QUERY);

export const useRpmOverview = (f) =>
  useApiQuery("/rpm/overview", { params: channelParams(f) });

export const useRpmStatusBreakdown = (f) =>
  useApiQuery("/rpm/status-breakdown", { params: channelParams(f) });

/** Lender comparison: deliberately NOT lender-filtered — it is the comparison.
 *  The channel partner IS passed: "within this partner, how did each lender
 *  do" is a different axis, and one the page should be able to answer. */
export const useRpmLenderPerformance = (f) =>
  useApiQuery("/rpm/lenders/performance", {
    // Dates + channel, but never lender: this table IS the lender comparison.
    params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }),
  });

export const useRpmDailyTrend = (f) =>
  useApiQuery("/rpm/trends/daily", { params: channelParams(f) });

export const useRpmKycFunnel = (f) =>
  useApiQuery("/rpm/kyc/funnel", { params: channelParams(f) });

export const useRpmRejectionOverview = (f) =>
  useApiQuery("/rpm/rejections/overview", { params: channelParams(f) });

export const useRpmRejectionReasons = (f) =>
  useApiQuery("/rpm/rejections/reasons", { params: channelParams(f) });

/** Lender comparison: deliberately not lender-filtered. */
export const useRpmRejectionByLender = (f) =>
  useApiQuery("/rpm/rejections/by-lender", {
    params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }),
  });

/* {current, previous, delta: {key: {change, unit, better}}, range, previous_range} */
export const useRpmExecutiveSummary = (f) =>
  useApiQuery("/rpm/executive/summary", { params: channelParams(f), refresh: REFRESH.slow });

export const useRpmRejectionTrend = (f) =>
  useApiQuery("/rpm/rejections/trend", { params: channelParams(f) });

/* Attribution is not lender-filtered: a source brings in a visitor long before
   a lender is involved, so narrowing by lender would judge sources on a slice
   of their own work. These take dates only. */
/* Channel partner is NOT folded into the shared `params`: a few endpoints
   still cannot honour it -- the lender-comparison tables and the attribution
   reports, which answer a question the partner filter would change the
   meaning of -- and sending it there would let a page show a control whose
   value never reaches the query. Hooks whose endpoint honours the partner
   filter opt in through `channelParams`. */
export const channelParams = (f) => {
  const p = params(f) || {};
  if (f?.channel) p.channel = f.channel;
  return Object.keys(p).length ? p : undefined;
};

const dateParams = (f) => params({ dateFrom: f?.dateFrom, dateTo: f?.dateTo });

export const useRpmSourceTotals = (f) =>
  useApiQuery("/rpm/sources/totals", { params: channelParams(f) });

export const useRpmSourcePerformance = (f) =>
  useApiQuery("/rpm/sources/performance", { params: channelParams(f) });

export const useRpmCampaignPerformance = (f) =>
  useApiQuery("/rpm/campaigns/performance", { params: channelParams(f) });

export const useRpmCampaignStages = (f) =>
  useApiQuery("/rpm/campaigns/stages", { params: channelParams(f) });

/** Message-campaign totals (S3 feed): dates only. */
export const useRpmCampaignFeed = (f) =>
  useApiQuery("/rpm/campaigns/feed", { params: dateParams(f) });

export const useRpmMediumPerformance = (f) =>
  useApiQuery("/rpm/sources/medium", { params: channelParams(f) });

export const useRpmRepaymentOverview = (f) =>
  useApiQuery("/rpm/repayments/overview", { params: channelParams(f) });

/** The book is a position, not a flow — no date range, lender only. */
export const useRpmRepaymentAgeing = (f) =>
  useApiQuery("/rpm/repayments/ageing", { params: clean({ lender: f?.lender, channel: f?.channel }) });

export const useRpmRepaymentTrend = (f) =>
  useApiQuery("/rpm/repayments/trend", { params: channelParams(f) });

export const useRpmRepaymentByLender = (f) =>
  useApiQuery("/rpm/repayments/by-lender", { params: channelParams(f) });

export const useRpmRepaymentModes = (f) =>
  useApiQuery("/rpm/repayments/modes", { params: channelParams(f) });

/** Lender comparison pages: never lender-filtered, dates only. */
export const useRpmLenderScorecard = (f) =>
  useApiQuery("/rpm/lenders/scorecard", { params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }) });

export const useRpmLenderTrend = (f) =>
  useApiQuery("/rpm/lenders/trend", { params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }) });



export const useRpmDisbursalSummary = (f) =>
  useApiQuery("/rpm/disbursals/summary", { params: channelParams(f) });

export const useRpmDisbursalTicketBands = (f) =>
  useApiQuery("/rpm/disbursals/ticket-bands", { params: channelParams(f) });

export const useRpmDisbursalBanks = (f) =>
  useApiQuery("/rpm/disbursals/banks", { params: channelParams(f) });

export const useRpmDisbursalDaily = (f) =>
  useApiQuery("/rpm/disbursals/daily", { params: channelParams(f) });

export const useRpmCustomerSummary = (f) =>
  useApiQuery("/rpm/customers/summary", { params: channelParams(f) });

/** Repeat behaviour is life-to-date — lender only, no dates. */
export const useRpmCustomerRepeatBands = (f) =>
  useApiQuery("/rpm/customers/repeat-bands", { params: clean({ lender: f?.lender, channel: f?.channel }) });

export const useRpmCustomerNewVsReturning = (f) =>
  useApiQuery("/rpm/customers/new-vs-returning", { params: channelParams(f) });

export const useRpmCustomerProfile = (f) =>
  useApiQuery("/rpm/customers/profile", { params: channelParams(f) });

/** Repeat customers tab: of the customers who repaid in the dates, how many
 *  took a loan again. Lender/channel narrow the REPAID loan only. */
export const useRpmCustomerRepeat = (f) =>
  useApiQuery("/rpm/customers/repeat", { params: channelParams(f) });

/**
 * Lead explorer — the one record-level endpoint. It takes paging and a search
 * term on top of the shared filter. useApiQuery already keeps the previous
 * page on screen while the next loads, so paging never blanks the table.
 */
export const useRpmLeads = (f, { status, q, limit = 50, offset = 0 } = {}) =>
  useApiQuery("/rpm/leads", {
    params: { ...(channelParams(f) || {}), ...(status ? { status } : {}), ...(q ? { q } : {}), limit, offset },
  });

/* The four headline numbers every page shares (components/FlowStrip). */
export const useRpmFlow = (f, opts) => useApiQuery("/rpm/flow", { params: channelParams(f), ...opts });
/* 30-Dec-2026: behind the cards, per day, who pays on time, what closes next. */
export const useRpmFlowMix = (f, on = true) =>
  useApiQuery("/rpm/flow/mix", { params: channelParams(f), enabled: on, refresh: REFRESH.slow });
export const useRpmFlowDaily = (f, on = true) =>
  useApiQuery("/rpm/flow/daily", { params: channelParams(f), enabled: on, refresh: REFRESH.slow });
export const useRpmCohortPay = (f, on = true) =>
  useApiQuery("/rpm/cohorts/repayment", { params: channelParams(f), enabled: on, refresh: false });
export const useRpmClosures = (days, f) =>
  useApiQuery("/rpm/closures/upcoming", { params: { days, ...channelParams({ lender: f?.lender, channel: f?.channel }) }, refresh: false });
export const useRpmClosuresList = (day, f) =>
  useApiQuery("/rpm/closures/list", { params: { day, ...channelParams({ lender: f?.lender, channel: f?.channel }) }, enabled: Boolean(day), refresh: false });
export const useRpmFlowBySource = (f, on = true) =>
  useApiQuery("/rpm/flow/by-source", { params: channelParams({ ...f, channel: undefined }), enabled: on, refresh: REFRESH.slow });

export const useRpmFlowByLender = (f) =>
  useApiQuery("/rpm/flow/by-lender", { params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }), refresh: REFRESH.slow });

export const useRpmFlowRejections = (f) =>
  useApiQuery("/rpm/flow/rejections", { params: channelParams(f), refresh: REFRESH.slow });

export const useRpmJourneyFunnel = (f) =>
  useApiQuery("/rpm/journey/funnel", { params: channelParams(f) });

/* Funnel by lender (round 2) on the existing endpoint: one /journey/funnel
   call per lender, same cache keys as useRpmJourneyFunnel. */
export function useRpmJourneyFunnelPerLender(f, lenders = []) {
  return useQueries({
    queries: lenders.map((lender) => {
      const p = channelParams({ ...f, lender });
      return {
        queryKey: apiKey("/rpm/journey/funnel", p),
        queryFn: ({ signal }) => api.get("/rpm/journey/funnel", { params: p, signal }).then((r) => r.data),
        refetchInterval: REFRESH.slow,
      };
    }),
  });
}

/* Round-2 backend endpoints (gap batch 5). The page only calls them once
   GET /rpm/meta/filter-support lists the path (see lib/funnelSplit.js). */
export const FUNNEL_SPLIT_PATH = "/rpm/funnel/splits";
export const FUNNEL_DAILY_PATH = "/rpm/funnel/by-day";

/* Backend /funnel/splits -> {steps: [{step, label, overall, overall_pct_first, overall_pct_prev,
   fresh, fresh_..., repeat, repeat_...}]} as FunnelSplits' SplitTable reads it. */
export function splitToSteps(d) {
  if (!d || !d.overall) return d;
  const segs = [["overall", d.overall], ...(d.fresh_repeat || []).map((x) => [x.segment, x])];
  const steps = (d.overall.steps || []).map((st) => {
    const row = { step: st.step, label: st.label };
    for (const [key, seg] of segs) {
      const s2 = (seg.steps || []).find((x) => x.step === st.step) || {};
      row[key] = s2.reached;
      row[`${key}_pct_first`] = s2.pct_of_first;
      row[`${key}_pct_prev`] = s2.pct_prev;
    }
    return row;
  });
  return { ...d, steps };
}

/* Backend /funnel/by-day rows call the AF step af_cleared; the page reads af_paid. */
export function byDayRows(d) {
  if (!d || !Array.isArray(d.rows)) return d;
  const fix = (r) => (r && r.af_paid === undefined ? { ...r, af_paid: r.af_cleared } : r);
  return { ...d, rows: d.rows.map(fix), total: fix(d.total) };
}

export const useRpmFunnelSplit = (f, by, enabled) =>
  useApiQuery(FUNNEL_SPLIT_PATH, { params: { ...(channelParams(f) || {}), by }, enabled, retry: false, select: splitToSteps });

export const useRpmFunnelDaily = (f, dview, enabled) =>
  useApiQuery(FUNNEL_DAILY_PATH, { params: { ...(channelParams(f) || {}), view: dview }, enabled, retry: false, select: byDayRows });

/* Overview → By region (round 2). Called once /meta/filter-support lists it. */
export const GEO_PATH = "/rpm/geo";
export const useRpmGeo = (f, level, enabled) =>
  useApiQuery(GEO_PATH, { params: { ...(channelParams(f) || {}), level }, enabled, retry: false, refresh: REFRESH.slow });

export const useRpmJourneyConversion = (f) =>
  useApiQuery("/rpm/journey/conversion", { params: channelParams(f) });

export const useRpmAfSummary = (f) =>
  useApiQuery("/rpm/af/summary", { params: channelParams(f) });

/** Lender comparison: deliberately not lender-filtered. */
export const useRpmAfByLender = (f) =>
  useApiQuery("/rpm/af/by-lender", { params: channelParams(f) });

export const useRpmAfDaily = (f) =>
  useApiQuery("/rpm/af/daily", { params: channelParams(f) });

export const useRpmAfByPlatform = (f) =>
  useApiQuery("/rpm/af/by-platform", { params: channelParams(f) });

export const useRpmAfRepeatBands = (f) =>
  useApiQuery("/rpm/af/repeat-bands", { params: channelParams(f) });

/** Live stock — ignores date filter, lender only. */
export const useRpmInFunnelNow = (f) =>
  useApiQuery("/rpm/journey/in-funnel", { params: clean({ lender: f?.lender, channel: f?.channel }) });

const clean = (obj = {}) => {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
};

export const useRpmPerfTarget = (p) =>
  useApiQuery("/rpm/performance/target", { params: clean(p) });

export async function saveRpmTargetInputs(payload) {
  const res = await api.put("/rpm/performance/target/inputs", payload);
  return res.data;
}

export async function downloadRpmTargetTemplate(month) {
  const res = await api.get("/rpm/performance/target/template", {
    params: { month },
    responseType: "blob",
  });
  const m = /filename="?([^";]+)"?/i.exec(res.headers?.["content-disposition"] || "");
  triggerBlobDownload(res.data, m ? m[1] : `RPM_daily_targets_${month || "month"}.csv`);
}

export async function uploadRpmTargetFile(formData) {
  const res = await api.post("/rpm/performance/target/upload", formData);
  return res.data;
}

export async function clearRpmTargets(month) {
  const res = await api.post("/rpm/performance/target/clear", null, { params: { month } });
  return res.data;
}

export const useRpmPerfDaily = (p) =>
  useApiQuery("/rpm/performance/daily", { params: clean(p) });

export const useRpmPerfMonthly = (p) =>
  useApiQuery("/rpm/performance/monthly", { params: clean(p) });

export const useRpmPerfQuarterly = (p) =>
  useApiQuery("/rpm/performance/quarterly", { params: clean(p) });

export const useRpmPerfYearly = (p) =>
  useApiQuery("/rpm/performance/yearly", { params: clean(p) });

// ---------------------------------------------------------------------------
// Collections section hooks & mutations
// ---------------------------------------------------------------------------

export const useRpmCollMisMeta = () =>
  useApiQuery("/rpm/collections/mis/meta");

export const useRpmCollMisOverview = (p) =>
  useApiQuery("/rpm/collections/mis/overview", { params: clean(p) });

export const useRpmCollMisDues = (p) =>
  useApiQuery("/rpm/collections/mis/dues", { params: clean(p) });

export const useRpmCollMisSameDay = (p) =>
  useApiQuery("/rpm/collections/mis/same-day", { params: clean(p) });

export const useRpmCollMisProgress = (p) =>
  useApiQuery("/rpm/collections/mis/progress", { params: clean(p) });

export const useRpmCollMisOverdue = (p) =>
  useApiQuery("/rpm/collections/mis/overdue", { params: clean(p) });

export const useRpmCollMisPayments = (p) =>
  useApiQuery("/rpm/collections/mis/payments", { params: clean(p) });

export const useRpmCollMisNpa = (p) =>
  useApiQuery("/rpm/collections/mis/npa", { params: clean(p) });

export async function saveRpmNpaLedgerEntry(payload) {
  const res = await api.post("/rpm/collections/mis/ledger", payload);
  return res.data;
}

export const useRpmCollServicing = (p) =>
  useApiQuery("/rpm/collections/servicing", { params: clean(p) });

export const useRpmCollNpa = (p) =>
  useApiQuery("/rpm/collections/npa", { params: clean(p) });

export const useRpmCollNpaAccounts = (p) =>
  useApiQuery("/rpm/collections/npa/accounts", { params: clean(p) });

export const useRpmCollAlloc = (p) =>
  useApiQuery("/rpm/collections/alloc", { params: clean(p) });

export async function downloadRpmAllocTemplate() {
  const res = await api.get("/rpm/collections/alloc/template", { responseType: "blob" });
  triggerBlobDownload(res.data, "rpm_collection_alloc_template.csv");
}

export async function downloadRpmAllocUnmapped(p = {}) {
  const res = await api.get("/rpm/collections/alloc/unmapped", {
    params: clean(p),
    responseType: "blob",
  });
  triggerBlobDownload(res.data, "rpm_unallocated_due_cases.csv");
}

export async function uploadRpmAllocFile(formData, note = "") {
  const res = await api.post("/rpm/collections/alloc/upload", formData, {
    params: note ? { note } : undefined,
  });
  return res.data;
}

export async function assignRpmAllocSingle(payload) {
  const res = await api.post("/rpm/collections/alloc/assign", payload);
  return res.data;
}

// ---------------------------------------------------------------------------
// Money, Records (Standards / Rules) & Ops (API Monitoring / BRE)
// ---------------------------------------------------------------------------

export const useRpmEconomics = (p, opts) =>
  useApiQuery("/rpm/money/economics", { params: clean(p), ...opts });

export async function addRpmExpense(payload) {
  const res = await api.post("/rpm/money/expenses", payload);
  return res.data;
}

export async function deleteRpmExpense(id) {
  const res = await api.delete(`/rpm/money/expenses/${id}`);
  return res.data;
}

export const useRpmForecast = (p) =>
  useApiQuery("/rpm/money/forecast", { params: clean(p) });

export const useRpmStandards = (p) =>
  useApiQuery("/rpm/records/standards", { params: clean(p) });

export async function saveRpmStandards(payload) {
  const res = await api.put("/rpm/records/standards", payload);
  return res.data;
}

export const useRpmRules = () =>
  useApiQuery("/rpm/records/rules");

export async function saveRpmRules(payload) {
  const res = await api.post("/rpm/records/rules", payload);
  return res.data;
}

export const useRpmApiMonitoring = (p) =>
  useApiQuery("/rpm/ops/api", { params: clean(p) });

export const useRpmBre = (p) =>
  useApiQuery("/rpm/ops/bre", { params: clean(p) });

// ---------------------------------------------------------------------------
// Enterprise BI Suite (/api/rpm/bi/*)
// ---------------------------------------------------------------------------

export function biParams(f = {}) {
  const out = {};
  if (f.dateFrom && f.dateTo) {
    out.date_from = f.dateFrom;
    out.date_to = f.dateTo;
  }
  if (f.compareMode) out.compare_mode = f.compareMode;
  const csvMap = [
    ["lenders", "lenders"],
    ["partners", "partners"],
    ["sources", "sources"],
    ["campaigns", "campaigns"],
    ["mediums", "mediums"],
    ["stages", "stages"],
    ["wfStatuses", "wf_statuses"],
    ["loanStatuses", "loan_statuses"],
    ["states", "states"],
    ["cities", "cities"],
    ["empTypes", "emp_types"],
    ["platforms", "platforms"],
  ];
  for (const [k, qk] of csvMap) {
    const v = f[k];
    if (Array.isArray(v) && v.length) out[qk] = v.join(",");
  }
  // Page-wide Channel (spec F): raw keys or group:<slug>, comma-joined. The
  // backend maps it onto `partners` (expanding groups).
  if (f.channel) out.channel = f.channel;
  // Single partner, as the page-level Channel Partner control sends it.
  if (f.partner) out.partner = f.partner;
  if (f.disbStatus) out.disb_status = f.disbStatus;
  if (f.rejectionReason) out.rejection_reason = f.rejectionReason;
  if (f.customerType) out.customer_type = f.customerType;
  if (f.loanAmtMin !== "" && f.loanAmtMin != null) out.loan_amt_min = f.loanAmtMin;
  if (f.loanAmtMax !== "" && f.loanAmtMax != null) out.loan_amt_max = f.loanAmtMax;
  if (f.tenureMin !== "" && f.tenureMin != null) out.tenure_min = f.tenureMin;
  if (f.tenureMax !== "" && f.tenureMax != null) out.tenure_max = f.tenureMax;
  if (f.incMin !== "" && f.incMin != null) out.inc_min = f.incMin;
  if (f.incMax !== "" && f.incMax != null) out.inc_max = f.incMax;
  return Object.keys(out).length ? out : undefined;
}

export const useRpmBiMeta = () => useApiQuery("/rpm/bi/filters/meta");
export const useRpmBiPresets = () => useApiQuery("/rpm/bi/presets", { refresh: false });

export async function saveRpmBiPreset(payload) {
  const res = await api.post("/rpm/bi/presets", payload);
  return res.data;
}

export async function deleteRpmBiPreset(id) {
  const res = await api.delete(`/rpm/bi/presets/${id}`);
  return res.data;
}


export const useRpmBiStageInspector = (step, f, enabled = true) =>
  useApiQuery("/rpm/bi/funnel/stage-inspector", {
    params: step ? { step, ...(biParams(f) || {}) } : undefined,
    enabled: Boolean(step) && enabled,
  });

export const useRpmBiLenderCompare = (f) =>
  useApiQuery("/rpm/bi/lenders/compare", { params: biParams(f) });

export const useRpmBiCohorts = (anchor, f, months = 8) =>
  useApiQuery("/rpm/bi/cohorts", {
    params: { anchor, months, ...(biParams(f) || {}) },
  });

export const useRpmBiTableHealth = () =>
  useApiQuery("/rpm/bi/tables/health", { refresh: false });

export const useRpmBiExplorer = ({ dataset = "applications", filter = {}, q = "", sort, dir = "desc", page = 1, pageSize = 25 } = {}) =>
  useApiQuery("/rpm/bi/explorer", {
    params: clean({
      dataset,
      q: q || undefined,
      sort,
      dir,
      page,
      page_size: pageSize,
      ...(biParams(filter) || {}),
    }),
  });

export const useRpmBiJourneyTimeline = (identifier) =>
  useApiQuery(identifier ? `/rpm/bi/journey/${encodeURIComponent(identifier)}` : null, {
    enabled: Boolean(identifier),
    refresh: false,
  });

export async function downloadRpmBiExport({ format = "csv", dataset = "applications", filter = {}, q = "", sort, dir = "desc", maxRows = 3000 } = {}) {
  const res = await api.get("/rpm/bi/exports", {
    params: clean({
      format,
      dataset,
      q: q || undefined,
      sort,
      dir,
      max_rows: maxRows,
      ...(biParams(filter) || {}),
    }),
    responseType: "blob",
  });
  const m = /filename="?([^";]+)"?/i.exec(res.headers?.["content-disposition"] || "");
  triggerBlobDownload(res.data, m ? m[1] : `rapidmoney_${dataset}.${format}`);
}

/**
 * Lender limits — configured ceilings against money actually disbursed.
 * Not lender-filtered: the page is the comparison across lenders.
 */
export const useRpmLenderLimits = (f) =>
  useApiQuery("/rpm/lending/limits", { params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }) });

/* Channel partners. Dates only — a partner is not a lender, and filtering the
   league by lender would answer a different question. */
export const useRpmPartnerSummary = (f) =>
  useApiQuery("/rpm/partners/summary", { params: channelParams(f) });

export const useRpmPartnerDaily = (f) =>
  useApiQuery("/rpm/partners/daily", { params: channelParams(f) });

export const useRpmPartnerPayouts = (f, limit = 40) =>
  useApiQuery("/rpm/partners/payouts", { params: { ...(channelParams(f) || {}), limit } });

/* The live "today" dashboard. Polls, because the page's whole claim is that
   it is current; REFRESH.live is the shared fast cadence. */
export const useRpmTodaySnapshot = () => useApiQuery("/rpm/today/snapshot");
export const useRpmTodayBreakdown = () => useApiQuery("/rpm/today/breakdown");
export const useRpmTodayHourly = () => useApiQuery("/rpm/today/hourly");
export const useRpmTodayFeesHourly = () => useApiQuery("/rpm/today/fees-hourly");
export const useRpmHourlyCompare = (params) => useApiQuery("/rpm/today/hourly-compare", { params, retry: false });

/* Repeat customers. Dates only — a customer can repay one lender and return
   through another, so a lender filter would drop the journeys worth seeing. */
export const useRpmRepeatFunnel = (f) =>
  useApiQuery("/rpm/funnel/repeat", { params: channelParams(f) });

export const useRpmRepeatGap = (f) =>
  useApiQuery("/rpm/funnel/repeat-gap", { params: channelParams(f) });


/* Acquisition channels for the filter dropdown. Scoped to channels that
   actually produced loans, so every option matches something. */
export const useRpmChannels = () =>
  useApiQuery("/rpm/channels", REFERENCE_QUERY);

/* Sequential drop-off from the assessment fee to disbursement. */
export const useRpmSequentialFunnel = (f) =>
  useApiQuery("/rpm/funnel/sequential", { params: channelParams(f) });

/* ── Shared filter bar (24-Dec-2026, contract F) ─────────────────────────── */

/* Dropdown options, groups first. Accepts the old [{channel, loans}] shape
   too, so the bar works before and after the backend change. */
/* No dates: one shared list (the backend's all-time busiest channels), so a
   date change neither refetches it nor drops a channel already selected.
   Per-window counts are on the Channels page. */
export const useRpmChannelOptions = () =>
  useApiQuery("/rpm/channels", { ...REFERENCE_QUERY, select: normaliseChannelOptions });

/* {endpoint_path: {lender, channel, note}}; 404 until the backend ships it --
   the bar then falls back to each page's own declaration. */
export const useRpmFilterSupportMap = () =>
  useApiQuery("/rpm/meta/filter-support", { ...REFERENCE_QUERY, retry: false });

/* ── Channel groups (contract G) ─────────────────────────────────────────── */

export const useRpmChannelGroups = () =>
  useApiQuery("/rpm/channel-groups", { refresh: false, retry: false });

/* Every raw channel seen in the window, with counts, variants and its group. */
export const useRpmRawChannels = (f) =>
  useApiQuery("/rpm/channels/raw", { params: dateParams(f), refresh: false, retry: false });

export async function createRpmChannelGroup(body) {
  const res = await api.post("/rpm/channel-groups", body);
  return res.data;
}

export async function updateRpmChannelGroup(id, body) {
  const res = await api.put(`/rpm/channel-groups/${id}`, body);
  return res.data;
}

export async function deleteRpmChannelGroup(id) {
  const res = await api.delete(`/rpm/channel-groups/${id}`);
  return res.data;
}

export async function suggestRpmChannelGroups(f) {
  const res = await api.post("/rpm/channel-groups/suggest", null, { params: dateParams(f) });
  return res.data;
}

/* ── Movement today (contract M) ─────────────────────────────────────────── */

export const useRpmMovement = (date, f) =>
  useApiQuery("/rpm/funnel/movement", {
    params: clean({ date, lender: f?.lender, channel: f?.channel }), retry: false,
  });

export const useRpmMovementDaily = (f) =>
  useApiQuery("/rpm/funnel/movement/daily", { params: channelParams(f), refresh: false, retry: false });

/* ── Executive overview (contract O) ─────────────────────────────────────── */

export const useRpmExecOverview = (f, { basis = "event", asOf = "now" } = {}) =>
  useApiQuery("/rpm/overview/exec", {
    params: { ...(channelParams(f) || {}), basis, as_of: asOf }, retry: false,
  });

/* ── Cready BRE (spec C) ─────────────────────────────────────────────────── */

export const useRpmCreadyBre = (f) =>
  useApiQuery("/rpm/bre/cready", { params: channelParams(f), refresh: false, retry: false });

// ── 29-Dec-2026 issue list (components/InsightTables.jsx) ──────────────────
const lenderChannel = (f) => clean({ lender: f?.lender, channel: f?.channel });

/** Payouts the lender accepted today; the disbursal date arrives later. */
export const useRpmSentToLender = (f) => useApiQuery("/rpm/today/sent-to-lender", { params: lenderChannel(f) });
export const useRpmTurnaround = (f) => useApiQuery("/rpm/disbursals/turnaround", { params: channelParams(f) });
export const useRpmBacklog = (f) => useApiQuery("/rpm/disbursals/backlog", { params: lenderChannel(f) });
export const useRpmSegments = (f) => useApiQuery("/rpm/customers/segments", { params: channelParams(f) });
export const useRpmDeclineSplit = (f) => useApiQuery("/rpm/rejections/decline-split", { params: channelParams(f) });
export const useRpmApiFailures = () => useApiQuery("/rpm/ops/api/failures", { refresh: REFRESH.slow });
export const useRpmTagQuality = (f) =>
  useApiQuery("/rpm/channels/tag-quality", { params: params({ dateFrom: f?.dateFrom, dateTo: f?.dateTo }), refresh: REFRESH.slow });

/* ── BRD v1.0 reports (29-Dec-2026) ─────────────────────────────────────── */
const report = (path) => (f, opts) => useApiQuery(`/rpm/reports/${path}`, { params: channelParams(f), refresh: REFRESH.slow, ...opts });
export const useRpmSignupToFee = report("signup-to-fee");
export const useRpmFeeAttribution = report("fee-attribution");
export const useRpmFeeAttempts = report("fee-attempts");
export const useRpmFeeToDisbursal = report("fee-to-disbursal");
export const useRpmHourly = report("hourly");
export const useRpmProfile = report("profile");
export const useRpmPaymentBehaviour = report("payment-behaviour");
export const useRpmFreshRepeat = report("fresh-repeat");
export const useRpmRejectionCategories = report("rejection-categories");
export const useRpmStageTime = report("stage-time");
export const useRpmWaiting = (f) => useApiQuery("/rpm/reports/waiting", { params: lenderChannel(f), refresh: REFRESH.slow });
export const useRpmSharedMobiles = () => useApiQuery("/rpm/reports/shared-mobiles", { refresh: REFRESH.off });
export const useRpmExceptions = () => useApiQuery("/rpm/reports/exceptions", { refresh: REFRESH.slow });
export const useRpmDataChecks = (enabled) => useApiQuery("/rpm/reports/data-checks", { refresh: REFRESH.off, enabled });
export const useRpmAlerts = () => useApiQuery("/rpm/reports/alerts", { refresh: REFRESH.slow });
export const useRpmJourneyStages = () => useApiQuery("/rpm/reports/journey-stages", { refresh: REFRESH.off });
export const saveRpmAlertLimits = (limits) => api.put("/rpm/reports/alerts/limits", { limits }).then((r) => r.data);
export const saveRpmJourneyStages = (lender, stages) =>
  api.put("/rpm/reports/journey-stages", { lender, stages }).then((r) => r.data);
