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
    // 30-Dec-2026: one section per team.
    expect(NAV_SECTIONS.map((s) => [s.label, s.items.map((i) => i.label)])).toEqual([
      ["Home", ["Overview"]],
      ["Growth", ["Trends", "Channels and partners", "Campaigns", "Funnel", "Retargeting", "Customers"]],
      ["Operations", ["Live today", "Target and achievement", "Credit queue", "BRE funnel", "Rejections", "Lenders and disbursals", "Revenue and income", "Alerts and checks", "Rules and standards"]],
      ["Collections", ["Dues and collection", "Who pays on time", "Collection allocation"]],
      ["Risk", ["Overdue and NPA"]],
      ["Admin", ["System health", "Users", "Roles", "Permission matrix", "Audit Log"]],
    ]);
  });

  it("keeps every address used before the menu by team", () => {
    const routed = Object.fromEntries(APP_ROUTES.map((r) => [r.path, r]));
    const olds = ["target", "daily", "monthly", "quarterly", "yearly", "channels", "campaigns", "partners", "sources", "funnel", "pipeline",
      "bre-funnel", "kyc", "fees", "rejections", "disbursals", "lenders", "lender-limits", "collections-mis", "collections", "repayments",
      "npa", "alloc", "customers", "economics", "forecast", "alerts", "leads", "database-health", "standards", "rules", "api", "bre"];
    for (const o of olds.map((x) => `/rapidmoney/${x}`)) {
      const [path, q = ""] = (REDIRECTS.find((r) => r.from === o)?.to || o).split("?");
      expect(routed[path], o).toBeDefined();
      const tab = new URLSearchParams(q).get("tab");
      if (tab) expect(routed[path].tabs.map((t) => t.key), o).toContain(tab);
    }
  });

  it("redirects the RapidMoney pages that became tabs (24-Dec-2026)", () => {
    const routed = Object.fromEntries(APP_ROUTES.map((r) => [r.path, r]));
    const olds = {
      "/rapidmoney/dashboard": ["/rapidmoney/live", null],
      "/rapidmoney/in-funnel": ["/rapidmoney/retargeting", "in-funnel"],
      "/rapidmoney/cohorts": ["/rapidmoney/customers", "cohorts"],
      "/rapidmoney/repeat-customers": ["/rapidmoney/retargeting", "repeat"],
    };
    for (const [old, [path, tab]] of Object.entries(olds)) {
      const r = REDIRECTS.find((x) => x.from === old);
      expect(r, old).toBeDefined();
      const [p, q = ""] = r.to.split("?");
      expect(p, old).toBe(path);
      expect(routed[p], old).toBeDefined();
      const t = new URLSearchParams(q).get("tab");
      expect(t, old).toBe(tab);
      if (t) expect(routed[p].tabs.map((x) => x.key), old).toContain(t);
    }
  });

  it("opens on one Overview page without tabs", () => {
    const home = APP_ROUTES.find((r) => r.path === "/");
    expect(home.end).toBe(true);
    expect(home.tabs).toBeUndefined();
  });

  it("routes every RapidMoney page under /rapidmoney and reaches it", () => {
    const routed = new Set(APP_ROUTES.map((r) => r.path));
    for (const item of navItems) {
      // One page is the dashboard root; the rest live under /rapidmoney.
      expect(item.path === "/" || item.path.startsWith("/rapidmoney"), item.path).toBe(true);
      expect(routed.has(item.path), item.path).toBe(true);
    }
  });

  it("only offers a tab to holders of its permission (item gate = any tab's)", () => {
    for (const item of navItems.filter((i) => i.tabs)) {
      expect(new Set(item.anyPermission || [item.permission]), item.path)
        .toEqual(new Set(item.tabs.flatMap((t) => t.permission)));
    }
  });

  it("sends the bare section path to Overview", () => {
    // /rapidmoney is what people type, since every page but Overview lives
    // under it. It is not a route; without this redirect it matched nothing
    // and the app rendered a blank page.
    const routed = new Set(APP_ROUTES.map((r) => r.path));
    const hit = REDIRECTS.find((r) => r.from === "/rapidmoney");
    expect(hit, "/rapidmoney must redirect").toBeDefined();
    expect(routed.has(hit.to), hit.to).toBe(true);
  });

  it("points every redirect at a path that exists", () => {
    const routed = new Set(APP_ROUTES.map((r) => r.path));
    for (const { from, to } of REDIRECTS) {
      expect(routed.has(to.split("?")[0]), `${from} -> ${to}`).toBe(true);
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
