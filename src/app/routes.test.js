import { describe, expect, it, vi } from "vitest";

// Every page (Overview included) is lazy; the mock keeps the test free of its UI.
vi.mock("@/features/overview/pages/OverviewPage", () => ({ default: () => null }));

const { APP_ROUTES, NAV_SECTIONS, UNLISTED_ROUTES } = await import("./routes");
const { INTEL_PAGES } = await import("@/features/intel/pages");

describe("route config", () => {
  it("has unique paths across all routes", () => {
    const paths = APP_ROUTES.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("gives every sidebar entry a label, icon and component", () => {
    for (const item of NAV_SECTIONS.flatMap((s) => s.items)) {
      expect(item.label, item.path).toBeTruthy();
      expect(item.icon, item.path).toBeTruthy();
      expect(item.Component, item.path).toBeTruthy();
    }
  });

  it("gives every entry a permission gate", () => {
    for (const item of NAV_SECTIONS.flatMap((s) => s.items)) {
      expect(item.permission || item.anyPermission?.length, item.path).toBeTruthy();
    }
  });

  it("gives every section a known module", async () => {
    const { MODULE_KEYS } = await import("@/lib/modules");
    for (const section of NAV_SECTIONS) {
      expect(MODULE_KEYS, section.label).toContain(section.module);
    }
  });

  it("can preload every lazy page chunk", () => {
    for (const route of APP_ROUTES) {   // "/" too: Overview is lazy (keeps recharts off the first load)
      expect(typeof route.Component.preload, route.path).toBe("function");
    }
  });

  it("keeps the URL-only pages routed", () => {
    const paths = UNLISTED_ROUTES.map((r) => r.path);
    for (const path of ["/business/executive-overview", "/utm", "/dropoff", "/credit", "/bre"]) {
      expect(paths, path).toContain(path);
    }
  });

  it("keeps unlisted pages out of the sidebar", () => {
    const navPaths = new Set(NAV_SECTIONS.flatMap((s) => s.items).map((i) => i.path));
    for (const route of UNLISTED_ROUTES) {
      expect(navPaths.has(route.path), route.path).toBe(false);
    }
  });

  it("registers all 25 Intel pages with unique paths and valid permissions", () => {
    expect(INTEL_PAGES).toHaveLength(25);
    const intelPaths = INTEL_PAGES.map((p) => p.path);
    expect(new Set(intelPaths).size).toBe(25);

    const navItemsByPath = Object.fromEntries(
      NAV_SECTIONS.flatMap((s) => s.items).map((i) => [i.path, i]),
    );

    for (const intelPage of INTEL_PAGES) {
      const registered = navItemsByPath[intelPage.path];
      expect(registered, `Missing route for ${intelPage.path}`).toBeDefined();
      expect(registered.label).toBe(intelPage.label);
      expect(registered.permission).toBe(intelPage.permission);
      expect(registered.permission.startsWith("dash.")).toBe(true);
      expect(registered.icon).toBe(intelPage.icon);
      expect(registered.Component).toBeDefined();
    }
  });

  it("preserves exact Intel group order in NAV_SECTIONS", () => {
    const expectedGroups = [
      "Overview",
      "Business",
      "Sources & lenders",
      "Journey",
      "Collections",
      "Money",
      "Records",
      "Analytics",
      "Key Metrics",
      "Admin",
    ];

    const actualGroups = NAV_SECTIONS.map((s) => s.label);
    expect(actualGroups).toEqual(expectedGroups);
  });
});
