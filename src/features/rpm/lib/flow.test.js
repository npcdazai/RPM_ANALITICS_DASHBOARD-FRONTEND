import { describe, expect, it } from "vitest";
import { flowCards } from "./flow";

const d = { date_from: "2026-12-29", signups: 100, af_paid: 50, af_paid_new: 20, af_amount: 990, disbursed: 30,
  disbursed_new: 4, disbursed_amount: 9000, rejected: 60, rejected_new: 25, signups_all_lenders: false };

describe("flowCards", () => {
  it("always shows the flow in the same order", () => {
    expect(flowCards(d).map((c) => c.label)).toEqual(["Sign-ups", "AF paid", "Disbursed", "Rejected"]);
    expect(flowCards(undefined).map((c) => c.value)).toEqual(["\u2014", "\u2014", "\u2014", "\u2014"]);
  });
  it("says how much belongs to these sign-ups, and compares", () => {
    const c = flowCards(d, { signups: 80, af_paid: 0, disbursed: 40, rejected: 60 }, { prevLabel: "Yesterday" });
    expect(c[2].lines).toEqual(["9000 \u00b7 4 from these sign-ups", "Yesterday: 40 (-25.0%)"]);
    expect(c[0].lines[1]).toBe("Yesterday: 80 (+25.0%)");
    expect(c[1].lines[1]).toBe("Yesterday: 0");
  });
  it("does not claim a share for all time, and flags the lender case", () => {
    const c = flowCards({ ...d, date_from: null, signups_all_lenders: true });
    expect(c[3].lines).toEqual([]);
    expect(c[0].lines[0]).toContain("no lender yet");
  });
});
