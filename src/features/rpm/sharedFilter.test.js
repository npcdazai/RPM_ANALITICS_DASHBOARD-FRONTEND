import { describe, expect, it } from "vitest";
import { installMemoryStorage } from "@/test/memoryStorage";
import {
  CUSTOM, FILTER_STORAGE_KEY, filterObject, loadStoredFilter, normaliseChannelOptions, parseFilterSearch,
  rangeFrom, resolveFilterSupport, saveStoredFilter, today, withSharedFilters, writeFilterSearch,
} from "./filters";
import { DEFAULT_FILTER_SUPPORT, mergeSupportMaps } from "./filterSupport";

describe("shared filter in the URL", () => {
  it("returns null when the URL carries no shared key", () => {
    expect(parseFilterSearch("?tab=repeat")).toBeNull();
  });
  it("round-trips preset, lenders and channels (groups too), keeping other keys", () => {
    const q = writeFilterSearch("?tab=live", {
      range: rangeFrom({ preset: "MTD" }), lenders: ["RULOANS", "FINTREE"], channels: ["group:valueleaf", "cl"],
    });
    expect(q.get("tab")).toBe("live");
    expect(q.get("from")).toBeNull(); // presets are re-resolved, not frozen
    const back = parseFilterSearch(q.toString());
    expect(back.preset).toBe("MTD");
    expect(back.lenders).toEqual(["RULOANS", "FINTREE"]);
    expect(back.channels).toEqual(["group:valueleaf", "cl"]);
  });
  it("keeps Custom dates and re-resolves presets against today", () => {
    const q = writeFilterSearch("", { range: { label: CUSTOM, from: "2026-12-01", to: "2026-12-23" } });
    expect(rangeFrom(parseFilterSearch(q.toString()))).toEqual({ label: CUSTOM, from: "2026-12-01", to: "2026-12-23" });
    expect(rangeFrom({ preset: "Today" }).to).toBe(today());
    expect(rangeFrom({}, "Last 7 days").label).toBe("Last 7 days");
    expect(rangeFrom({}, "nonsense").label).toBe("Today");
  });
  it("sends comma-joined lists to the endpoints", () => {
    const f = filterObject({ from: "a", to: "b" }, ["X", "Y"], ["group:g"]);
    expect(f).toMatchObject({ dateFrom: "a", dateTo: "b", lender: "X,Y", channel: "group:g" });
  });
  it("carries only the shared keys into a sidebar link", () => {
    expect(withSharedFilters("/rapidmoney/kyc", "?preset=MTD&lender=A&tab=x&q=1"))
      .toBe("/rapidmoney/kyc?preset=MTD&lender=A");
    expect(withSharedFilters("/?tab=live", "?preset=MTD")).toBe("/?tab=live&preset=MTD");
    expect(withSharedFilters("/rapidmoney/kyc", "")).toBe("/rapidmoney/kyc");
  });
  it("remembers the filter in localStorage", () => {
    const st = installMemoryStorage();
    st.removeItem(FILTER_STORAGE_KEY);
    expect(loadStoredFilter(st)).toBeNull();
    saveStoredFilter({ range: { label: "MTD" }, lenders: ["A"], channels: ["group:g"] }, st);
    expect(loadStoredFilter(st)).toMatchObject({ preset: "MTD", lenders: ["A"], channels: ["group:g"] });
    st.setItem(FILTER_STORAGE_KEY, "{not json");
    expect(loadStoredFilter(st)).toBeNull();
  });
});

describe("channel dropdown options", () => {
  it("accepts the new shape with groups first", () => {
    const out = normaliseChannelOptions([
      { value: "cl", label: "CreditLinks", kind: "channel", n: 5 },
      { value: "group:vl", label: "ValueLeaf", kind: "group", members: ["vl", "VL"], n: 9 },
    ]);
    expect(out.map((o) => o.value)).toEqual(["group:vl", "cl"]);
  });
  it("accepts the old [{channel, loans}] shape", () => {
    expect(normaliseChannelOptions([{ channel: "cl", loans: 3 }])).toEqual([
      { value: "cl", label: "cl", kind: "channel", members: [], n: 3 },
    ]);
    expect(normaliseChannelOptions(null)).toEqual([]);
  });
});

describe("filter support", () => {
  const meta = mergeSupportMaps(null);
  it("disables a filter no endpoint on the page honours, with the reason", () => {
    const s = resolveFilterSupport({ endpoints: ["/rpm/partners/summary"], metaMap: meta });
    expect(s.lender.enabled).toBe(false);
    expect(s.lender.note).toMatch(/partners/);
  });
  it("keeps it on when some sections honour it, naming the ones that do not", () => {
    const s = resolveFilterSupport({ endpoints: ["/rpm/overview", "/rpm/lenders/performance"], metaMap: meta });
    expect(s.lender.enabled).toBe(true);
    expect(s.lender.note).toMatch(/lender table/);
    expect(s.channel).toEqual({ enabled: true, note: "" });
  });
  it("lets the server map and filters_applied override the defaults", () => {
    const server = mergeSupportMaps({ "/api/rpm/partners/summary": { lender: true, channel: true } });
    expect(resolveFilterSupport({ endpoints: ["/rpm/partners/summary"], metaMap: server }).lender.enabled).toBe(true);
    const s = resolveFilterSupport({ responses: [{ filters_applied: { lender: false, channel: true, note: "x" } }] });
    expect(s.lender).toEqual({ enabled: false, note: "x" });
  });
  it("falls back to the page's declaration with no server info", () => {
    expect(resolveFilterSupport({ declared: { channel: "no partner here" } }).channel)
      .toEqual({ enabled: false, note: "no partner here" });
    expect(resolveFilterSupport({}).lender.enabled).toBe(true);
  });
  it("covers every new contract endpoint", () => {
    for (const p of ["/rpm/overview/exec", "/rpm/funnel/movement"]) expect(DEFAULT_FILTER_SUPPORT[p]).toBeDefined();
  });
});
