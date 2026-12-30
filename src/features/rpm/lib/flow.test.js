import { describe, expect, it } from "vitest";
import { flowCards, weekly } from "./flow";

const d = { date_from: "2026-12-29", signups: 100, af_paid: 50, af_paid_new: 20, af_amount: 990, disbursed: 30,
  disbursed_new: 4, disbursed_amount: 9000, rejected: 60, rejected_new: 25, signups_all_lenders: false };

describe("flowCards", () => {
  it("always shows the flow in the same order", () => {
    expect(flowCards(d).map((c) => c.label)).toEqual(["Sign-ups", "AF paid", "Disbursed", "Rejected"]);
    expect(flowCards(undefined).map((c) => c.value)).toEqual(["\u2014", "\u2014", "\u2014", "\u2014"]);
  });
  it("shows the amount, and compares", () => {
    const c = flowCards(d, { signups: 80, af_paid: 0, disbursed: 40, rejected: 60 }, { prevLabel: "Yesterday" });
    expect(c[2].lines).toEqual(["9000", "Yesterday: 40 (-25.0%)"]);
    expect(c[0].lines[1]).toBe("Yesterday: 80 (+25.0%)");
    expect(c[1].lines[1]).toBe("Yesterday: 0");
  });
  it("keeps cards without an amount clean, and flags the lender case", () => {
    const c = flowCards({ ...d, date_from: null, signups_all_lenders: true });
    expect(c[3].lines).toEqual([]);
    expect(c[0].lines[0]).toContain("no lender yet");
  });
});

describe("weekly", () => {
  it("adds days to Monday weeks and compares full weeks only", () => {
    const rows = Array.from({ length: 16 }, (_, i) => ({ day: `2026-12-${String(i + 7).padStart(2, "0")}`, signups: i < 7 ? 10 : 20 }));
    const w = weekly(rows);
    expect(w.map((x) => [x.day, x.days, x.signups])).toEqual([["2026-12-07", 7, 70], ["2026-12-14", 7, 140], ["2026-12-21", 2, 40]]);
    expect(w.map((x) => x.signups_wow)).toEqual([null, 100, null]);
  });
});
