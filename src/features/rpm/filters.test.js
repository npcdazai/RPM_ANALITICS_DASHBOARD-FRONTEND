import { describe, expect, it } from "vitest";
import { biParams } from "./api";
import { CUSTOM, DEFAULT_PRESET, ENTERPRISE_PRESETS, PRESETS, resolvePreset, today } from "./filters";

describe("RapidMoney enterprise filter utilities", () => {
  it("defines expected enterprise presets including Today, MTD and All time", () => {
    const labels = ENTERPRISE_PRESETS.map((p) => p[0]);
    expect(labels).toContain("Today");
    expect(labels).toContain("Last 7 days");
    expect(labels).toContain("Last 30 days");
    expect(labels).toContain("MTD");
    expect(labels).toContain("Prev month");
    expect(labels).toContain("All time");
    expect(PRESETS.length).toBeGreaterThanOrEqual(4);
  });

  it("serializes multi-select arrays and numeric ranges cleanly without empty params", () => {
    const p = biParams({
      dateFrom: "2026-12-01",
      dateTo: "2026-12-15",
      compareMode: "prev_period",
      lenders: ["FINTREE FINANCE PRIVATE LIMITED", "EMKAY CONSULTANTS LIMITED"],
      states: ["Maharashtra"],
      empTypes: ["Salaried"],
      platforms: [],
      loanAmtMin: 5000,
      loanAmtMax: "",
      customerType: "returning",
    });
    expect(p).toEqual({
      date_from: "2026-12-01",
      date_to: "2026-12-15",
      compare_mode: "prev_period",
      lenders: "FINTREE FINANCE PRIVATE LIMITED,EMKAY CONSULTANTS LIMITED",
      states: "Maharashtra",
      emp_types: "Salaried",
      loan_amt_min: 5000,
      customer_type: "returning",
    });
  });

  it("returns undefined when no filter keys are set", () => {
    expect(biParams({})).toBeUndefined();
  });
});

describe("shared period presets", () => {
  it("offers the same periods QuickMoney does", () => {
    // No Custom button: From/To are always on screen, so typing a date IS
    // the custom case and a button for it would do nothing.
    expect(PRESETS.map((p) => p[0])).toEqual([
      "Today", "Yesterday", "Last 7 days", "Last 30 days",
      "MTD", "Year to date", "All time",
    ]);
    expect(PRESETS.map((p) => p[0])).not.toContain(CUSTOM);
  });

  it("resolves against the day it is asked, not the day the module loaded", () => {
    // The bug this guards: dates baked in at import leave a dashboard open
    // overnight querying yesterday as if it were today.
    const t = today();
    expect(resolvePreset(PRESETS, "Today")).toEqual({ from: t, to: t });
    expect(resolvePreset(PRESETS, "MTD")).toEqual({ from: `${t.slice(0, 7)}-01`, to: t });
    expect(resolvePreset(PRESETS, "Year to date")).toEqual({ from: `${t.slice(0, 4)}-01-01`, to: t });
  });

  it("treats All time as an unbounded range and Custom as having no resolver", () => {
    expect(resolvePreset(PRESETS, "All time")).toEqual({ from: null, to: null });
    expect(resolvePreset(PRESETS, CUSTOM)).toBeNull();
  });

  it("keeps every enterprise preset resolvable", () => {
    for (const [label, resolve] of ENTERPRISE_PRESETS) {
      expect(typeof resolve, label).toBe("function");
      const r = resolve();
      expect(Object.keys(r).sort(), label).toEqual(["from", "to"]);
    }
  });
});

describe("default period", () => {
  it("opens every page on the same dates (month to date)", () => {
    expect(DEFAULT_PRESET).toBe("MTD");
    const t = today();
    expect(resolvePreset(PRESETS, DEFAULT_PRESET)).toEqual({ from: `${t.slice(0, 7)}-01`, to: t });
  });

  it("names a preset that actually exists", () => {
    // Guards the bug this replaced: pages asked for "7d" and "90d", which
    // match nothing, so they showed 30 days with no preset button lit.
    expect(PRESETS.map((p) => p[0])).toContain(DEFAULT_PRESET);
  });
});
