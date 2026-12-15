import { describe, expect, it, vi } from "vitest";

// Every page (Overview included) is lazy; the mock keeps the test free of its UI.
vi.mock("@/features/overview/pages/OverviewPage", () => ({ default: () => null }));

const { APP_ROUTES, HOSTED_INTEL_KEYS, NAV_SECTIONS, REDIRECTS, UNLISTED_ROUTES } = await import("./routes");
const { INTEL_PAGES } = await import("@/features/intel/pages");
const { MODULE_KEYS, PERMISSION_MODULE } = await import("@/lib/modules");

const navItems = NAV_SECTIONS.flatMap((s) => s.items);
const permsOf = (item) => [item.permission, ...(item.anyPermission || [])].filter(Boolean);

describe("route config", () => {
  it("has unique paths across all routes and redirects", () => {
    const paths = [...APP_ROUTES.map((r) => r.path), ...REDIRECTS.map((r) => r.from)];
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("gives every sidebar entry a label, icon and component", () => {
    for (const item of navItems) {
      expect(item.label, item.path).toBeTruthy();
      expect(item.icon, item.path).toBeTruthy();
      expect(item.Component, item.path).toBeTruthy();
    }
  });

  it("gives every entry a permission gate", () => {
    for (const item of navItems) {
      expect(item.permission || item.anyPermission?.length, item.path).toBeTruthy();
    }
  });

  it("gates every dashboard item by the modules of its permissions", () => {
    for (const item of navItems) {
      const dash = permsOf(item).filter((p) => p.startsWith("dash."));
      for (const p of dash) expect(PERMISSION_MODULE[p], p).toBeTruthy();
      expect(item.modules || [], item.path).toEqual(
        MODULE_KEYS.filter((k) => dash.some((p) => PERMISSION_MODULE[p] === k)),
      );
    }
  });

  it("can preload every lazy page chunk", () => {
    for (const route of APP_ROUTES) {
      expect(typeof route.Component.preload, route.path).toBe("function");
    }
  });

  it("keeps unlisted pages out of the sidebar", () => {
    const navPaths = new Set(navItems.map((i) => i.path));
    for (const route of UNLISTED_ROUTES) {
      expect(navPaths.has(route.path), route.path).toBe(false);
    }
  });

  it("builds the approved sidebar", () => {
    expect(NAV_SECTIONS.map((s) => [s.label, s.items.map((i) => i.label)])).toEqual([
      ["Overview", ["Overview"]],
      ["Performance", ["Target vs Actual performance", "Daily · DoD / WoW", "Monthly · MoM",
        "Quarterly · QoQ", "Yearly · YoY"]],
      ["Acquisition", ["Channels", "Campaigns"]],
      ["Journey", ["Funnel", "Conversion funnel", "Assessment fees", "Rejections", "Customers",
        "In-funnel now"]],
      ["Lending", ["Disbursals", "Lenders", "Lender limits"]],
      ["Collections", ["Collections MIS", "Collections", "NPA", "Collection allocation"]],
      ["Money", ["Revenue & expenses", "Forecast & planning"]],
      ["Records", ["Lead explorer", "Standards", "Commercial rules"]],
      ["Admin / Ops", ["API monitoring", "BRE", "Users", "Roles", "Permission matrix", "Audit Log"]],
    ]);
  });

  it("reaches every intel page: in the sidebar, as a tab, or merged into Overview", () => {
    expect(INTEL_PAGES).toHaveLength(26);
    const byPath = Object.fromEntries(navItems.map((i) => [i.path, i]));
    const tabKeys = new Set(navItems.flatMap((i) => (i.tabs || []).map((t) => t.intelKey)));
    for (const p of INTEL_PAGES) {
      expect(p.permission.startsWith("dash."), p.key).toBe(true);
      if (p.key === "overview") {
        expect(byPath["/"].anyPermission).toContain(p.permission);
      } else if (HOSTED_INTEL_KEYS.has(p.key)) {
        expect(tabKeys.has(p.key), p.key).toBe(true);
      } else {
        expect(byPath[p.path], p.path).toBeDefined();
        expect(byPath[p.path].permission).toBe(p.permission);
      }
    }
  });

  it("lets a role that could open an old page still open it where it lives now", () => {
    // Old page permission -> it must gate some sidebar item (directly or as a tab).
    const gated = new Set(navItems.flatMap((i) => [...permsOf(i), ...(i.tabs || []).map((t) => t.permission)]));
    const kept = ["dash.overview", "dash.executive_overview", "dash.funnel", "dash.campaign",
      "dash.fees", "dash.disbursements", "dash.rejections", "dash.repayments", "dash.credit", "dash.bre",
      ...INTEL_PAGES.map((p) => p.permission)];
    for (const perm of kept) expect(gated.has(perm), perm).toBe(true);
  });

  it("only offers a tab to holders of its permission (item gate = any tab's)", () => {
    for (const item of navItems.filter((i) => i.tabs)) {
      expect(new Set(item.anyPermission || [item.permission]), item.path)
        .toEqual(new Set(item.tabs.map((t) => t.permission)));
    }
  });

  it("redirects every old URL to a routed page (and an existing tab)", () => {
    const routed = Object.fromEntries(APP_ROUTES.map((r) => [r.path, r]));
    const olds = ["/funnel", "/campaign", "/signups", "/kyc", "/fees", "/rejections", "/repayments",
      "/utm", "/dropoff", "/credit", "/intel/dayfunnel", "/intel/matrix", "/intel/segments",
      "/intel/repeat", "/intel/campaigns", "/intel/channels", "/intel/overview",
      "/business/executive-overview", "/disbursements"];
    for (const old of olds) {
      const r = REDIRECTS.find((x) => x.from === old);
      if (!r) {
        expect(routed[old], `${old} is neither routed nor redirected`).toBeDefined();
        continue;
      }
      const [path, query = ""] = r.to.split("?");
      expect(routed[path], r.to).toBeDefined();
      const tab = new URLSearchParams(query).get("tab");
      if (tab) expect(routed[path].tabs.map((t) => t.key), r.to).toContain(tab);
    }
  });
});
