/*
 * RapidMoney analytics API (/api/rpm/*).
 *
 * Every hook takes the same filter object so the KPI cards, the charts and the
 * tables on a page move together: { dateFrom, dateTo, lender }. Omitting the
 * dates means all history, which is what the backend does too.
 */
import api from "@/lib/apiClient";
import useApiQuery from "@/hooks/useApiQuery";
import { triggerBlobDownload } from "@/features/intel/api";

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

export const useRpmFilters = () => useApiQuery("/rpm/filters");

export const useRpmOverview = (f) =>
  useApiQuery("/rpm/overview", { params: channelParams(f) });

export const useRpmStatusBreakdown = (f) =>
  useApiQuery("/rpm/status-breakdown", { params: channelParams(f) });

/** Lender comparison: deliberately NOT lender-filtered — it is the comparison. */
export const useRpmLenderPerformance = (f) =>
  useApiQuery("/rpm/lenders/performance", {
    // Dates + channel, but never lender: this table IS the lender comparison.
    params: channelParams({ dateFrom: f?.dateFrom, dateTo: f?.dateTo, channel: f?.channel }),
  });

export const useRpmDailyTrend = (f) =>
  useApiQuery("/rpm/trends/daily", { params: channelParams(f) });

export const useRpmKycFunnel = (f) =>
  useApiQuery("/rpm/kyc/funnel", { params: params(f) });

export const useRpmRejectionOverview = (f) =>
  useApiQuery("/rpm/rejections/overview", { params: params(f) });

export const useRpmRejectionReasons = (f) =>
  useApiQuery("/rpm/rejections/reasons", { params: params(f) });

/** Lender comparison: deliberately not lender-filtered. */
export const useRpmRejectionByLender = (f) =>
  useApiQuery("/rpm/rejections/by-lender", {
    params: params({ dateFrom: f?.dateFrom, dateTo: f?.dateTo }),
  });

export const useRpmRejectionTrend = (f) =>
  useApiQuery("/rpm/rejections/trend", { params: params(f) });

/* Attribution is not lender-filtered: a source brings in a visitor long before
   a lender is involved, so narrowing by lender would judge sources on a slice
   of their own work. These take dates only. */
/* Channel is NOT part of the shared `params`: most endpoints do not accept
   it, and sending it everywhere would let a page show a channel control whose
   value never reaches a query that uses it. Hooks whose endpoint honours
   channel opt in through `channelParams`. */
export const channelParams = (f) => {
  const p = params(f) || {};
  if (f?.channel) p.channel = f.channel;
  return Object.keys(p).length ? p : undefined;
};

const dateParams = (f) => params({ dateFrom: f?.dateFrom, dateTo: f?.dateTo });

export const useRpmSourceTotals = (f) =>
  useApiQuery("/rpm/sources/totals", { params: dateParams(f) });

export const useRpmSourcePerformance = (f) =>
  useApiQuery("/rpm/sources/performance", { params: dateParams(f) });

export const useRpmCampaignPerformance = (f) =>
  useApiQuery("/rpm/campaigns/performance", { params: dateParams(f) });

export const useRpmMediumPerformance = (f) =>
  useApiQuery("/rpm/sources/medium", { params: dateParams(f) });

export const useRpmRepaymentOverview = (f) =>
  useApiQuery("/rpm/repayments/overview", { params: params(f) });

/** The book is a position, not a flow — no date range, lender only. */
export const useRpmRepaymentAgeing = (f) =>
  useApiQuery("/rpm/repayments/ageing", { params: f?.lender ? { lender: f.lender } : undefined });

export const useRpmRepaymentTrend = (f) =>
  useApiQuery("/rpm/repayments/trend", { params: params(f) });

export const useRpmRepaymentByLender = (f) =>
  useApiQuery("/rpm/repayments/by-lender", { params: dateParams(f) });

export const useRpmRepaymentModes = (f) =>
  useApiQuery("/rpm/repayments/modes", { params: dateParams(f) });

/** Lender comparison pages: never lender-filtered, dates only. */
export const useRpmLenderScorecard = (f) =>
  useApiQuery("/rpm/lenders/scorecard", { params: dateParams(f) });

export const useRpmLenderTrend = (f) =>
  useApiQuery("/rpm/lenders/trend", { params: dateParams(f) });



export const useRpmDisbursalSummary = (f) =>
  useApiQuery("/rpm/disbursals/summary", { params: params(f) });

export const useRpmDisbursalTicketBands = (f) =>
  useApiQuery("/rpm/disbursals/ticket-bands", { params: params(f) });

export const useRpmDisbursalBanks = (f) =>
  useApiQuery("/rpm/disbursals/banks", { params: params(f) });

export const useRpmDisbursalDaily = (f) =>
  useApiQuery("/rpm/disbursals/daily", { params: params(f) });

export const useRpmCustomerSummary = (f) =>
  useApiQuery("/rpm/customers/summary", { params: params(f) });

/** Repeat behaviour is life-to-date — lender only, no dates. */
export const useRpmCustomerRepeatBands = (f) =>
  useApiQuery("/rpm/customers/repeat-bands", { params: f?.lender ? { lender: f.lender } : undefined });

export const useRpmCustomerNewVsReturning = (f) =>
  useApiQuery("/rpm/customers/new-vs-returning", { params: params(f) });

export const useRpmCustomerProfile = (f) =>
  useApiQuery("/rpm/customers/profile", { params: dateParams(f) });

/**
 * Lead explorer — the one record-level endpoint. It takes paging and a search
 * term on top of the shared filter. useApiQuery already keeps the previous
 * page on screen while the next loads, so paging never blanks the table.
 */
export const useRpmLeads = (f, { status, q, limit = 50, offset = 0 } = {}) =>
  useApiQuery("/rpm/leads", {
    params: { ...(params(f) || {}), ...(status ? { status } : {}), ...(q ? { q } : {}), limit, offset },
  });

export const useRpmJourneyFunnel = (f) =>
  useApiQuery("/rpm/journey/funnel", { params: params(f) });

export const useRpmJourneyConversion = (f) =>
  useApiQuery("/rpm/journey/conversion", { params: params(f) });

export const useRpmAfSummary = (f) =>
  useApiQuery("/rpm/af/summary", { params: params(f) });

/** Lender comparison: deliberately not lender-filtered. */
export const useRpmAfByLender = (f) =>
  useApiQuery("/rpm/af/by-lender", { params: dateParams(f) });

export const useRpmAfDaily = (f) =>
  useApiQuery("/rpm/af/daily", { params: params(f) });

export const useRpmAfByPlatform = (f) =>
  useApiQuery("/rpm/af/by-platform", { params: params(f) });

export const useRpmAfRepeatBands = (f) =>
  useApiQuery("/rpm/af/repeat-bands", { params: params(f) });

/** Live stock — ignores date filter, lender only. */
export const useRpmInFunnelNow = (f) =>
  useApiQuery("/rpm/journey/in-funnel", { params: f?.lender ? { lender: f.lender } : undefined });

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

export const useRpmEconomics = (p) =>
  useApiQuery("/rpm/money/economics", { params: clean(p) });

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
  useApiQuery("/rpm/lending/limits", { params: dateParams(f) });

/* Channel partners. Dates only — a partner is not a lender, and filtering the
   league by lender would answer a different question. */
export const useRpmPartnerSummary = (f) =>
  useApiQuery("/rpm/partners/summary", { params: dateParams(f) });

export const useRpmPartnerDaily = (f) =>
  useApiQuery("/rpm/partners/daily", { params: dateParams(f) });

export const useRpmPartnerPayouts = (f, limit = 40) =>
  useApiQuery("/rpm/partners/payouts", { params: { ...(dateParams(f) || {}), limit } });

/* The live "today" dashboard. Polls, because the page's whole claim is that
   it is current; REFRESH.live is the shared fast cadence. */
export const useRpmTodaySnapshot = () => useApiQuery("/rpm/today/snapshot");
export const useRpmTodayBreakdown = () => useApiQuery("/rpm/today/breakdown");
export const useRpmTodayHourly = () => useApiQuery("/rpm/today/hourly");

/* Repeat customers. Dates only — a customer can repay one lender and return
   through another, so a lender filter would drop the journeys worth seeing. */
export const useRpmRepeatFunnel = (f) =>
  useApiQuery("/rpm/funnel/repeat", { params: dateParams(f) });

export const useRpmRepeatGap = (f) =>
  useApiQuery("/rpm/funnel/repeat-gap", { params: dateParams(f) });


/* Acquisition channels for the filter dropdown. Scoped to channels that
   actually produced loans, so every option matches something. */
export const useRpmChannels = (f) =>
  useApiQuery("/rpm/channels", { params: dateParams(f) });

/* Sequential drop-off from the assessment fee to disbursement. */
export const useRpmSequentialFunnel = (f) =>
  useApiQuery("/rpm/funnel/sequential", { params: dateParams(f) });
