import { describe, expect, it, vi } from "vitest";

// The route table eagerly imports the Overview page; its UI is irrelevant here.
vi.mock("@/features/overview/pages/OverviewPage", () => ({ default: () => null }));

const { APP_ROUTES, NAV_SECTIONS, UNLISTED_ROUTES } = await import("./routes");

describe("route config", () => {
  it("has unique paths", () => {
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

  it("can preload every lazy page chunk", () => {
    for (const route of APP_ROUTES.filter((r) => r.path !== "/")) {
      expect(typeof route.Component.preload, route.path).toBe("function");
    }
  });

  it("keeps the URL-only pages routed", () => {
    // Asserted by containment, not exact equality: hiding a page from the
    // sidebar is a deliberate, recurring request, and an exact list turns every
    // such change into a failing test that says nothing about what broke.
    const paths = UNLISTED_ROUTES.map((r) => r.path);
    for (const path of ["/utm", "/dropoff", "/credit", "/bre"]) {
      expect(paths, path).toContain(path);
    }
  });

  it("keeps unlisted pages out of the sidebar", () => {
    const navPaths = new Set(NAV_SECTIONS.flatMap((s) => s.items).map((i) => i.path));
    for (const route of UNLISTED_ROUTES) {
      expect(navPaths.has(route.path), route.path).toBe(false);
    }
  });
});
