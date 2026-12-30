import { lazy } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  Banknote,
  Building2,
  Clock,
  Database,
  Gauge,
  Megaphone,
  Wallet,
  FileClock,
  Funnel,
  HandCoins,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
  UserCog,
  Users,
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
const RpmExecOverviewPage = page(() => import("@/features/rpm/pages/RpmExecOverviewPage"));
const RpmDashboardPage = page(() => import("@/features/rpm/pages/RpmDashboardPage"));
const RpmKycPage = page(() => import("@/features/rpm/pages/RpmKycPage"));
const RpmRejectionsPage = page(() => import("@/features/rpm/pages/RpmRejectionsPage"));
const RpmRepaymentsPage = page(() => import("@/features/rpm/pages/RpmRepaymentsPage"));
const RpmLendersPage = page(() => import("@/features/rpm/pages/RpmLendersPage"));
const RpmDisbursalsPage = page(() => import("@/features/rpm/pages/RpmDisbursalsPage"));
const RpmRepeatCustomersPage = page(() => import("@/features/rpm/pages/RpmRepeatCustomersPage"));
const RpmChannelHubPage = page(() => import("@/features/rpm/pages/RpmChannelHubPage"));
const RpmClosuresPage = page(() => import("@/features/rpm/pages/RpmClosuresPage"));
const RpmCohortPayPage = page(() => import("@/features/rpm/pages/RpmCohortPayPage"));
const RpmBreComparePage = page(() => import("@/features/rpm/pages/RpmBreComparePage"));
const RpmChannelsPage = page(() => import("@/features/rpm/pages/RpmChannelsPage"));
const RpmCampaignsPage = page(() => import("@/features/rpm/pages/RpmCampaignsPage"));
const RpmCampaignFunnelPage = page(() => import("@/features/rpm/pages/RpmCampaignFunnelPage"));
const RpmLenderLimitsPage = page(() => import("@/features/rpm/pages/RpmLenderLimitsPage"));
const RpmPartnersPage = page(() => import("@/features/rpm/pages/RpmPartnersPage"));
// BRD v1.0 reports (29-Dec-2026)
const RpmTimeTakenPage = page(() => import("@/features/rpm/pages/RpmTimeTakenPage"));
const RpmStagesPage = page(() => import("@/features/rpm/pages/RpmStagesPage"));
const RpmPaymentBehaviourPage = page(() => import("@/features/rpm/pages/RpmPaymentBehaviourPage"));
const RpmSourceQualityPage = page(() => import("@/features/rpm/pages/RpmSourceQualityPage"));
const RpmHourlyPage = page(() => import("@/features/rpm/pages/RpmHourlyPage"));
const RpmProfilePage = page(() => import("@/features/rpm/pages/RpmProfilePage"));
const RpmFreshRepeatPage = page(() => import("@/features/rpm/pages/RpmFreshRepeatPage"));
const RpmAlertsPage = page(() => import("@/features/rpm/pages/RpmAlertsPage"));
const RpmFunnelPage = page(() => import("@/features/rpm/pages/RpmFunnelPage"));
const RpmRegionPage = page(() => import("@/features/rpm/pages/RpmRegionPage"));
const RpmAssessmentFeesPage = page(() => import("@/features/rpm/pages/RpmAssessmentFeesPage"));
const RpmInFunnelPage = page(() => import("@/features/rpm/pages/RpmInFunnelPage"));
const RpmTargetPage = page(() => import("@/features/rpm/pages/RpmTargetPage"));
const RpmDailyPage = page(() => import("@/features/rpm/pages/RpmDailyPage"));
const RpmMonthlyPage = page(() => import("@/features/rpm/pages/RpmMonthlyPage"));
const RpmQuarterlyPage = page(() => import("@/features/rpm/pages/RpmQuarterlyPage"));
const RpmYearlyPage = page(() => import("@/features/rpm/pages/RpmYearlyPage"));
const RpmCollectionsMisPage = page(() => import("@/features/rpm/pages/RpmCollectionsMisPage"));
const RpmCollectionsPage = page(() => import("@/features/rpm/pages/RpmCollectionsPage"));
const RpmNpaPage = page(() => import("@/features/rpm/pages/RpmNpaPage"));
const RpmAllocPage = page(() => import("@/features/rpm/pages/RpmAllocPage"));
const RpmCohortsPage = page(() => import("@/features/rpm/pages/RpmCohortsPage"));
const RpmDatabaseHealthPage = page(() => import("@/features/rpm/pages/RpmDatabaseHealthPage"));
const RpmEconomicsPage = page(() => import("@/features/rpm/pages/RpmEconomicsPage"));
const RpmForecastPage = page(() => import("@/features/rpm/pages/RpmForecastPage"));
const RpmStandardsPage = page(() => import("@/features/rpm/pages/RpmStandardsPage"));
const RpmRulesPage = page(() => import("@/features/rpm/pages/RpmRulesPage"));
const RpmApiMonitoringPage = page(() => import("@/features/rpm/pages/RpmApiMonitoringPage"));
const RpmBrePage = page(() => import("@/features/rpm/pages/RpmBrePage"));
const RpmMovedTodayPage = page(() => import("@/features/rpm/pages/RpmMovedTodayPage"));
const RpmCreadyBrePage = page(() => import("@/features/rpm/pages/RpmCreadyBrePage"));
const RpmChannelGroupsPage = page(() => import("@/features/rpm/pages/RpmChannelGroupsPage"));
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
function tabbed({ path, label, icon, tabs, end }) {
  const Component = (props) => <TabbedPageLazy tabs={tabs} {...props} />;
  Component.displayName = `Tabbed(${label})`;
  Component.preload = () => Promise.all([TabbedPageLazy.preload(), tabs[0].Component.preload?.()]);
  return { path, label, icon, tabs, ...(end ? { end } : {}), ...gate(tabs.flatMap((t) => t.permission)), Component };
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

/*
 * RapidMoney pages. These read the lender's own database over /api/rpm.
 * The QuickMoney sections below still exist as routes, but they query the
 * old compatibility shim -- the Overview there takes ~42 s and renders
 * empty -- so the sidebar offers only these.
 *
 * 24-Dec-2026 regroup (RPM_REDESIGN_SPEC_24DEC2026): same look and flow order
 * as the QuickMoney redesign -- Overview · Performance · Acquire · Convert ·
 * Lend · Collect · Customers · Earn · Records & ops. Pages that answer the
 * same question from two angles became tabs of one sidebar entry; every old
 * URL redirects to its new home (REDIRECTS, ?tab= kept).
 */
/* Each page asks for its own permission (29-Dec-2026); the backend enforces the
   same map (PAGE_GATES in routers/rpm.py). Pages without one need dash.overview. */
const rpmTab = (key, label, Component, perm = "dash.overview", props = {}) => ({ ...classicTab(key, label, perm, Component), props });
const rpmPage = (path, label, icon, Component, perms = ["dash.overview"]) => ({
  path, label, icon, ...gate(perms), Component,
});

/* 30-Dec-2026: one section per team (Growth, Operations, Collections, Risk),
   so each team works in one place and nothing is listed twice. Old addresses
   redirect (REDIRECTS). */
const RPM_HOME = { ...rpmPage("/", "Overview", LayoutDashboard, RpmExecOverviewPage), end: true };

// ── Growth: channels, campaigns, funnel, bringing customers back ─────────────
const RPM_TRENDS = tabbed({
  path: "/rapidmoney/trends", label: "Trends", icon: TrendingUp,
  tabs: [
    rpmTab("daily", "Daily", RpmDailyPage),
    rpmTab("monthly", "Monthly", RpmMonthlyPage),
    rpmTab("quarterly", "Quarterly", RpmQuarterlyPage),
    rpmTab("yearly", "Yearly", RpmYearlyPage),
  ],
});
const RPM_CHANNELS = tabbed({
  path: "/rapidmoney/channels", label: "Channels and partners", icon: Megaphone,
  tabs: [
    rpmTab("channels", "Channels", RpmChannelHubPage, "dash.channels"),
    rpmTab("partners", "Partners and payout", RpmPartnersPage, ["dash.channels", "dash.campaigns"]),
    rpmTab("quality", "Lead quality", RpmSourceQualityPage, "dash.channels"),
    rpmTab("hours", "Hour and weekday", RpmHourlyPage, "dash.channels"),
    rpmTab("tags", "Mediums and tags", RpmChannelsPage, "dash.channels"),
  ],
});
const RPM_CAMPAIGNS = tabbed({
  path: "/rapidmoney/campaigns", label: "Campaigns", icon: MessageSquare,
  tabs: [
    rpmTab("stages", "Campaign stages", RpmCampaignsPage, "dash.campaigns"),
    rpmTab("funnel", "Campaign funnel", RpmCampaignFunnelPage, "dash.campaigns"),
  ],
});
const RPM_FUNNEL = tabbed({
  path: "/rapidmoney/funnel", label: "Funnel", icon: Funnel,
  tabs: [
    rpmTab("funnel", "Funnel", RpmFunnelPage),
    rpmTab("time", "Time taken", RpmTimeTakenPage),
  ],
});
const RPM_RETARGET = tabbed({
  path: "/rapidmoney/retargeting", label: "Retargeting", icon: Target,
  tabs: [
    rpmTab("closures", "Upcoming closures", RpmClosuresPage),
    rpmTab("in-funnel", "In the funnel now", RpmInFunnelPage),
    rpmTab("repeat", "Repeat customers", RpmRepeatCustomersPage),
    rpmTab("moved-today", "Moved today", RpmMovedTodayPage),
  ],
});
const RPM_CUSTOMERS = tabbed({
  path: "/rapidmoney/customers", label: "Customers", icon: Users,
  tabs: [
    rpmTab("profile", "Who gets a loan", RpmProfilePage),
    rpmTab("fresh-repeat", "Fresh and repeat", RpmFreshRepeatPage),
    rpmTab("region", "State and city", RpmRegionPage),
    rpmTab("cohorts", "Retention", RpmCohortsPage),
  ],
});

// ── Operations: today, targets, credit queue, lenders, money earned ──────────
const RPM_LIVE = rpmPage("/rapidmoney/live", "Live today", Activity, RpmDashboardPage);
const RPM_TARGET = rpmPage("/rapidmoney/target", "Target and achievement", Gauge, RpmTargetPage);
const RPM_QUEUE = tabbed({
  path: "/rapidmoney/credit-queue", label: "Credit queue", icon: Clock,
  tabs: [
    rpmTab("waiting", "Waiting by step", RpmStagesPage),
    rpmTab("kyc", "KYC", RpmKycPage),
  ],
});
const RPM_CREADY_BRE = tabbed({
  path: "/rapidmoney/bre-funnel", label: "BRE funnel", icon: ScanSearch,
  tabs: [
    rpmTab("funnel", "Funnel and reasons", RpmCreadyBrePage),
    rpmTab("compare", "Day, week, month", RpmBreComparePage),
  ],
});
const RPM_REJECTIONS = rpmPage("/rapidmoney/rejections", "Rejections", Ban, RpmRejectionsPage);
const RPM_LENDERS = tabbed({
  path: "/rapidmoney/lenders", label: "Lenders and disbursals", icon: Building2,
  tabs: [
    rpmTab("lenders", "Lenders", RpmLendersPage),
    rpmTab("disbursals", "Disbursals", RpmDisbursalsPage),
    rpmTab("limits", "Lender limits", RpmLenderLimitsPage),
  ],
});
const RPM_REVENUE = tabbed({
  path: "/rapidmoney/revenue", label: "Revenue and income", icon: IndianRupee,
  tabs: [
    rpmTab("fees", "Assessment fees", RpmAssessmentFeesPage),
    rpmTab("economics", "Economics", RpmEconomicsPage, "dash.economics"),
    rpmTab("forecast", "Forecast", RpmForecastPage, "dash.forecast"),
  ],
});

// ── Collections ──────────────────────────────────────────────────────────────
const RPM_DUES = tabbed({
  path: "/rapidmoney/collections-mis", label: "Dues and collection", icon: HandCoins,
  tabs: [
    rpmTab("mis", "Collections MIS", RpmCollectionsMisPage, ["dash.collections_mis", "dash.collections"]),
    rpmTab("servicing", "Servicing", RpmCollectionsPage, ["dash.collections", "dash.servicing_collections"]),
  ],
});
const RPM_REPAYMENTS = tabbed({
  path: "/rapidmoney/repayments", label: "Who pays on time", icon: Wallet,
  tabs: [
    rpmTab("groups", "Customer groups", RpmCohortPayPage, "dash.repayments"),
    rpmTab("behaviour", "How EMIs were paid", RpmPaymentBehaviourPage, "dash.repayments"),
    rpmTab("repayments", "Payment methods", RpmRepaymentsPage, "dash.repayments"),
  ],
});
const RPM_ALLOC = rpmPage("/rapidmoney/alloc", "Collection allocation", UserCog, RpmAllocPage, ["dash.alloc"]);

// ── Risk ─────────────────────────────────────────────────────────────────────
const RPM_NPA = tabbed({
  path: "/rapidmoney/npa", label: "Overdue and NPA", icon: AlertTriangle,
  tabs: [
    rpmTab("npa", "NPA", RpmNpaPage, "dash.npa"),
    rpmTab("groups", "Good and bad groups", RpmCohortPayPage, "dash.npa", { view: "risk" }),
  ],
});

// ── Operations: alerts and rules. Admin: system and users ───────────────────
const RPM_ALERTS = rpmPage("/rapidmoney/alerts", "Alerts and checks", AlertTriangle, RpmAlertsPage);
const RPM_SETTINGS = tabbed({
  path: "/rapidmoney/rules", label: "Rules and standards", icon: SlidersHorizontal,
  tabs: [
    rpmTab("rules", "Commercial rules", RpmRulesPage, "dash.rules"),
    rpmTab("standards", "Standards", RpmStandardsPage, "dash.standards"),
    rpmTab("groups", "Channel groups", RpmChannelGroupsPage, "dash.channels"),
  ],
});
const RPM_SYSTEM = tabbed({
  path: "/rapidmoney/api", label: "System health", icon: Database,
  tabs: [
    rpmTab("api", "API monitoring", RpmApiMonitoringPage, "dash.api"),
    rpmTab("database", "Database", RpmDatabaseHealthPage, "dash.api"),
    rpmTab("lender-bre", "Lender BRE", RpmBrePage, ["dash.bre", "dash.api"]),
  ],
});

const RPM_ADMIN_ITEMS = ADMIN_ITEMS.map((item) => ({
  ...item,
  path: `/rapidmoney${item.path}`,
}));

/**
 * Sidebar order per section (INTEL_GROUPS order) of the legacy QuickMoney
 * pages. Entries are composite / classic items or intel page keys. Intel
 * pages hosted as a tab elsewhere are listed in HOSTED. Any other intel page
 * of a group that is not placed here is appended to the end of its section.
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
 * Single source of truth for navigation; the router and the sidebar read this.
 * One section per team (30-Dec-2026).
 */
export const NAV_SECTIONS = [
  { label: "Home",        items: [RPM_HOME] },
  { label: "Growth",      items: [RPM_TRENDS, RPM_CHANNELS, RPM_CAMPAIGNS, RPM_FUNNEL, RPM_RETARGET, RPM_CUSTOMERS] },
  { label: "Operations",  items: [RPM_LIVE, RPM_TARGET, RPM_QUEUE, RPM_CREADY_BRE, RPM_REJECTIONS, RPM_LENDERS, RPM_REVENUE, RPM_ALERTS, RPM_SETTINGS] },
  { label: "Collections", items: [RPM_DUES, RPM_REPAYMENTS, RPM_ALLOC] },
  { label: "Risk",        items: [RPM_NPA] },
  { label: "Admin",       items: [RPM_SYSTEM, ...RPM_ADMIN_ITEMS] },
];

/* The QuickMoney sections, still routed so old links resolve, but not
   offered in the sidebar while they read the compatibility shim. */
export const LEGACY_SECTIONS = INTEL_GROUPS.map(buildSection).filter((s) => s.items.length);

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
  // 30-Dec-2026: menu by team. Pages that became tabs or moved.
  ...["daily", "monthly", "quarterly", "yearly"].map((t) => ({ from: `/rapidmoney/${t}`, to: `/rapidmoney/trends?tab=${t}` })),
  { from: "/rapidmoney/dashboard", to: "/rapidmoney/live" },
  { from: "/rapidmoney/leads", to: "/" },                  // removed on 30-Dec-2026
  { from: "/rapidmoney/partners", to: "/rapidmoney/channels?tab=partners" },
  { from: "/rapidmoney/sources", to: "/rapidmoney/channels" },
  { from: "/rapidmoney/channel-groups", to: "/rapidmoney/rules?tab=groups" },
  { from: "/rapidmoney/pipeline", to: "/rapidmoney/retargeting?tab=in-funnel" },
  { from: "/rapidmoney/in-funnel", to: "/rapidmoney/retargeting?tab=in-funnel" },
  { from: "/rapidmoney/moved-today", to: "/rapidmoney/retargeting?tab=moved-today" },
  { from: "/rapidmoney/repeat-customers", to: "/rapidmoney/retargeting?tab=repeat" },
  { from: "/rapidmoney/closures", to: "/rapidmoney/retargeting?tab=closures" },
  { from: "/rapidmoney/region", to: "/rapidmoney/customers?tab=region" },
  { from: "/rapidmoney/kyc", to: "/rapidmoney/credit-queue?tab=kyc" },
  { from: "/rapidmoney/fees", to: "/rapidmoney/revenue?tab=fees" },
  { from: "/rapidmoney/economics", to: "/rapidmoney/revenue?tab=economics" },
  { from: "/rapidmoney/forecast", to: "/rapidmoney/revenue?tab=forecast" },
  { from: "/rapidmoney/disbursals", to: "/rapidmoney/lenders?tab=disbursals" },
  { from: "/rapidmoney/lender-limits", to: "/rapidmoney/lenders?tab=limits" },
  { from: "/rapidmoney/collections", to: "/rapidmoney/collections-mis?tab=servicing" },
  { from: "/rapidmoney/standards", to: "/rapidmoney/rules?tab=standards" },
  { from: "/rapidmoney/database-health", to: "/rapidmoney/api?tab=database" },
  { from: "/rapidmoney/bre", to: "/rapidmoney/api?tab=lender-bre" },
  { from: "/rapidmoney/conversion", to: "/rapidmoney/funnel" },
  // Every page but Overview lives under /rapidmoney, so that is what people type.
  { from: "/rapidmoney", to: "/" },
  { from: "/rapidmoney/overview", to: "/" },
  { from: "/rapidmoney/cohorts", to: "/rapidmoney/customers?tab=cohorts" },
  { from: "/rapidmoney/cready-bre", to: "/rapidmoney/bre-funnel" },
  { from: "/rapidmoney/credu-bre", to: "/rapidmoney/bre-funnel" },
  { from: "/rapidmoney/credeau-bre", to: "/rapidmoney/bre-funnel" },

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

export const APP_ROUTES = [
  ...NAV_SECTIONS.flatMap((s) => s.items),
  ...LEGACY_SECTIONS.flatMap((s) => s.items).filter((i) => i.path !== "/"),
  ...UNLISTED_ROUTES,
];
