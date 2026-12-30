import { describe, expect, it } from "vitest";
import { fmtCompact, fmtMonth, fmtPct, formatCurrency, formatIndian, formatNumber, formatRupees } from "./format";
import { moneyText, moneyUnit, setMoneyUnit } from "./moneyUnit";

describe("formatNumber", () => {
  it("uses Indian digit grouping", () => {
    expect(formatNumber(1000000)).toBe("10,00,000");
  });
  it("treats null/undefined as zero", () => {
    expect(formatNumber(null)).toBe("0");
    expect(formatNumber(undefined)).toBe("0");
  });
});

describe("money", () => {
  it("shows every total in the one chosen unit", () => {
    setMoneyUnit("lakh");
    expect([formatCurrency(12345678), fmtCompact(150000), fmtCompact(-250000), fmtCompact(99), fmtCompact(0)])
      .toEqual(["₹123.46 L", "₹1.50 L", "-₹2.50 L", "<₹0.01 L", "₹0.00 L"]);
    setMoneyUnit("crore");
    expect(formatCurrency(12345678)).toBe("₹1.23 Cr");
    setMoneyUnit("full");
    expect([formatCurrency(1234567.89), fmtCompact(150000)]).toEqual(["₹12,34,568", "₹1,50,000"]);
    setMoneyUnit("nonsense");
    expect(moneyUnit()).toBe("full");
    setMoneyUnit("lakh");
  });
  it("follows the unit inside server sentences", () => {
    expect(moneyText("₹14,64,83,012 paid of ₹99 · ₹2.50 L")).toBe("₹1,464.83 L paid of ₹99 · ₹2.50 L");
    expect(moneyText(null)).toBe("");
  });
  it("keeps averages and counts in full", () => {
    expect(formatRupees(8640.4)).toBe("₹8,640");
    expect([formatIndian(283673), formatIndian(23000000), formatIndian(null)]).toEqual(["2,83,673", "2,30,00,000", "0"]);
  });
});

describe("fmtMonth / fmtPct", () => {
  it("renders YYYY-MM as Mon YYYY", () => {
    expect(fmtMonth("2026-09")).toBe("Sep 2026");
    expect(fmtMonth("")).toBe("");
  });
  it("renders one decimal percent", () => {
    expect(fmtPct(12.345)).toBe("12.3%");
    expect(fmtPct(null)).toBe("0%");
  });
});
