/**
 * Module catalogue: mirror of backend app/auth/modules.py (keys MUST match).
 * A page shows when the user holds its permission AND its module. The
 * backend enforces both; these checks only decide what to render.
 */
export const MODULES = [
  { key: "overview", label: "Dashboard", group: "Overview" },
  { key: "business", label: "Business", group: "Lending intelligence" },
  { key: "sources", label: "Sources & lenders", group: "Lending intelligence" },
  { key: "journey", label: "Journey", group: "Lending intelligence" },
  { key: "collections", label: "Collections", group: "Lending intelligence" },
  { key: "money", label: "Money", group: "Lending intelligence" },
  { key: "records", label: "Records", group: "Lending intelligence" },
  { key: "analytics", label: "Analytics", group: "Classic dashboards" },
  { key: "metrics", label: "Key metrics", group: "Classic dashboards" },
  { key: "admin", label: "Administration", group: "Admin" },
];

export const MODULE_KEYS = MODULES.map((m) => m.key);
export const DEFAULT_MODULES = MODULE_KEYS.filter((k) => k !== "admin");

/**
 * Page permission -> module, mirror of backend _PAGES_BY_MODULE (page
 * permissions only). Sidebar sections no longer map 1:1 to modules (11-Dec
 * regroup: e.g. Journey holds journey, metrics and analytics pages), so the
 * module gate is per sidebar ITEM: routes.jsx sets item.modules from its
 * permission(s) and Layout shows the item when one of them is allocated.
 * Admin permissions (users.*, roles.*, audit.view) belong to no module.
 */
const PAGES_BY_MODULE = {
  overview: ["dash.overview"],
  business: ["dash.executive_overview", "dash.target", "dash.daily", "dash.monthly", "dash.quarterly",
    "dash.yearly"],
  sources: ["dash.campaigns", "dash.channels", "dash.lender", "dash.matrix", "dash.limits"],
  journey: ["dash.dayfunnel", "dash.funnel_tat", "dash.af", "dash.segments", "dash.repeat", "dash.infunnel"],
  collections: ["dash.collections", "dash.servicing_collections", "dash.npa", "dash.alloc", "dash.collections_mis"],
  money: ["dash.economics", "dash.forecast"],
  records: ["dash.leads", "dash.standards", "dash.api", "dash.rules"],
  analytics: ["dash.funnel", "dash.campaign", "dash.utm", "dash.dropoff", "dash.credit", "dash.bre"],
  metrics: ["dash.signups", "dash.kyc", "dash.fees", "dash.disbursements", "dash.rejections",
    "dash.repayments"],
};

export const PERMISSION_MODULE = Object.fromEntries(
  Object.entries(PAGES_BY_MODULE).flatMap(([module, perms]) => perms.map((p) => [p, module])),
);

/** Modules behind a list of page permissions (unique, catalogue order). */
export function modulesFor(permissions) {
  const wanted = new Set((permissions || []).map((p) => PERMISSION_MODULE[p]).filter(Boolean));
  return MODULE_KEYS.filter((k) => wanted.has(k));
}

export function sanitizeModules(keys) {
  const wanted = new Set(keys || []);
  return MODULE_KEYS.filter((k) => wanted.has(k));
}
