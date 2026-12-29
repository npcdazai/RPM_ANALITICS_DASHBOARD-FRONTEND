import { describe, expect, it } from "vitest";
import { buildTableModel, expandColumns, fmtCell, nextSort, sortRows, toXlsxTable } from "./classTable";

const COLS = [
  { key: "lender", label: "Lender", fmt: "text" },
  { key: "apps", label: "Applications", fmt: "int", group: "Volume" },
  { key: "disb", label: "Disbursed", fmt: "int", group: "Volume", pctOf: "apps" },
  { key: "amt", label: "Amount", fmt: "amt", group: "Money", share: true },
  { key: "rate", label: "Rate", fmt: "pct", group: "Money", ratio: ["disb", "apps"] },
];
const ROWS = [
  { lender: "A", apps: 100, disb: 10, amt: 300000, rate: 10 },
  { lender: "B", apps: 50, disb: 20, amt: 100000, rate: 40 },
];

describe("classification table model", () => {
  it("formats the Indian way", () => {
    expect(fmtCell(1234567, "int")).toBe("12,34,567");
    expect(fmtCell(1234567, "amt")).toBe("₹12,34,567");
    expect(fmtCell(250000, "lakh")).toBe("₹2.50 L");
    expect(fmtCell(12.345, "pct")).toBe("12.3%");
    expect(fmtCell(null, "int")).toBe("–");
  });
  it("adds % columns after their count", () => {
    expect(expandColumns(COLS).map((c) => c.key)).toEqual(
      ["lender", "apps", "disb", "disb__pct", "amt", "amt__share", "rate"]);
  });
  it("totals counts, recomputes % from the sums, and labels the Total row", () => {
    const m = buildTableModel(COLS, ROWS);
    expect(m.total).toMatchObject({ lender: "Total", apps: 150, disb: 30, amt: 400000 });
    expect(m.total.rate).toBeCloseTo(20);
    expect(m.total.disb__pct).toBeCloseTo(20);
    expect(m.total.amt__share).toBeCloseTo(100);
    expect(m.rows[0].disb__pct).toBeCloseTo(10);
    expect(m.rows[0].amt__share).toBeCloseTo(75);
  });
  it("groups headers over contiguous columns", () => {
    expect(buildTableModel(COLS, ROWS).groups).toEqual([
      { label: "", span: 1 }, { label: "Volume", span: 3 }, { label: "Money", span: 3 }]);
  });
  it("omits the Total row for a single row", () => {
    expect(buildTableModel(COLS, [ROWS[0]]).total).toBeNull();
  });
  it("sorts numbers numerically, blanks last, cycling desc -> asc -> off", () => {
    const rows = [{ v: 2 }, { v: null }, { v: 10 }];
    expect(sortRows(rows, "v", "desc").map((r) => r.v)).toEqual([10, 2, null]);
    expect(sortRows(rows, "v", "asc").map((r) => r.v)).toEqual([2, 10, null]);
    expect(nextSort(null, "v")).toEqual({ key: "v", dir: "desc" });
    expect(nextSort({ key: "v", dir: "desc" }, "v")).toEqual({ key: "v", dir: "asc" });
    expect(nextSort({ key: "v", dir: "asc" }, "v")).toBeNull();
  });
  it("lays out an Excel sheet with numbers, the Total row and groups", () => {
    const t = toXlsxTable(buildTableModel(COLS, ROWS), "Lenders");
    expect(t.head[0]).toBe("Lender");
    expect(t.rows).toHaveLength(3);
    expect(t.rows[2][1]).toBe(150);
    expect(t.kinds[2]).toBe("tot");
    expect(t.groups).toEqual([{ t: "Volume", span: 3 }, { t: "Money", span: 3 }]);
  });
});
