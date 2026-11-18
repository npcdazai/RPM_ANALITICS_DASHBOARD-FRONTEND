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
import OverviewPage from "@/features/overview/pages/OverviewPage";

/** Lazy page whose chunk can be fetched ahead of navigation (sidebar hover). */
function page(loader) {
  const Component = lazy(loader);
  Component.preload = loader;
  return Component;
}

/**
 * Single source of truth for navigation. The router and the sidebar both
 * read this, so adding a page is one entry here plus the page file.
 *
 * Each entry carries:
 *   - `permission` (Track 3) — the permission key required to open this
 *      page. The sidebar hides items the current user's group doesn't
 *      grant; the backend returns 403 to a URL-forced visit without the
 *      permission. Keep this in sync with `qcm.permissions` in migration
 *      003 — the key MUST match a row in that table or the page is
 *      permanently hidden.
 *   - `minRole` (optional, Track 1) — the privilege tier required. Only
 *      admin/superadmin surfaces (user management, matrix editor) set this.
 *      Omitted = any authenticated user may open if `permission` passes.
 */
export const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { path: "/", label: "Dashboard", icon: LayoutDashboard, end: true, permission: "dash.overview", Component: OverviewPage },
    ],
  },
  {
    label: "Business",
    items: [
      { path: "/business/executive-overview", label: "Executive Overview", icon: LineChart, permission: "dash.executive_overview", Component: page(() => import("@/features/business/pages/ExecutiveOverviewPage")) },
    ],
  },
  {
    label: "Analytics",
    items: [
      { path: "/funnel", label: "Conversion Funnel", icon: Filter, permission: "dash.funnel", Component: page(() => import("@/features/analytics/pages/FunnelPage")) },
      { path: "/campaign", label: "Campaign", icon: Megaphone, permission: "dash.campaign", Component: page(() => import("@/features/analytics/pages/CampaignPage")) },
    ],
  },
  {
    label: "Key Metrics",
    items: [
      { path: "/signups", label: "Sign Ups", icon: UserPlus, permission: "dash.signups", Component: page(() => import("@/features/metrics/pages/SignupsPage")) },
      { path: "/kyc", label: "Profile Analytics", icon: FileCheck, permission: "dash.kyc", Component: page(() => import("@/features/metrics/pages/KycPage")) },
      { path: "/fees", label: "Fee Collection", icon: Receipt, permission: "dash.fees", Component: page(() => import("@/features/metrics/pages/FeesPage")) },
      { path: "/disbursements", label: "Disbursements", icon: Banknote, permission: "dash.disbursements", Component: page(() => import("@/features/metrics/pages/DisbursementsPage")) },
      { path: "/rejections", label: "Rejection Analysis", icon: Ban, permission: "dash.rejections", Component: page(() => import("@/features/metrics/pages/RejectionsPage")) },
      { path: "/repayments", label: "Repayments", icon: RefreshCcw, permission: "dash.repayments", Component: page(() => import("@/features/metrics/pages/RepaymentsPage")) },
    ],
  },
  {
    label: "Admin",
    items: [
      { path: "/admin/users", label: "Users", icon: UserCog, minRole: "superadmin", Component: page(() => import("@/features/admin/pages/UsersPage")) },
      { path: "/admin/permissions", label: "Permissions", icon: ShieldCheck, minRole: "superadmin", Component: page(() => import("@/features/admin/pages/PermissionsPage")) },
      { path: "/admin/audit", label: "Audit Log", icon: FileClock, minRole: "superadmin", Component: page(() => import("@/features/admin/pages/AuditPage")) },
    ],
  },
];

/**
 * Routed but deliberately absent from the sidebar (reachable by URL only), as in
 * the original app. Move an entry into NAV_SECTIONS to expose it.
 */
export const UNLISTED_ROUTES = [
  { path: "/utm", label: "UTM Sources", permission: "dash.utm", Component: page(() => import("@/features/analytics/pages/UtmSourcePage")) },
  { path: "/dropoff", label: "Drop-off", permission: "dash.dropoff", Component: page(() => import("@/features/analytics/pages/DropoffPage")) },
  { path: "/credit", label: "Credit Score", permission: "dash.credit", Component: page(() => import("@/features/analytics/pages/CreditScorePage")) },
  { path: "/bre", label: "BRE", permission: "dash.bre", Component: page(() => import("@/features/analytics/pages/BrePage")) },
];

export const APP_ROUTES = [...NAV_SECTIONS.flatMap((s) => s.items), ...UNLISTED_ROUTES];
