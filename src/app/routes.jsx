import { lazy } from "react";
import {
  Ban,
  Banknote,
  FileCheck,
  FileClock,
  Filter,
  LayoutDashboard,
  LineChart,
  Megaphone,
  Receipt,
  RefreshCcw,
  ShieldCheck,
  UserCog,
  UserPlus,
} from "lucide-react";
// Lazy like every other page: the dashboard home pulls in recharts (~400 kB),
// which must not load with the login page or the 25 intel pages.
const OverviewPage = page(() => import("@/features/overview/pages/OverviewPage"));
import { INTEL_GROUPS, INTEL_PAGES } from "@/features/intel/pages";

/** Lazy page whose chunk can be fetched ahead of navigation (sidebar hover). */
function page(loader) {
  const Component = lazy(loader);
  Component.preload = loader;
  return Component;
}

const IntelPageLazy = page(() => import("@/features/intel/pages/IntelPage"));
const RulesPageLazy = page(() => import("@/features/intel/pages/RulesPage"));

/**
 * 25 Lending Intelligence pages registered dynamically from pages.js.
 * Preserves the exact 6 groups and order specified:
 * Business, Sources & lenders, Journey, Collections, Money, Records.
 */
const intelNavSections = INTEL_GROUPS.map((group) => ({
  label: group,
  items: INTEL_PAGES.filter((p) => p.group === group).map((p) => ({
    path: p.path,
    label: p.label,
    icon: p.icon,
    permission: p.permission,
    Component: p.isRules ? RulesPageLazy : IntelPageLazy,
  })),
}));

/**
 * Single source of truth for navigation. The router and the sidebar both
 * read this, so adding a page is one entry here plus the page file.
 */
export const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      {
        path: "/",
        label: "Dashboard",
        icon: LayoutDashboard,
        end: true,
        permission: "dash.overview",
        Component: OverviewPage,
      },
    ],
  },
  ...intelNavSections,
  {
    label: "Analytics",
    items: [
      {
        path: "/funnel",
        label: "Conversion Funnel",
        icon: Filter,
        permission: "dash.funnel",
        Component: page(() => import("@/features/analytics/pages/FunnelPage")),
      },
      {
        path: "/campaign",
        label: "Campaign",
        icon: Megaphone,
        permission: "dash.campaign",
        Component: page(() => import("@/features/analytics/pages/CampaignPage")),
      },
    ],
  },
  {
    label: "Key Metrics",
    items: [
      {
        path: "/signups",
        label: "Sign Ups",
        icon: UserPlus,
        permission: "dash.signups",
        Component: page(() => import("@/features/metrics/pages/SignupsPage")),
      },
      {
        path: "/kyc",
        label: "Profile Analytics",
        icon: FileCheck,
        permission: "dash.kyc",
        Component: page(() => import("@/features/metrics/pages/KycPage")),
      },
      {
        path: "/fees",
        label: "Fee Collection",
        icon: Receipt,
        permission: "dash.fees",
        Component: page(() => import("@/features/metrics/pages/FeesPage")),
      },
      {
        path: "/disbursements",
        label: "Disbursements",
        icon: Banknote,
        permission: "dash.disbursements",
        Component: page(() => import("@/features/metrics/pages/DisbursementsPage")),
      },
      {
        path: "/rejections",
        label: "Rejection Analysis",
        icon: Ban,
        permission: "dash.rejections",
        Component: page(() => import("@/features/metrics/pages/RejectionsPage")),
      },
      {
        path: "/repayments",
        label: "Repayments",
        icon: RefreshCcw,
        permission: "dash.repayments",
        Component: page(() => import("@/features/metrics/pages/RepaymentsPage")),
      },
    ],
  },
  {
    label: "Admin",
    items: [
      {
        path: "/admin/users",
        label: "Users",
        icon: UserCog,
        minRole: "superadmin",
        Component: page(() => import("@/features/admin/pages/UsersPage")),
      },
      {
        path: "/admin/permissions",
        label: "Permissions",
        icon: ShieldCheck,
        minRole: "superadmin",
        Component: page(() => import("@/features/admin/pages/PermissionsPage")),
      },
      {
        path: "/admin/audit",
        label: "Audit Log",
        icon: FileClock,
        minRole: "superadmin",
        Component: page(() => import("@/features/admin/pages/AuditPage")),
      },
    ],
  },
];

/**
 * Routed but deliberately absent from the sidebar (reachable by URL only).
 * The existing /business/executive-overview page moves here so old bookmarks keep working.
 */
export const UNLISTED_ROUTES = [
  {
    path: "/business/executive-overview",
    label: "Executive Overview (Legacy)",
    permission: "dash.executive_overview",
    icon: LineChart,
    Component: page(() => import("@/features/business/pages/ExecutiveOverviewPage")),
  },
  {
    path: "/utm",
    label: "UTM Sources",
    permission: "dash.utm",
    Component: page(() => import("@/features/analytics/pages/UtmSourcePage")),
  },
  {
    path: "/dropoff",
    label: "Drop-off",
    permission: "dash.dropoff",
    Component: page(() => import("@/features/analytics/pages/DropoffPage")),
  },
  {
    path: "/credit",
    label: "Credit Score",
    permission: "dash.credit",
    Component: page(() => import("@/features/analytics/pages/CreditScorePage")),
  },
  {
    path: "/bre",
    label: "BRE",
    permission: "dash.bre",
    Component: page(() => import("@/features/analytics/pages/BrePage")),
  },
];

export const APP_ROUTES = [...NAV_SECTIONS.flatMap((s) => s.items), ...UNLISTED_ROUTES];
