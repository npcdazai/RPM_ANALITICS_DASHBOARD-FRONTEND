import { describe, expect, it } from "vitest";
import { VIEWS, crossTable, extremes } from "./cohortPay";

const data = { total: { due: 1000 }, dims: { age: { label: "Age", rows: [
  { group: "21–25", due: 500, on_time_pct: 60, overdue_pct: 25 }, { group: "26–30", due: 480, on_time_pct: 80, overdue_pct: 10 },
  { group: "51 and above", due: 10, on_time_pct: 100, overdue_pct: 0 }, { group: "Not given", due: 100, on_time_pct: 99, overdue_pct: 1 }],
cross: [{ by: "lender", who: "A", group: "21–25", due: 30, on_time_pct: 61 }, { by: "lender", who: "B", group: "21–25", due: 5, on_time_pct: 0 },
  { by: "source", who: "x", group: "21–25", due: 30, on_time_pct: 50 }] } } };

describe("cohorts", () => {
  it("names the best and worst groups, leaving tiny ones out", () => {
    expect(extremes(data, "pay")).toEqual({ best: [expect.objectContaining({ group: "26–30", value: 80 })], worst: [expect.objectContaining({ group: "21–25", value: 60 })] });
    expect(extremes(data, "risk").worst[0].group).toBe("21–25");
    expect(extremes(null, "pay")).toEqual({ best: [], worst: [] });
  });
  it("compares lenders and hides cells with under 20 loans", () => {
    const t = crossTable(data.dims.age, "lender", "on_time_pct");
    expect(t.whos).toEqual(["A", "B"]);
    expect(t.rows[0]).toEqual({ group: "21–25", all: 60, A: 61, B: null });
  });
  it("has every overdue bucket in the risk view", () => {
    expect(VIEWS.risk.columns.filter((c) => c.group === "Overdue now")).toHaveLength(6);
  });
});
