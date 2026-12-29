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
    // 24-Dec-2026: flow order, same as the QuickMoney redesign. The pages
    // behind it are RapidMoney's own.
    expect(NAV_SECTIONS.map((s) => [s.label, s.items.map((i) => i.label)])).toEqual([
      ["Overview", ["Overview"]],
      ["Performance", ["Target vs actual", "Daily", "Monthly", "Quarterly", "Yearly"]],
      ["Acquire", ["Channels", "Campaigns", "Channel partners"]],
      ["Convert", ["Funnel", "Pipeline now", "BRE funnel (CRIF + Credeau)", "Conversion funnel", "KYC", "Assessment fees", "Rejections"]],
      ["Lend", ["Disbursals", "Lenders", "Lender limits"]],
      ["Collect", ["Collections MIS", "Collections", "Repayments", "NPA", "Collection allocation"]],
      ["Customers", ["Customers"]],
      ["Earn", ["Economics", "Forecast"]],
      ["Records & ops", ["Alerts and checks", "Lead explorer", "Database & quality", "Standards", "Commercial rules",
        "API monitoring", "BRE", "Users", "Roles", "Permission matrix", "Audit Log"]],
    ]);
  });

  it("redirects the RapidMoney pages that became tabs (24-Dec-2026)", () => {
    const routed = Object.fromEntries(APP_ROUTES.map((r) => [r.path, r]));
    const olds = {
      "/rapidmoney/dashboard": ["/", "live"],
      "/rapidmoney/in-funnel": ["/rapidmoney/pipeline", null],
      "/rapidmoney/cohorts": ["/rapidmoney/customers", "cohorts"],
      "/rapidmoney/repeat-customers": ["/rapidmoney/customers", "repeat"],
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

  it("opens Overview on the overview tab and keeps the live day as a tab", () => {
    const home = APP_ROUTES.find((r) => r.path === "/");
    expect(home.end).toBe(true);
    expect(home.tabs.map((t) => t.key)).toEqual(["overview", "live", "by-lender", "region"]);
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
        .toEqual(new Set(item.tabs.map((t) => t.permission)));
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
