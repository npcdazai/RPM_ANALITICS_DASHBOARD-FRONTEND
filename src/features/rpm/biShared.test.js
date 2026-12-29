import { describe, expect, it, vi } from "vitest";
import { biStateWithShared, mergeSharedIntoBi } from "./filters";
import { biParams } from "./api";

describe("shared bar over the enterprise panel (Lead explorer, Cohorts)", () => {
  const shared = { dateFrom: "2026-12-01", dateTo: "2026-12-24", lenders: ["FINTREE"], lender: "FINTREE", channel: "group:vl,cl" };

  it("dates, lenders and channel come from the shared filter; other slices stay", () => {
    const m = mergeSharedIntoBi({ dateFrom: "2020-01-01", dateTo: "2020-01-02", lenders: ["OLD"], states: ["Delhi"] }, shared);
    expect(m.dateFrom).toBe("2026-12-01");
    expect(m.lenders).toEqual(["FINTREE"]);
    expect(m.states).toEqual(["Delhi"]);
    const p = biParams(m);
    expect(p.lenders).toBe("FINTREE");
    expect(p.channel).toBe("group:vl,cl");
    expect(p.states).toBe("Delhi");
  });

  it("All time sends no dates", () => {
    const p = biParams(mergeSharedIntoBi({}, { dateFrom: null, dateTo: null, lenders: [], channel: "" }));
    expect(p).toBeUndefined();
  });

  it("presets save and restore the shared range and lenders in one write", () => {
    const fState = { dims: { states: ["Goa"], lenders: [] }, applySaved: vi.fn() };
    const rpmF = { range: { label: "MTD", from: "a", to: "b" }, lenders: ["RULOANS"], apply: vi.fn() };
    const st = biStateWithShared(fState, rpmF);
    expect(st.snapshot).toEqual({ range: rpmF.range, dims: { states: ["Goa"], lenders: ["RULOANS"] } });
    st.applySaved({ range: { label: "Custom", from: "x", to: "y" }, dims: { lenders: ["FINTREE"], states: [] } });
    expect(fState.applySaved).toHaveBeenCalledWith({ dims: { states: [] } });
    expect(rpmF.apply).toHaveBeenCalledWith({ range: { label: "Custom", from: "x", to: "y" }, lenders: ["FINTREE"] });
  });
});
