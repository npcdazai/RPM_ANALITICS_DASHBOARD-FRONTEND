import { describe, expect, it } from "vitest";
import { redirectTarget, visibleTabs } from "./tabs";

describe("visibleTabs", () => {
  it("keeps the tabs whose permission is held, in order", () => {
    const tabs = [{ key: "a", permission: "p.a" }, { key: "b", permission: "p.b" }, { key: "c" }];
    expect(visibleTabs(tabs, (p) => p === "p.b").map((t) => t.key)).toEqual(["b", "c"]);
  });
});

describe("redirectTarget", () => {
  it("carries the old query string and lets the target's keys win", () => {
    expect(redirectTarget("/intel/funnel?tab=by-day", "?from=2026-12-01&tab=x"))
      .toBe("/intel/funnel?from=2026-12-01&tab=by-day");
  });
  it("returns the bare path when there is no query", () => {
    expect(redirectTarget("/", "")).toBe("/");
  });
});
