/*
 * Which /api/rpm endpoints honour the Lender and Channel filters, as the
 * backend stood at the 24-Dec-2026 snapshot (read from routers/rpm.py).
 *
 * The shared filter bar merges GET /api/rpm/meta/filter-support (contract F)
 * OVER this map, so once the backend ships the meta endpoint its answer wins;
 * until then the bar still never shows a control that does nothing.
 *
 * {path: {lender, channel, note}}
 */
const LC = { lender: true, channel: true };
const L_ = { lender: true, channel: false };
const _C = { lender: false, channel: true };
const __ = { lender: false, channel: false };
const CMP = (what) => ({ lender: false, channel: true, note: `${what}: a comparison across lenders, not lender-filtered` });

export const DEFAULT_FILTER_SUPPORT = {
  "/rpm/reports/signup-to-fee": { ..._C, note: "a sign-up has no lender yet" },
  "/rpm/reports/fee-attribution": LC,
  "/rpm/reports/fee-attempts": LC,
  "/rpm/reports/fee-to-disbursal": LC,
  "/rpm/reports/hourly": LC,
  "/rpm/reports/profile": LC,
  "/rpm/reports/payment-behaviour": LC,
  "/rpm/reports/fresh-repeat": LC,
  "/rpm/reports/rejection-categories": LC,
  "/rpm/reports/stage-time": LC,
  "/rpm/reports/waiting": LC,
  "/rpm/overview": LC,
  "/rpm/flow": LC,
  "/rpm/flow/rejections": LC,
  "/rpm/flow/by-lender": CMP("lender table"),
  "/rpm/flow/by-source": { ...L_, note: "one row per source, so not channel-filtered" },
  "/rpm/status-breakdown": LC,
  "/rpm/lenders/performance": CMP("lender table"),
  "/rpm/trends/daily": LC,
  "/rpm/kyc/funnel": LC,
  "/rpm/rejections/overview": LC,
  "/rpm/rejections/reasons": LC,
  "/rpm/rejections/by-lender": CMP("rejections by lender"),
  "/rpm/rejections/trend": LC,
  // 24-Dec backend (API_CHANGES F): the attribution tables honour both.
  "/rpm/sources/performance": LC,
  "/rpm/campaigns/performance": LC,
  "/rpm/campaigns/stages": LC,
  "/rpm/campaigns/feed": { ...__, note: "message campaigns: sent to a phone list, not tied to a lender or partner" },
  "/rpm/sources/medium": LC,
  "/rpm/sources/totals": LC,
  "/rpm/repayments/overview": LC,
  "/rpm/repayments/ageing": LC,
  "/rpm/repayments/trend": LC,
  "/rpm/repayments/by-lender": CMP("repayments by lender"),
  "/rpm/repayments/modes": { ..._C, note: "payment modes: not lender-filtered" },
  "/rpm/lenders/scorecard": { ...__, note: "lender scorecard: a comparison across lenders, dates only" },
  "/rpm/lenders/trend": { ...__, note: "lender trend: dates only" },
  "/rpm/executive/summary": LC,
  "/rpm/disbursals/summary": LC,
  "/rpm/disbursals/ticket-bands": LC,
  "/rpm/disbursals/banks": LC,
  "/rpm/disbursals/daily": LC,
  "/rpm/disbursals/turnaround": LC,
  "/rpm/disbursals/backlog": LC,
  "/rpm/today/sent-to-lender": LC,
  "/rpm/customers/segments": LC,
  "/rpm/rejections/decline-split": LC,
  "/rpm/ops/api/failures": { ...__, note: "last 24 hours, all lenders" },
  "/rpm/channels/tag-quality": { ...__, note: "campaign link tags: whole business" },
  "/rpm/customers/summary": LC,
  "/rpm/customers/repeat-bands": LC,
  "/rpm/customers/new-vs-returning": LC,
  "/rpm/customers/profile": { ..._C, note: "customer profile: not lender-filtered" },
  "/rpm/leads": { ...L_, note: "lead list: not channel-filtered" },
  "/rpm/journey/funnel": LC,
  "/rpm/journey/conversion": LC,
  "/rpm/af/summary": LC,
  "/rpm/af/by-lender": CMP("fees by lender"),
  "/rpm/af/daily": LC,
  "/rpm/af/by-platform": LC,
  "/rpm/af/repeat-bands": LC,
  "/rpm/journey/in-funnel": LC,
  "/rpm/performance/target": { ...L_, note: "targets: not channel-filtered" },
  "/rpm/performance/daily": LC,
  "/rpm/performance/monthly": LC,
  "/rpm/performance/quarterly": LC,
  "/rpm/performance/yearly": LC,
  "/rpm/collections/mis/overview": L_,
  "/rpm/collections/mis/dues": L_,
  "/rpm/collections/mis/same-day": L_,
  "/rpm/collections/mis/progress": L_,
  "/rpm/collections/mis/overdue": L_,
  "/rpm/collections/mis/payments": L_,
  "/rpm/collections/mis/npa": L_,
  "/rpm/collections/servicing": L_,
  "/rpm/collections/npa": L_,
  "/rpm/collections/npa/accounts": L_,
  "/rpm/collections/alloc": L_,
  "/rpm/money/economics": L_,
  "/rpm/money/forecast": L_,
  "/rpm/records/standards": L_,
  "/rpm/ops/api": L_,
  "/rpm/ops/bre": L_,
  "/rpm/bi/lenders/compare": L_,
  "/rpm/lending/limits": { ...__, note: "lender limits: a comparison across lenders, dates only" },
  "/rpm/partners/summary": { ...__, note: "channel partners: dates only" },
  "/rpm/partners/daily": { ...__, note: "channel partners: dates only" },
  "/rpm/partners/payouts": { ...__, note: "partner payouts: dates only" },
  "/rpm/today/snapshot": { ...__, note: "live today: whole book, no filters" },
  "/rpm/today/breakdown": { ...__, note: "live today: whole book, no filters" },
  "/rpm/today/hourly": { ...__, note: "live today: whole book, no filters" },
  "/rpm/funnel/repeat": LC,
  "/rpm/customers/repeat": LC,
  "/rpm/funnel/repeat-gap": { ..._C, note: "repeat gap: not lender-filtered" },
  "/rpm/funnel/sequential": { ..._C, note: "sequential drop-off: not lender-filtered" },
  // /bi/* take lender and channel (channel mapped onto partners), API_CHANGES F.
  "/rpm/bi/cohorts": LC,
  "/rpm/bi/explorer": LC,
  "/rpm/bi/tables/health": { ...__, note: "table health: whole database" },
  // 24-Dec-2026 contract (new endpoints): honour both by design.
  "/rpm/overview/exec": LC,
  "/rpm/funnel/movement": LC,
  "/rpm/funnel/movement/daily": LC,
  "/rpm/bre/cready": LC,
  "/rpm/channels/raw": { ...__, note: "the grouping screen lists every channel" },
};

/** Server map over the default map (server wins per path). */
export function mergeSupportMaps(serverMap) {
  const out = { ...DEFAULT_FILTER_SUPPORT };
  if (serverMap && typeof serverMap === "object" && !Array.isArray(serverMap)) {
    for (const [k, v] of Object.entries(serverMap)) {
      const key = String(k).replace(/^\/api/, "");
      if (v && typeof v === "object") out[key] = v;
    }
  }
  return out;
}
