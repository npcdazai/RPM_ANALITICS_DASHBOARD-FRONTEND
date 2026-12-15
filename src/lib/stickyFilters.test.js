import { describe, it, expect, beforeEach } from "vitest";
import {
  CANON,
  clearStickyFilters,
  fromCanonPreset,
  readDateRange,
  readFamily,
  toCanonPreset,
  writeDateRange,
  writeFamily,
} from "./stickyFilters";

/* vitest runs with environment "node", so there is no sessionStorage. */
function installMemorySessionStorage() {
  const m = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
}

beforeEach(() => {
  installMemorySessionStorage();
  clearStickyFilters();
});

describe("preset translation", () => {
  it("maps each family's own spelling onto the shared vocabulary", () => {
    expect(toCanonPreset("intel", "7")).toBe(CANON.LAST7);
    expect(toCanonPreset("kpi", "7d")).toBe(CANON.LAST7);
    expect(toCanonPreset("global", "last7")).toBe(CANON.LAST7);
    expect(toCanonPreset("intel", "yday")).toBe(CANON.YESTERDAY);
  });

  it("round-trips a range picked in one family into another", () => {
    // "Last 30 days" picked on an intel page, read on a KPI page.
    expect(fromCanonPreset("kpi", toCanonPreset("intel", "30"))).toBe("30d");
    // …and back again.
    expect(fromCanonPreset("intel", toCanonPreset("kpi", "30d"))).toBe("30");
  });

  it("treats an unknown preset as custom rather than guessing", () => {
    expect(toCanonPreset("kpi", "nonsense")).toBe(CANON.CUSTOM);
    expect(toCanonPreset("nosuchfamily", "7d")).toBe(CANON.CUSTOM);
  });

  it("returns null when the target family has no equivalent preset", () => {
    // KPI offers 90D; intel has no 90-day button, so the caller must fall
    // back to the literal dates instead of inventing a preset.
    expect(fromCanonPreset("intel", CANON.LAST90)).toBeNull();
    // intel's "Since start" has no KPI equivalent either.
    expect(fromCanonPreset("kpi", CANON.ALL)).toBeNull();
    // A custom range is never a preset anywhere.
    expect(fromCanonPreset("global", CANON.CUSTOM)).toBeNull();
  });
});

describe("the shared date range", () => {
  it("is empty before anything is stored", () => {
    expect(readDateRange()).toBeNull();
  });

  it("stores and returns a range", () => {
    writeDateRange({ preset: CANON.LAST7, from: "2026-12-09", to: "2026-12-15" });
    expect(readDateRange()).toEqual({
      preset: CANON.LAST7,
      from: "2026-12-09",
      to: "2026-12-15",
    });
  });

  it("rejects a malformed or reversed range instead of storing it", () => {
    writeDateRange({ preset: CANON.CUSTOM, from: "not-a-date", to: "2026-12-15" });
    expect(readDateRange()).toBeNull();
    writeDateRange({ preset: CANON.CUSTOM, from: "", to: "" });
    expect(readDateRange()).toBeNull();
    // from after to would make every query downstream return nothing.
    writeDateRange({ preset: CANON.CUSTOM, from: "2026-12-15", to: "2026-12-09" });
    expect(readDateRange()).toBeNull();
  });

  it("keeps the last good range when a later write is rejected", () => {
    writeDateRange({ preset: CANON.MTD, from: "2026-12-01", to: "2026-12-15" });
    writeDateRange({ preset: CANON.CUSTOM, from: "2026-12-20", to: "2026-12-10" });
    expect(readDateRange()?.from).toBe("2026-12-01");
  });

  it("defaults a missing preset to custom", () => {
    writeDateRange({ from: "2026-11-01", to: "2026-11-30" });
    expect(readDateRange()?.preset).toBe(CANON.CUSTOM);
  });
});

describe("per-family filters", () => {
  it("keeps families apart, so one page's channel cannot leak into another", () => {
    // `channel` means "web | app" to the global bar but a partner name to
    // intel; sharing them would send nonsense to the API.
    writeFamily("global", { channel: "web" });
    writeFamily("intel", { channel: "Some Partner Ltd" });
    expect(readFamily("global")).toEqual({ channel: "web" });
    expect(readFamily("intel")).toEqual({ channel: "Some Partner Ltd" });
    expect(readFamily("kpi")).toEqual({});
  });

  it("merges a patch instead of replacing the whole family", () => {
    writeFamily("intel", { channel: "A", basis: "cohort" });
    writeFamily("intel", { view: "family" });
    expect(readFamily("intel")).toEqual({ channel: "A", basis: "cohort", view: "family" });
  });

  it("forgets a filter cleared back to 'all' rather than storing the blank", () => {
    writeFamily("intel", { channel: "A" });
    writeFamily("intel", { channel: "" });
    expect(readFamily("intel").channel).toBeUndefined();
  });

  it("clearStickyFilters drops the dates and every family", () => {
    writeDateRange({ preset: CANON.LAST7, from: "2026-12-09", to: "2026-12-15" });
    writeFamily("kpi", { region: "Maharashtra" });
    clearStickyFilters();
    expect(readDateRange()).toBeNull();
    expect(readFamily("kpi")).toEqual({});
  });
});

describe("hostile storage", () => {
  it("survives a corrupt record rather than throwing on every page load", () => {
    globalThis.sessionStorage.setItem("qm.stickyFilters.v1", "{not json");
    expect(readDateRange()).toBeNull();
    expect(readFamily("intel")).toEqual({});
  });

  it("is a no-op when sessionStorage is unavailable (Safari private mode)", () => {
    delete globalThis.sessionStorage;
    expect(() => writeDateRange({ preset: CANON.LAST7, from: "2026-12-09", to: "2026-12-15" })).not.toThrow();
    expect(readDateRange()).toBeNull();
    expect(() => clearStickyFilters()).not.toThrow();
  });
});
