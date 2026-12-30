import { describe, expect, it } from "vitest";
import { alignDays, change, comparePeriods } from "./periods";
import { byLeadType, flowCards, shortRange, withRepayment } from "./flow";

const pick = (k, e) => comparePeriods(k, e).map((p) => [p.from, p.to]);

describe("comparison periods", () => {
  it("covers the same days in each period", () => {
    expect(pick("day", "2026-12-29")).toEqual([["2026-12-29", "2026-12-29"], ["2026-12-28", "2026-12-28"], ["2026-12-22", "2026-12-22"]]);
    expect(pick("week", "2026-12-30")).toEqual([["2026-12-28", "2026-12-30"], ["2026-12-21", "2026-12-23"], ["2026-12-14", "2026-12-16"]]);
    expect(pick("month", "2026-12-31")).toEqual([["2026-12-01", "2026-12-31"], ["2026-11-01", "2026-11-30"], ["2026-10-01", "2026-10-31"]]);
    expect(pick("month", "2027-01-05")[1]).toEqual(["2026-12-01", "2026-12-05"]);
    expect(pick("week", "2026-12-27")[0]).toEqual(["2026-12-21", "2026-12-27"]);
  });
  it("puts day 1 beside day 1", () => {
    const p = comparePeriods("month", "2026-12-02");
    const rows = alignDays(p, [[{ date: "2026-12-01", sent: 5 }], [{ date: "2026-11-02", sent: 7 }], []], "sent");
    expect(rows.map((r) => [r.v0, r.v1, r.v2])).toEqual([[5, null, null], [null, 7, null]]);
    expect([change(110, 100), change(42.5, 40, true), change(5, 0), change(null, 1)]).toEqual([10, 2.5, null, null]);
  });
});

describe("sources", () => {
  const rows = [
    { source: "cready", lead_type: "In-house", signups: 5, af_paid: 2, disbursed: 1, rejected: 0, af_amount: 10, disbursed_amount: 100 },
    { source: "x", lead_type: "Channel partner", signups: 7, af_paid: 1, disbursed: 0, rejected: 3, af_amount: 5, disbursed_amount: 0 },
    { source: "Since the last update", lead_type: null, signups: 1 },
  ];
  it("adds up by who brought the lead", () => {
    expect(byLeadType(rows).map((r) => [r.lead_type, r.signups])).toEqual([["In-house", 5], ["Channel partner", 7], ["Organic", 0]]);
  });
  it("keeps a source that only has loans due", () => {
    const out = withRepayment(rows.slice(0, 2), [{ group: "x", due: 4, overdue: 1 }, { group: "old", due: 9 }]);
    expect(out.map((r) => [r.source, r.signups, r.due])).toEqual([["cready", 5, undefined], ["x", 7, 4], ["old", 0, 9]]);
  });
  it("shows fresh and repeat on the cards", () => {
    const c = flowCards({ signups: 1, af_paid: 9, af_amount: 1 }, null, { mix: { af_paid: { fresh: { n: 7 }, repeat: { n: 2 } } } });
    expect(c[1].lines).toContain("fresh 7 \u00b7 repeat 2");
    expect([shortRange({ dateFrom: "2026-10-01", dateTo: "2026-12-31" }), shortRange({ dateFrom: "2026-01-01", dateTo: "2026-12-31" }), shortRange({})])
      .toEqual([true, false, false]);
  });
});
