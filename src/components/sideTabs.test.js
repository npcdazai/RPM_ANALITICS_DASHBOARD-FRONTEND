import { describe, expect, it } from "vitest";
import { subTabLinks } from "@/lib/tabs";

const item = { path: "/rapidmoney/funnel", tabs: [
  { key: "funnel", label: "Funnel", Component: {} },
  { key: "by-day", label: "By day", Component: {}, permission: "x" },
] };

describe("sidebar sub-tabs", () => {
  it("lists every tab, first without ?tab, keeps shared filters", () => {
    const l = subTabLinks(item, () => true, "/rapidmoney/funnel", "?tab=by-day&from=2026-12-01");
    expect(l.map((x) => x.key)).toEqual(["funnel", "by-day"]);
    expect(l[1].active).toBe(true);
    expect(l[0].to).not.toContain("tab=");
    expect(l[1].to).toContain("tab=by-day");
  });
  it("hides tabs without permission and lists nothing for one tab", () => {
    expect(subTabLinks(item, () => false, "/", "")).toEqual([]);
  });
  it("marks none active on another page", () => {
    expect(subTabLinks(item, () => true, "/rapidmoney/kyc", "").some((x) => x.active)).toBe(false);
  });
});
