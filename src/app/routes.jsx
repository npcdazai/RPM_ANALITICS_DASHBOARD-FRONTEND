import { lazy } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  Banknote,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  Clock,
  Coins,
  Database,
  Layers,
  Gauge,
  Handshake,
  Megaphone,
  PieChart,
  Receipt,
  Wallet,
  FileClock,
  Funnel,
  HandCoins,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  MessageSquare,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  TrendingUp,
  UserCheck,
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
const RpmOverviewPage = page(() => import("@/features/rpm/pages/RpmOverviewPage"));
const RpmDashboardPage = page(() => import("@/features/rpm/pages/RpmDashboardPage"));
const RpmKycPage = page(() => import("@/features/rpm/pages/RpmKycPage"));
const RpmRejectionsPage = page(() => import("@/features/rpm/pages/RpmRejectionsPage"));
const RpmSourcesPage = page(() => import("@/features/rpm/pages/RpmSourcesPage"));
const RpmRepaymentsPage = page(() => import("@/features/rpm/pages/RpmRepaymentsPage"));
const RpmLendersPage = page(() => import("@/features/rpm/pages/RpmLendersPage"));
const RpmDisbursalsPage = page(() => import("@/features/rpm/pages/RpmDisbursalsPage"));
const RpmCustomersPage = page(() => import("@/features/rpm/pages/RpmCustomersPage"));
const RpmLeadExplorerPage = page(() => import("@/features/rpm/pages/RpmLeadExplorerPage"));
const RpmChannelsPage = page(() => import("@/features/rpm/pages/RpmChannelsPage"));
const RpmCampaignsPage = page(() => import("@/features/rpm/pages/RpmCampaignsPage"));
const RpmLenderLimitsPage = page(() => import("@/features/rpm/pages/RpmLenderLimitsPage"));
const RpmPartnersPage = page(() => import("@/features/rpm/pages/RpmPartnersPage"));
const RpmFunnelPage = page(() => import("@/features/rpm/pages/RpmFunnelPage"));
const RpmConversionPage = page(() => import("@/features/rpm/pages/RpmConversionPage"));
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
/*
 * RapidMoney pages. These read the lender's own database over /api/rpm.
 * The QuickMoney sections below still exist as routes, but they query the
 * old compatibility shim -- the Overview there takes ~42 s and renders
 * empty -- so the sidebar offers only these.
 */
/* The live day, kept apart from Overview on purpose: Overview answers "how is
   the period going", this answers "is today normal". Mixing them gives a page
   with two notions of when. */
const RPM_DASHBOARD = {
  path: "/rapidmoney/dashboard", label: "Dashboard", icon: LayoutDashboard,
  ...gate(["dash.overview"]), Component: RpmDashboardPage,
};

const RPM_OVERVIEW = {
  path: "/", end: true, label: "Overview", icon: Activity,
  ...gate(["dash.overview"]), Component: RpmOverviewPage,
};
const RPM_KYC = {
  path: "/rapidmoney/kyc", label: "KYC & verification", icon: ShieldCheck,
  ...gate(["dash.overview"]), Component: RpmKycPage,
};
const RPM_REJECTIONS = {
  path: "/rapidmoney/rejections", label: "Rejections", icon: Ban,
  ...gate(["dash.overview"]), Component: RpmRejectionsPage,
};

const RPM_SOURCES = {
  path: "/rapidmoney/sources", label: "Channels & campaigns", icon: Megaphone,
  ...gate(["dash.overview"]), Component: RpmSourcesPage,
};

const RPM_REPAYMENTS = {
  path: "/rapidmoney/repayments", label: "Repayments", icon: Wallet,
  ...gate(["dash.overview"]), Component: RpmRepaymentsPage,
};

const RPM_LENDERS = {
  path: "/rapidmoney/lenders", label: "Lenders", icon: Building2,
  ...gate(["dash.overview"]), Component: RpmLendersPage,
};

const RPM_DISBURSALS = {
  path: "/rapidmoney/disbursals", label: "Disbursals", icon: Banknote,
  ...gate(["dash.overview"]), Component: RpmDisbursalsPage,
};

const RPM_CUSTOMERS = {
  path: "/rapidmoney/customers", label: "Customers", icon: Users,
  ...gate(["dash.overview"]), Component: RpmCustomersPage,
};

/* Last in the section, like Records is for QuickMoney: the aggregate pages
   tell you something is off, this one lets you go and look at the rows. */
/* Channels and Campaigns are split out as QuickMoney has them: a channel is a
   standing route into the product, a campaign is switched on and off. The
   combined Channels & campaigns page stays routed for anyone with the link. */
const RPM_CHANNELS = {
  path: "/rapidmoney/channels", label: "Channels", icon: Megaphone,
  ...gate(["dash.overview"]), Component: RpmChannelsPage,
};

const RPM_CAMPAIGNS = {
  path: "/rapidmoney/campaigns", label: "Campaigns", icon: Target,
  ...gate(["dash.overview"]), Component: RpmCampaignsPage,
};

/* Channel partners sit in Acquisition: a partner is a route into the product,
   alongside the channels and campaigns it arrives through. */
const RPM_PARTNERS = {
  path: "/rapidmoney/partners", label: "Channel partners", icon: Handshake,
  ...gate(["dash.overview"]), Component: RpmPartnersPage,
};

const RPM_LIMITS = {
  path: "/rapidmoney/lender-limits", label: "Lender limits", icon: Gauge,
  ...gate(["dash.overview"]), Component: RpmLenderLimitsPage,
};

const RPM_LEADS = {
  path: "/rapidmoney/leads", label: "Lead explorer", icon: Search,
  ...gate(["dash.overview"]), Component: RpmLeadExplorerPage,
};

const RPM_FUNNEL = {
  path: "/rapidmoney/funnel", label: "Funnel", icon: Clock,
  ...gate(["dash.overview"]), Component: RpmFunnelPage,
};

const RPM_CONVERSION = {
  path: "/rapidmoney/conversion", label: "Conversion funnel", icon: Funnel,
  ...gate(["dash.overview"]), Component: RpmConversionPage,
};

const RPM_FEES = {
  path: "/rapidmoney/fees", label: "Assessment fees", icon: Receipt,
  ...gate(["dash.overview"]), Component: RpmAssessmentFeesPage,
};

const RPM_INFUNNEL = {
  path: "/rapidmoney/in-funnel", label: "In-funnel now", icon: UserCheck,
  ...gate(["dash.overview"]), Component: RpmInFunnelPage,
};

const RPM_COHORTS = {
  path: "/rapidmoney/cohorts", label: "Cohorts & retention", icon: Layers,
  ...gate(["dash.overview"]), Component: RpmCohortsPage,
};

const RPM_DB_HEALTH = {
  path: "/rapidmoney/database-health", label: "Database & quality", icon: Database,
  ...gate(["dash.overview"]), Component: RpmDatabaseHealthPage,
};

const RPM_TARGET = {
  path: "/rapidmoney/target", label: "Target vs Actual performance", icon: Target,
  ...gate(["dash.overview"]), Component: RpmTargetPage,
};

const RPM_DAILY = {
  path: "/rapidmoney/daily", label: "Daily · DoD / WoW", icon: CalendarDays,
  ...gate(["dash.overview"]), Component: RpmDailyPage,
};

const RPM_MONTHLY = {
  path: "/rapidmoney/monthly", label: "Monthly · MoM", icon: CalendarRange,
  ...gate(["dash.overview"]), Component: RpmMonthlyPage,
};

const RPM_QUARTERLY = {
  path: "/rapidmoney/quarterly", label: "Quarterly · QoQ", icon: PieChart,
  ...gate(["dash.overview"]), Component: RpmQuarterlyPage,
};

const RPM_YEARLY = {
  path: "/rapidmoney/yearly", label: "Yearly · YoY", icon: TrendingUp,
  ...gate(["dash.overview"]), Component: RpmYearlyPage,
};

const RPM_COLLECTIONS_MIS = {
  path: "/rapidmoney/collections-mis", label: "Collections MIS", icon: HandCoins,
  ...gate(["dash.overview"]), Component: RpmCollectionsMisPage,
};

const RPM_COLLECTIONS = {
  path: "/rapidmoney/collections", label: "Collections", icon: Coins,
  ...gate(["dash.overview"]), Component: RpmCollectionsPage,
};

const RPM_NPA = {
  path: "/rapidmoney/npa", label: "NPA", icon: AlertTriangle,
  ...gate(["dash.overview"]), Component: RpmNpaPage,
};

const RPM_ALLOC = {
  path: "/rapidmoney/alloc", label: "Collection allocation", icon: UserCheck,
  ...gate(["dash.overview"]), Component: RpmAllocPage,
};

const RPM_ECONOMICS = {
  path: "/rapidmoney/economics", label: "Revenue & expenses", icon: IndianRupee,
  ...gate(["dash.overview"]), Component: RpmEconomicsPage,
};

const RPM_FORECAST = {
  path: "/rapidmoney/forecast", label: "Forecast & planning", icon: BarChart3,
  ...gate(["dash.overview"]), Component: RpmForecastPage,
};

const RPM_STANDARDS = {
  path: "/rapidmoney/standards", label: "Standards", icon: SlidersHorizontal,
  ...gate(["dash.overview"]), Component: RpmStandardsPage,
};

const RPM_RULES = {
  path: "/rapidmoney/rules", label: "Commercial rules", icon: BookOpen,
  ...gate(["dash.overview"]), Component: RpmRulesPage,
};

const RPM_API_MONITORING = {
  path: "/rapidmoney/api", label: "API monitoring", icon: Activity,
  ...gate(["dash.overview"]), Component: RpmApiMonitoringPage,
};

const RPM_BRE = {
  path: "/rapidmoney/bre", label: "BRE", icon: Workflow,
  ...gate(["dash.overview"]), Component: RpmBrePage,
};

const RPM_ADMIN_ITEMS = ADMIN_ITEMS.map((item) => ({
  ...item,
  path: `/rapidmoney${item.path}`,
}));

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
export const NAV_SECTIONS = [
  // Mirrors QuickMoney's nine sections so anyone moving between the two
  // dashboards finds the same thing in the same place. Only the grouping is
  // shared -- every page below reads RapidMoney's own schema.
  { label: "Overview",    items: [RPM_DASHBOARD, RPM_OVERVIEW] },
  { label: "Performance", items: [RPM_TARGET, RPM_DAILY, RPM_MONTHLY,
                                  RPM_QUARTERLY, RPM_YEARLY] },
  { label: "Acquisition", items: [RPM_CHANNELS, RPM_CAMPAIGNS, RPM_PARTNERS] },
  { label: "Journey",     items: [RPM_FUNNEL, RPM_CONVERSION, RPM_KYC, RPM_FEES,
                                  RPM_REJECTIONS, RPM_CUSTOMERS, RPM_COHORTS,
                                  RPM_INFUNNEL] },
  { label: "Lending",     items: [RPM_DISBURSALS, RPM_LENDERS, RPM_LIMITS] },
  { label: "Collections", items: [RPM_COLLECTIONS_MIS, RPM_COLLECTIONS,
                                  RPM_REPAYMENTS, RPM_NPA, RPM_ALLOC] },
  { label: "Money",       items: [RPM_ECONOMICS, RPM_FORECAST] },
  { label: "Records",     items: [RPM_LEADS, RPM_DB_HEALTH, RPM_STANDARDS, RPM_RULES] },
  { label: "Admin / Ops", items: [RPM_API_MONITORING, RPM_BRE, ...RPM_ADMIN_ITEMS] },
];

/* The QuickMoney sections, still routed so old links resolve, but not
   offered in the sidebar while they read the compatibility shim. */
export const LEGACY_SECTIONS = INTEL_GROUPS.map(buildSection).filter((s) => s.items.length);

/**
 * Routed but deliberately absent from the sidebar (reachable by URL only).
 */
export const UNLISTED_ROUTES = [
  // The combined Channels & campaigns page, superseded in the sidebar by the
  // two split pages but kept routed: links to it still work.
  RPM_SOURCES,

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
  // Every page but Overview lives under /rapidmoney, so that is what people
  // type. It is not a route of its own; send it to Overview rather than to
  // the not-found page.
  { from: "/rapidmoney", to: "/" },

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
