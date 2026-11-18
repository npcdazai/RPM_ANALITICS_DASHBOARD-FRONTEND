import { describe, expect, it } from "vitest";
import { fmtCompact, fmtMonth, fmtPct, formatCurrency, formatIndian, formatNumber } from "./format";

describe("formatNumber", () => {
  it("uses Indian digit grouping", () => {
    expect(formatNumber(1000000)).toBe("10,00,000");
  });
  it("treats null/undefined as zero", () => {
    expect(formatNumber(null)).toBe("0");
    expect(formatNumber(undefined)).toBe("0");
  });
});

describe("formatCurrency", () => {
  it("prefixes rupee and drops paise", () => {
    expect(formatCurrency(1234567.89)).toBe("₹12,34,568");
  });
});

describe("formatIndian / fmtCompact", () => {
  it("abbreviates lakh and crore", () => {
    expect(formatIndian(150000)).toBe("1.50 L");
    expect(formatIndian(23000000)).toBe("2.30 Cr");
    expect(fmtCompact(150000)).toBe("₹1.50 L");
  });
  it("leaves small numbers grouped", () => {
    expect(formatIndian(99999)).toBe("99,999");
  });
  it("handles negatives by magnitude", () => {
    expect(formatIndian(-250000)).toBe("-2.50 L");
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
