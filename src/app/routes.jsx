import { lazy } from "react";
import {
  Ban,
  Banknote,
  FileClock,
  Funnel,
  HandCoins,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  UserCog,
  Workflow,
} from "lucide-react";
import { INTEL_GROUPS, INTEL_PAGES, INTEL_PAGES_BY_KEY } from "@/features/intel/pages";
import { modulesFor } from "@/lib/modules";

/** Lazy page whose chunk can be fetched ahead of navigation (sidebar hover). */
function page(loader) {
  const Component = lazy(loader);
  Component.preload = loader;
  return Component;
}

// Lazy like every other page: the Overview pulls in recharts (~400 kB),
// which must not load with the login page.
const OverviewPage = page(() => import("@/features/overview/pages/OverviewPage"));
const IntelPageLazy = page(() => import("@/features/intel/pages/IntelPage"));
const RulesPageLazy = page(() => import("@/features/intel/pages/RulesPage"));
const TabbedPageLazy = page(() => import("@/components/TabbedPage"));

const FunnelPage = page(() => import("@/features/analytics/pages/FunnelPage"));
const CampaignPage = page(() => import("@/features/analytics/pages/CampaignPage"));
const CreditScorePage = page(() => import("@/features/analytics/pages/CreditScorePage"));
const FeesPage = page(() => import("@/features/metrics/pages/FeesPage"));
const RejectionsPage = page(() => import("@/features/metrics/pages/RejectionsPage"));
const RepaymentModesPanel = page(() => import("@/features/metrics/components/RepaymentModesPanel"));

/** Gate fields of an item from its permission(s): permission / anyPermission + modules. */
function gate(perms) {
  const list = [...new Set(perms)];
  return list.length === 1
    ? { permission: list[0], modules: modulesFor(list) }
    : { anyPermission: list, modules: modulesFor(list) };
}

/** Sidebar item for one intel page (label/icon/permission from pages.js). */
function intelItem(key, overrides = {}) {
  const p = INTEL_PAGES_BY_KEY[key];
  return {
    path: p.path,
    label: p.label,
    icon: p.icon,
    intelKey: key,
    ...gate([p.permission]),
    Component: p.isRules ? RulesPageLazy : IntelPageLazy,
    ...overrides,
  };
}

/** A tab showing an intel page. */
function intelTab(key, tabKey, label) {
  const p = INTEL_PAGES_BY_KEY[key];
  return { key: tabKey, label: label || p.label, permission: p.permission, intelKey: key,
    Component: IntelPageLazy, props: { pageKey: key } };
}

/** A tab showing a classic page. */
function classicTab(tabKey, label, permission, Component) {
  return { key: tabKey, label, permission, Component, props: {} };
}

/**
 * One sidebar page made of tabs (?tab=<key>; the first tab is the default).
 * Visible to a user holding ANY tab's permission; TabbedPage shows only the
 * tabs they hold.
 */
function tabbed({ path, label, icon, tabs }) {
  const Component = (props) => <TabbedPageLazy tabs={tabs} {...props} />;
  Component.displayName = `Tabbed(${label})`;
  Component.preload = () => Promise.all([TabbedPageLazy.preload(), tabs[0].Component.preload?.()]);
  return { path, label, icon, tabs, ...gate(tabs.map((t) => t.permission)), Component };
}

// ── Pages built from several old pages ──────────────────────────────────────

const OVERVIEW = {
  path: "/",
  label: "Overview",
  icon: LayoutDashboard,
  end: true,
  // Live today strip (dash.overview) + Executive overview (dash.executive_overview).
  ...gate(["dash.overview", INTEL_PAGES_BY_KEY.overview.permission]),
  Component: OverviewPage,
};

const CHANNELS = tabbed({
  path: "/intel/channels",
  label: "Channels",
  icon: INTEL_PAGES_BY_KEY.channels.icon,
  tabs: [intelTab("channels", "performance"), intelTab("matrix", "by-lender")],
});

const CAMPAIGNS = tabbed({
  path: "/campaigns",
  label: "Campaigns",
  icon: MessageSquare,
  tabs: [
    classicTab("delivery", "Delivery", "dash.campaign", CampaignPage),
    intelTab("campaigns", "outcomes", "Outcomes & cost"),
  ],
});

const FUNNEL = tabbed({
  path: "/intel/funnel",
  label: "Funnel",
  icon: INTEL_PAGES_BY_KEY.funnel.icon,
  tabs: [
    intelTab("funnel", "turnaround"),
    intelTab("dayfunnel", "by-day", "By day"),
  ],
});

/**
 * Conversion funnel: the AF-paid cohort funnel, the sign-up cohort table and
 * the standing of AF-paid applications, with the Total / Fresh / Repeat user
 * filter. 15-Dec-2026: back to its own sidebar page under Journey. The
 * 11-Dec regroup had folded it into /intel/funnel as a third tab, where it
 * was easy to miss -- it answers a different question from Turnaround and
 * By day, and it is the page people go looking for by name.
 */
const CONVERSION_FUNNEL = {
  path: "/funnel",
  label: "Conversion funnel",
  icon: Funnel,
  ...gate(["dash.funnel"]),
  Component: FunnelPage,
};

const FEES = tabbed({
  path: "/intel/af",
  label: "Assessment fees",
  icon: INTEL_PAGES_BY_KEY.af.icon,
  tabs: [
    intelTab("af", "attribution"),
    classicTab("fee-collection", "Fee collection (daily · hourly · lender)", "dash.fees", FeesPage),
  ],
});

const REJECTIONS = tabbed({
  path: "/rejections",
  label: "Rejections",
  icon: Ban,
  tabs: [
    classicTab("analysis", "Rejection analysis", "dash.rejections", RejectionsPage),
    classicTab("credit-score", "Credit score", "dash.credit", CreditScorePage),
  ],
});

const CUSTOMERS = tabbed({
  path: "/intel/segments",
  label: "Customers",
  icon: INTEL_PAGES_BY_KEY.segments.icon,
  tabs: [intelTab("segments", "segments"), intelTab("repeat", "repeat")],
});

// Collections MIS (15-Dec-2026): the collections team's portal (mis_portal
// /quickmoney/collections), QuickMoney only. One page, eight tabs; the shared
// selection (lender, due range, as of) lives in features/collections/lib/filters.
const collTab = (key, label, loader) => classicTab(key, label, "dash.collections_mis", page(loader));
const COLLECTIONS_MIS = tabbed({
  path: "/collections",
  label: "Collections MIS",
  icon: HandCoins,
  tabs: [
    collTab("overview", "Overview", () => import("@/features/collections/pages/OverviewTab")),
    collTab("month-wise", "Month-wise", () => import("@/features/collections/pages/DuesTab").then((m) => ({ default: m.MonthWiseTab }))),
    collTab("day-wise", "Day-wise", () => import("@/features/collections/pages/DuesTab").then((m) => ({ default: m.DayWiseTab }))),
    collTab("same-day", "Same day comparison", () => import("@/features/collections/pages/SameDayTab")),
    collTab("recovery", "Recovery progress", () => import("@/features/collections/pages/RecoveryTab")),
    collTab("overdue", "Overdue", () => import("@/features/collections/pages/OverdueTab")),
    collTab("payments", "Payments & auto-debit", () => import("@/features/collections/pages/PaymentsTab")),
    collTab("npa", "NPA & FLDG settlement", () => import("@/features/collections/pages/NpaTab")),
  ],
});

const COLLECTIONS = tabbed({
  path: "/intel/collections",
  label: "Collections",
  icon: INTEL_PAGES_BY_KEY.collections.icon,
  tabs: [
    intelTab("collections", "servicing"),
    classicTab("payments", "Payment mode & ticket size", "dash.repayments", RepaymentModesPanel),
  ],
});

const DISBURSALS = {
  path: "/disbursements",
  label: "Disbursals",
  icon: Banknote,
  ...gate(["dash.disbursements"]),
  Component: page(() => import("@/features/metrics/pages/DisbursementsPage")),
};

const BRE = {
  path: "/bre",
  label: "BRE",
  icon: Workflow,
  ...gate(["dash.bre"]),
  Component: page(() => import("@/features/analytics/pages/BrePage")),
};

// Admin pages: the permission alone decides (they belong to no module).
const ADMIN_ITEMS = [
  {
    path: "/admin/users",
    label: "Users",
    icon: UserCog,
    anyPermission: ["users.view"],
    Component: page(() => import("@/features/admin/pages/UsersPage")),
  },
  {
    path: "/admin/roles",
    label: "Roles",
    icon: KeyRound,
    anyPermission: ["roles.view"],
    Component: page(() => import("@/features/admin/pages/RolesPage")),
  },
  {
    path: "/admin/permissions",
    label: "Permission matrix",
    icon: ShieldCheck,
    anyPermission: ["roles.view"],
    Component: page(() => import("@/features/admin/pages/PermissionsPage")),
  },
  {
    path: "/admin/audit",
    label: "Audit Log",
    icon: FileClock,
    anyPermission: ["audit.view"],
    Component: page(() => import("@/features/admin/pages/AuditPage")),
  },
];

/**
 * Sidebar order per section (INTEL_GROUPS order). Entries are composite /
 * classic items or intel page keys. Intel pages hosted as a tab elsewhere are
 * listed in HOSTED. Any other intel page of a group that is not placed here
 * (e.g. a newly added one) is appended to the end of its section, so a new
 * pages.js entry shows up without touching this file.
 */
const SECTION_ITEMS = {
  Overview: [OVERVIEW],
  Performance: ["target", "daily", "monthly", "quarterly", "yearly"],
  Acquisition: [CHANNELS, CAMPAIGNS],
  Journey: [FUNNEL, CONVERSION_FUNNEL, FEES, REJECTIONS, CUSTOMERS],
  Lending: [DISBURSALS, ["lender", { label: "Lenders" }], "limits"],
  Collections: [COLLECTIONS_MIS, COLLECTIONS, "npa", "alloc"],
  Money: ["economics", "forecast"],
  Records: ["leads", "standards", "rules"],
  "Admin / Ops": ["api", BRE, ...ADMIN_ITEMS],
};

/** Intel pages that live inside another sidebar page (as a tab, or merged). */
export const HOSTED_INTEL_KEYS = new Set(
  [OVERVIEW, CHANNELS, CAMPAIGNS, FUNNEL, FEES, CUSTOMERS, COLLECTIONS]
    .flatMap((item) => (item.tabs || []).map((t) => t.intelKey))
    .concat(["overview"])
    .filter(Boolean),
);

function buildSection(group) {
  const items = (SECTION_ITEMS[group] || []).map((entry) => {
    if (typeof entry === "string") return intelItem(entry);
    if (Array.isArray(entry)) return intelItem(entry[0], entry[1]);
    return entry;
  });
  const placed = new Set(items.map((i) => i.intelKey).filter(Boolean));
  const extra = INTEL_PAGES.filter(
    (p) => p.group === group && !placed.has(p.key) && !HOSTED_INTEL_KEYS.has(p.key),
  ).map((p) => intelItem(p.key));
  // No section-level module gate: sections mix modules, so every item carries
  // its own (Layout drops a section whose items are all hidden).
  return { label: group, items: [...items, ...extra] };
}

/**
 * Single source of truth for navigation. The router and the sidebar both
 * read this. Sections: Overview · Performance · Acquisition · Journey ·
 * Lending · Collections · Money · Records · Admin / Ops.
 */
export const NAV_SECTIONS = INTEL_GROUPS.map(buildSection).filter((s) => s.items.length);

/**
 * Routed but deliberately absent from the sidebar (reachable by URL only).
 */
export const UNLISTED_ROUTES = [
  // KPI explorer: Overview cards -> KPI detail -> drill-down (filters in the URL).
  {
    path: "/kpi/:kpi",
    label: "KPI detail",
    permission: "dash.overview",
    Component: page(() => import("@/features/kpis/pages/KpiDetailPage")),
  },
  {
    path: "/kpi/:kpi/:dim",
    label: "KPI drill-down",
    permission: "dash.overview",
    Component: page(() => import("@/features/kpis/pages/KpiDrillPage")),
  },
];

/**
 * Old URLs -> where that content lives now (query string carried over; the
 * target's ?tab= wins). Bookmarks and shared links keep working.
 */
export const REDIRECTS = [
  { from: "/intel/overview", to: "/" },
  { from: "/business/executive-overview", to: "/" },
  { from: "/intel/matrix", to: "/intel/channels?tab=by-lender" },
  { from: "/signups", to: "/intel/channels" },
  { from: "/utm", to: "/intel/channels" },
  { from: "/campaign", to: "/campaigns?tab=delivery" },
  { from: "/intel/campaigns", to: "/campaigns?tab=outcomes" },
  { from: "/intel/dayfunnel", to: "/intel/funnel?tab=by-day" },
  { from: "/kyc", to: "/intel/funnel" },
  { from: "/dropoff", to: "/intel/funnel" },
  { from: "/fees", to: "/intel/af?tab=fee-collection" },
  { from: "/credit", to: "/rejections?tab=credit-score" },
  { from: "/intel/repeat", to: "/intel/segments?tab=repeat" },
  { from: "/repayments", to: "/intel/collections?tab=payments" },
];

export const APP_ROUTES = [...NAV_SECTIONS.flatMap((s) => s.items), ...UNLISTED_ROUTES];
