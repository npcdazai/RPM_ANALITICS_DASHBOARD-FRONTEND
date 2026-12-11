import { describe, expect, it } from "vitest";
import { buildSegments, chargeRows, segKey, segmentGrid, segmentTotals } from "./segments";

const FT = "FINTREE FINANCE PRIVATE LIMITED";
const RU = "RULOANS FINANCIAL SERVICES P LTD";

describe("segment targets", () => {
  it("builds a grid for every lender × type, prefilled from saved rows", () => {
    const g = segmentGrid([FT, RU], [{ lender: FT, ctype: "repeat", disb_count: 50, disb_amount: 300000 }]);
    expect(Object.keys(g)).toHaveLength(4);
    expect(g[segKey(FT, "repeat")]).toEqual({ disb_count: 50, disb_amount: 300000, af: "" });
    expect(g[segKey(RU, "fresh")]).toEqual({ disb_count: "", disb_amount: "", af: "" });
  });

  it("keeps saved lenders that are not in the meta list", () => {
    const g = segmentGrid([FT], [{ lender: "EMKAY", ctype: "fresh", disb_count: 1, disb_amount: 5 }]);
    expect(g[segKey("EMKAY", "fresh")].disb_count).toBe(1);
  });

  it("sends only rows with values, as numbers", () => {
    const g = segmentGrid([FT, RU]);
    g[segKey(FT, "fresh")] = { disb_count: "100", disb_amount: "500000", af: "" };
    expect(buildSegments(g)).toEqual([{ lender: FT, ctype: "fresh", disb_count: 100, disb_amount: 500000 }]);
  });

  it("totals = sum of the parts", () => {
    const t = segmentTotals([
      { disb_count: 100, disb_amount: 500000, af: 800 },
      { disb_count: 50, disb_amount: 300000, af: 200 },
    ]);
    expect(t).toEqual({ count: 150, amount: 800000, ats: 800000 / 150, af: 1000 });
    expect(segmentTotals([{ disb_count: 1, disb_amount: 2 }]).af).toBeNull();
    expect(segmentTotals([]).ats).toBeNull();
  });
});

describe("charge sharing rows", () => {
  it("upgrades legacy rows to one row per type", () => {
    expect(chargeRows([{ lender: FT, lender_share_pct: 30 }])).toEqual([
      { lender: FT, charge_type: "bounce", qm_share_pct: 70, effective_from: "2026-01-01" },
      { lender: FT, charge_type: "penal", qm_share_pct: 70, effective_from: "2026-01-01" },
    ]);
  });
  it("keeps typed rows", () => {
    const r = { lender: FT, charge_type: "bounce", qm_share_pct: 0, effective_from: "2026-12-01" };
    expect(chargeRows([r])).toEqual([r]);
  });
});
