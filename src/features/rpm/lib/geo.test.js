import { describe, expect, it } from "vitest";
import { NOT_CAPTURED, normaliseGeo, plural, topBy } from "./geo";

describe("geo normaliser", () => {
  it("splits the not-captured row out and computes coverage", () => {
    const g = normaliseGeo({ rows: [
      { state: "Maharashtra", signups: 60, af_paid: 10, disbursals: 6, disbursed_amount: 54000 },
      { state: "Delhi", signups: 20, fees: 4, disbursals: 3, disbursed_amount: 30000 },
      { state: null, signups: 20, fees: 6, disbursals: 1, disbursed_amount: 9000 },
    ] }, "state");
    expect(g.rows.map((r) => r.region)).toEqual(["Maharashtra", "Delhi"]);
    expect(g.unknown.region).toBe(NOT_CAPTURED);
    expect(g.rows[0].fees).toBe(10);
    expect(g.coverage.signups).toBe(80);
    expect(g.coverage.disbursals).toBe(90);
    expect(topBy(g.rows, "disbursed_amount").region).toBe("Maharashtra");
  });
  it("server coverage and levels win; a bare list works", () => {
    const g = normaliseGeo({ rows: [{ name: "Pune", disbursals: 2 }], coverage: { disbursals: 77 }, levels: ["state", "city"] });
    expect(g.coverage.disbursals).toBe(77);
    expect(g.levels).toEqual(["state", "city"]);
    expect(normaliseGeo([{ city: "Unknown", disbursals: 1 }], "city").unknown.disbursals).toBe(1);
    expect(topBy([], "x")).toBeNull();
  });
});

describe("normaliseGeo with the backend /geo shape", () => {
  it("maps af_paid to the AF column and reads coverage_pct", () => {
    const out = normaliseGeo({
      rows: [
        { region: "Maharashtra", signups: 10, af_paid: 4, disbursals: 2, disbursed_amount: 1000, repayments: 1 },
        { region: "Not captured", signups: 90, af_paid: 1, disbursals: 0, disbursed_amount: 0, repayments: 0 },
      ],
      coverage_pct: { signups: 10, af_paid: 80, disbursals: 100 },
    });
    expect(out.rows[0].fees).toBe(4);
    expect(out.unknown.signups).toBe(90);
    expect(out.coverage.signups).toBe(10);
    expect(out.coverage.fees).toBe(80);
  });
});

describe("smaller regions grouped in one line", () => {
  it("is never the top region", () => {
    const { rows } = normaliseGeo({ rows: [{ region: "Pune", disbursals: 3 }, { region: "900 smaller pincodes together", disbursals: 90, grouped: true }] });
    expect(topBy(rows, "disbursals").region).toBe("Pune");
    expect([plural("city"), plural("State")]).toEqual(["cities", "States"]);
  });
});
