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
  ScanSearch,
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
const RpmExecOverviewPage = page(() => import("@/features/rpm/pages/RpmExecOverviewPage"));
const RpmDashboardPage = page(() => import("@/features/rpm/pages/RpmDashboardPage"));
const RpmKycPage = page(() => import("@/features/rpm/pages/RpmKycPage"));
const RpmRejectionsPage = page(() => import("@/features/rpm/pages/RpmRejectionsPage"));
const RpmSourcesPage = page(() => import("@/features/rpm/pages/RpmSourcesPage"));
const RpmRepaymentsPage = page(() => import("@/features/rpm/pages/RpmRepaymentsPage"));
const RpmLendersPage = page(() => import("@/features/rpm/pages/RpmLendersPage"));
const RpmDisbursalsPage = page(() => import("@/features/rpm/pages/RpmDisbursalsPage"));
const RpmCustomersPage = page(() => import("@/features/rpm/pages/RpmCustomersPage"));
const RpmRepeatCustomersPage = page(() => import("@/features/rpm/pages/RpmRepeatCustomersPage"));
const RpmLeadExplorerPage = page(() => import("@/features/rpm/pages/RpmLeadExplorerPage"));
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
const RpmFunnelByDayPage = page(() => import("@/features/rpm/pages/RpmFunnelByDayPage"));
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
const RpmMovedTodayPage = page(() => import("@/features/rpm/pages/RpmMovedTodayPage"));
const creadyTab = (name) => page(() => import("@/features/rpm/pages/RpmCreadyBrePage")
  .then((m) => ({ default: name ? m[name] : m.default })));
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
  return { path, label, icon, tabs, ...(end ? { end } : {}), ...gate(tabs.map((t) => t.permission)), Component };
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
const rpmTab = (key, label, Component, perm = "dash.overview") => classicTab(key, label, perm, Component);
const rpmPage = (path, label, icon, Component, perms = ["dash.overview"]) => ({
  path, label, icon, ...gate(perms), Component,
});

/* "/": the executive Overview first; the live day ("is today normal") and
   the lender comparison are tabs, so the page never mixes two notions of when. */
const RPM_HOME = tabbed({
  path: "/", end: true, label: "Overview", icon: LayoutDashboard,
  tabs: [
    rpmTab("overview", "Overview", RpmExecOverviewPage),
    rpmTab("live", "Live today", RpmDashboardPage),
    rpmTab("by-lender", "By lender", RpmOverviewPage),
    rpmTab("region", "By region", RpmRegionPage),
  ],
});

// ── Performance ──────────────────────────────────────────────────────────────
const RPM_TARGET = rpmPage("/rapidmoney/target", "Target vs actual", Target, RpmTargetPage);
const RPM_DAILY = rpmPage("/rapidmoney/daily", "Daily", CalendarDays, RpmDailyPage);
const RPM_MONTHLY = rpmPage("/rapidmoney/monthly", "Monthly", CalendarRange, RpmMonthlyPage);
const RPM_QUARTERLY = rpmPage("/rapidmoney/quarterly", "Quarterly", PieChart, RpmQuarterlyPage);
const RPM_YEARLY = rpmPage("/rapidmoney/yearly", "Yearly", TrendingUp, RpmYearlyPage);

// ── Acquire ──────────────────────────────────────────────────────────────────
/* Channels and Campaigns stay split as QuickMoney has them: a channel is a
   standing route into the product, a campaign is switched on and off. The
   combined Channels & campaigns page stays routed for anyone with the link. */
const RPM_CHANNELS = tabbed({
  path: "/rapidmoney/channels", label: "Channels", icon: Megaphone,
  tabs: [
    rpmTab("channels", "Channels", RpmChannelsPage, "dash.channels"),
    rpmTab("quality", "Source quality", RpmSourceQualityPage, "dash.channels"),
    rpmTab("hours", "Hour and weekday", RpmHourlyPage, "dash.channels"),
    rpmTab("groups", "Channel groups", RpmChannelGroupsPage, "dash.channels"),
  ],
});
const RPM_CAMPAIGNS = tabbed({
  path: "/rapidmoney/campaigns", label: "Campaigns", icon: MessageSquare,
  tabs: [
    rpmTab("stages", "Campaign stages", RpmCampaignsPage, "dash.campaigns"),
    rpmTab("funnel", "Campaign funnel", RpmCampaignFunnelPage, "dash.campaigns"),
  ],
});
/* A partner is a route into the product, alongside its channels and campaigns. */
const RPM_PARTNERS = rpmPage("/rapidmoney/partners", "Channel partners", Handshake, RpmPartnersPage, ["dash.channels", "dash.campaigns"]);
const RPM_SOURCES = rpmPage("/rapidmoney/sources", "Channels & campaigns", Megaphone, RpmSourcesPage, ["dash.channels", "dash.campaigns"]);

// ── Convert ──────────────────────────────────────────────────────────────────
const RPM_FUNNEL = tabbed({
  path: "/rapidmoney/funnel", label: "Funnel", icon: Clock,
  tabs: [
    rpmTab("funnel", "Funnel", RpmFunnelPage),
    rpmTab("by-day", "By day", RpmFunnelByDayPage),
    rpmTab("time", "Time taken", RpmTimeTakenPage),
    rpmTab("stages", "Stages and waiting", RpmStagesPage),
  ],
});
/* Where journeys stand right now, and who moved forward today. */
const RPM_PIPELINE = tabbed({
  path: "/rapidmoney/pipeline", label: "Pipeline now", icon: UserCheck,
  tabs: [
    rpmTab("in-funnel", "In-funnel now", RpmInFunnelPage),
    rpmTab("moved-today", "Moved today", RpmMovedTodayPage),
  ],
});
/* BRE funnel (24-Dec-2026, spec C): our CRIF rules, then Credeau -- who was
   sent, pass / proceed / reject and why, and how far the cleared ones got. */
const RPM_CREADY_BRE = tabbed({
  path: "/rapidmoney/bre-funnel", label: "BRE funnel (CRIF + Credeau)", icon: ScanSearch,
  tabs: [
    rpmTab("funnel", "Funnel", creadyTab(null)),
    rpmTab("reasons", "Reject reasons", creadyTab("RpmCreadyReasonsTab")),
    rpmTab("days", "Day-wise", creadyTab("RpmCreadyDaysTab")),
    rpmTab("score", "Score bands", creadyTab("RpmCreadyScoreTab")),
  ],
});
const RPM_CONVERSION = rpmPage("/rapidmoney/conversion", "Conversion funnel", Funnel, RpmConversionPage);
const RPM_KYC = rpmPage("/rapidmoney/kyc", "KYC", ShieldCheck, RpmKycPage);
const RPM_FEES = rpmPage("/rapidmoney/fees", "Assessment fees", Receipt, RpmAssessmentFeesPage);
const RPM_REJECTIONS = rpmPage("/rapidmoney/rejections", "Rejections", Ban, RpmRejectionsPage);

// ── Lend ─────────────────────────────────────────────────────────────────────
const RPM_DISBURSALS = rpmPage("/rapidmoney/disbursals", "Disbursals", Banknote, RpmDisbursalsPage);
const RPM_LENDERS = rpmPage("/rapidmoney/lenders", "Lenders", Building2, RpmLendersPage);
const RPM_LIMITS = rpmPage("/rapidmoney/lender-limits", "Lender limits", Gauge, RpmLenderLimitsPage);

// ── Collect ──────────────────────────────────────────────────────────────────
const RPM_COLLECTIONS_MIS = rpmPage("/rapidmoney/collections-mis", "Collections MIS", HandCoins, RpmCollectionsMisPage, ["dash.collections_mis", "dash.collections"]);
const RPM_COLLECTIONS = rpmPage("/rapidmoney/collections", "Collections", Coins, RpmCollectionsPage, ["dash.collections", "dash.servicing_collections"]);
const RPM_REPAYMENTS = tabbed({
  path: "/rapidmoney/repayments", label: "Repayments", icon: Wallet,
  tabs: [
    rpmTab("repayments", "Repayments", RpmRepaymentsPage, "dash.repayments"),
    rpmTab("behaviour", "How EMIs were paid", RpmPaymentBehaviourPage, "dash.repayments"),
  ],
});
const RPM_NPA = rpmPage("/rapidmoney/npa", "NPA", AlertTriangle, RpmNpaPage, ["dash.npa"]);
const RPM_ALLOC = rpmPage("/rapidmoney/alloc", "Collection allocation", UserCog, RpmAllocPage, ["dash.alloc"]);

// ── Customers ────────────────────────────────────────────────────────────────
// Customers | Repeat customers | Cohorts & retention (?tab=repeat, ?tab=cohorts).
const RPM_CUSTOMERS = tabbed({
  path: "/rapidmoney/customers", label: "Customers", icon: Users,
  tabs: [
    rpmTab("customers", "Customers", RpmCustomersPage),
    rpmTab("profile", "Profile", RpmProfilePage),
    rpmTab("fresh-repeat", "Fresh and repeat", RpmFreshRepeatPage),
    rpmTab("repeat", "Repeat customers", RpmRepeatCustomersPage),
    rpmTab("cohorts", "Cohorts & retention", RpmCohortsPage),
  ],
});

// ── Earn ─────────────────────────────────────────────────────────────────────
const RPM_ECONOMICS = rpmPage("/rapidmoney/economics", "Economics", IndianRupee, RpmEconomicsPage, ["dash.economics"]);
const RPM_FORECAST = rpmPage("/rapidmoney/forecast", "Forecast", BarChart3, RpmForecastPage, ["dash.forecast"]);

// ── Records & ops ────────────────────────────────────────────────────────────
/* Last, like Records is for QuickMoney: the aggregate pages tell you something
   is off, the lead explorer lets you go and look at the rows. */
const RPM_LEADS = rpmPage("/rapidmoney/leads", "Lead explorer", Search, RpmLeadExplorerPage, ["dash.leads"]);
const RPM_DB_HEALTH = rpmPage("/rapidmoney/database-health", "Database & quality", Database, RpmDatabaseHealthPage, ["dash.api"]);
const RPM_ALERTS = rpmPage("/rapidmoney/alerts", "Alerts and checks", AlertTriangle, RpmAlertsPage);
const RPM_STANDARDS = rpmPage("/rapidmoney/standards", "Standards", SlidersHorizontal, RpmStandardsPage, ["dash.standards"]);
const RPM_RULES = rpmPage("/rapidmoney/rules", "Commercial rules", BookOpen, RpmRulesPage, ["dash.rules"]);
const RPM_API_MONITORING = rpmPage("/rapidmoney/api", "API monitoring", Activity, RpmApiMonitoringPage, ["dash.api"]);
const RPM_BRE = rpmPage("/rapidmoney/bre", "BRE", Workflow, RpmBrePage, ["dash.bre", "dash.api"]);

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
 * Single source of truth for navigation. The router and the sidebar both
 * read this. Sections in flow order (24-Dec-2026): Overview · Performance ·
 * Acquire · Convert · Lend · Collect · Customers · Earn · Records & ops.
 */
export const NAV_SECTIONS = [
  // Same flow as the QuickMoney redesign so anyone moving between the two
  // dashboards finds the same thing in the same place. Only the grouping is
  // shared -- every page below reads RapidMoney's own schema.
  { label: "Overview",      items: [RPM_HOME] },
  { label: "Performance",   items: [RPM_TARGET, RPM_DAILY, RPM_MONTHLY, RPM_QUARTERLY, RPM_YEARLY] },
  { label: "Acquire",       items: [RPM_CHANNELS, RPM_CAMPAIGNS, RPM_PARTNERS] },
  { label: "Convert",       items: [RPM_FUNNEL, RPM_PIPELINE, RPM_CREADY_BRE, RPM_CONVERSION, RPM_KYC, RPM_FEES,
                                    RPM_REJECTIONS] },
  { label: "Lend",          items: [RPM_DISBURSALS, RPM_LENDERS, RPM_LIMITS] },
  { label: "Collect",       items: [RPM_COLLECTIONS_MIS, RPM_COLLECTIONS, RPM_REPAYMENTS, RPM_NPA,
                                    RPM_ALLOC] },
  { label: "Customers",     items: [RPM_CUSTOMERS] },
  { label: "Earn",          items: [RPM_ECONOMICS, RPM_FORECAST] },
  { label: "Records & ops", items: [RPM_ALERTS, RPM_LEADS, RPM_DB_HEALTH, RPM_STANDARDS, RPM_RULES,
                                    RPM_API_MONITORING, RPM_BRE, ...RPM_ADMIN_ITEMS] },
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
  { from: "/rapidmoney/repeat-customers", to: "/rapidmoney/customers?tab=repeat" },
  // 24-Dec-2026 regroup: pages that became tabs.
  { from: "/rapidmoney/dashboard", to: "/?tab=live" },
  { from: "/rapidmoney/overview", to: "/" },
  { from: "/rapidmoney/in-funnel", to: "/rapidmoney/pipeline" },
  { from: "/rapidmoney/cohorts", to: "/rapidmoney/customers?tab=cohorts" },
  { from: "/rapidmoney/cready-bre", to: "/rapidmoney/bre-funnel" },
  { from: "/rapidmoney/credu-bre", to: "/rapidmoney/bre-funnel" },
  { from: "/rapidmoney/credeau-bre", to: "/rapidmoney/bre-funnel" },
  { from: "/rapidmoney/moved-today", to: "/rapidmoney/pipeline?tab=moved-today" },
  { from: "/rapidmoney/channel-groups", to: "/rapidmoney/channels?tab=groups" },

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
