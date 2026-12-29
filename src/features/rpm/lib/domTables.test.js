import { describe, expect, it } from "vitest";
import { parseCell, textGridToTable } from "./domTables";

describe("page table export", () => {
  it("parses Indian money, lakhs, % and pp", () => {
    expect(parseCell("₹1,23,456")).toEqual({ v: 123456, kind: "N" });
    expect(parseCell("₹1.23 L")).toEqual({ v: 123000, kind: "N" });
    expect(parseCell("12.50%")).toEqual({ v: 12.5, kind: "P" });
    expect(parseCell("-2.1 pp")).toEqual({ v: -2.1, kind: "P" });
    expect(parseCell("—")).toEqual({ v: "", kind: "" });
    expect(parseCell("FINTREE")).toEqual({ v: "FINTREE", kind: "" });
    expect(parseCell("2026-12-01")).toEqual({ v: "2026-12-01", kind: "" });
  });
  it("grid -> table with column kinds", () => {
    const t = textGridToTable("Dues", [["Month", "Due", "% Paid"], ["Dec", "₹1,000", "50%"], ["Total", "₹2,000"]]);
    expect(t.head).toEqual(["Month", "Due", "% Paid"]);
    expect(t.rows[1]).toEqual(["Total", 2000, ""]);
    expect(t.xkinds).toEqual(["", "N", "P"]);
  });
});
