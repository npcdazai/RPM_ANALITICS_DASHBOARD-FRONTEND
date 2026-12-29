import { describe, expect, it } from "vitest";
import { byLenderColumns, endpointListed, joinDaily, lenderKey, pivotFunnelByLender } from "./funnelSplit";

const fx = (reach, summary = {}) => ({
  steps: [
    { step: "signup", label: "Sign up", reached: reach[0] },
    { step: "mpin_set", label: "MPIN", reached: 5, legacy: true },
    { step: "assessment_fee_payment", label: "Assessment fee", reached: reach[1] },
    { step: "disbursement", label: "Disbursement", reached: reach[2] },
  ],
  summary,
});

describe("funnel by lender pivot", () => {
  it("one row per step, per-lender reached, % of start and % of AF paid", () => {
    const { rows, lenders } = pivotFunnelByLender([
      { lender: "FINTREE", data: fx([200, 50, 10], { started: 200, completed: 10 }) },
      { lender: "Ru Loans", data: fx([100, 40, 20]) },
    ]);
    expect(rows.map((r) => r.step)).toEqual(["signup", "assessment_fee_payment", "disbursement"]);
    const k = lenderKey("Ru Loans");
    expect(k).toBe("l_Ru_Loans");
    expect(rows[2][k]).toBe(20);
    expect(rows[2][`${k}__first`]).toBe(20);
    expect(rows[2][`${k}__af`]).toBe(50);
    expect(rows[0][`${k}__af`]).toBeNull(); // before the AF step
    expect(lenders[0]).toMatchObject({ lender: "FINTREE", started: 200, completed: 10, af_reached: 50 });
  });
  it("skips lenders whose call has not answered", () => {
    const { lenders } = pivotFunnelByLender([{ lender: "A", data: undefined }, { lender: "B", data: fx([1, 1, 1]) }]);
    expect(lenders.map((l) => l.lender)).toEqual(["B"]);
  });
  it("columns are grouped by lender", () => {
    const cols = byLenderColumns([{ lender: "A", key: "l_A" }]);
    expect(cols.map((c) => c.group)).toEqual([undefined, "A", "A", "A"]);
  });
});

describe("event-basis day table", () => {
  it("joins trend and AF on day, newest first", () => {
    const rows = joinDaily(
      [{ day: "2026-12-01", applications: 10, disbursals: 2, amount: 9000 }],
      [{ day: "2026-12-02", payments: 4, amount: 396 }, { day: "2026-12-01", payments: 3, amount: 297 }],
    );
    expect(rows.map((r) => r.day)).toEqual(["2026-12-02", "2026-12-01"]);
    expect(rows[1]).toMatchObject({ applications: 10, af_paid: 3, disbursals: 2, disbursed_amount: 9000 });
    expect(rows[0].applications).toBe(0);
  });
});

describe("endpoint availability from the filter-support map", () => {
  it("null until the map is known, then true/false", () => {
    expect(endpointListed(null, "/rpm/x")).toBeNull();
    expect(endpointListed({ "/api/rpm/x": {} }, "/rpm/x")).toBe(true);
    expect(endpointListed({ "/api/rpm/y": {} }, "/rpm/x")).toBe(false);
  });
});
