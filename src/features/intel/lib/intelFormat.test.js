import { describe, expect, it } from "vitest";
import {
  fmt,
  ind,
  formatStatus,
  stdForCol,
  stdForLabel,
  stdClass,
} from "./intelFormat";

describe("intelFormat ind()", () => {
  it("formats Indian numbers with commas", () => {
    expect(ind(1000000)).toBe("10,00,000");
    expect(ind(1234.56, 2)).toBe("1,234.56");
    expect(ind(null)).toBe("—");
    expect(ind(undefined)).toBe("—");
    expect(ind(NaN)).toBe("—");
    expect(ind("")).toBe("—");
  });
});

describe("intelFormat fmt()", () => {
  it("formats int", () => {
    expect(fmt(1234567, "int")).toBe("12,34,567");
    expect(fmt(0, "int")).toBe("0");
  });

  it("formats inr and inr2", () => {
    expect(fmt(1234567, "inr")).toBe("₹12,34,567");
    expect(fmt(-5000, "inr")).toBe("−₹5,000");
    expect(fmt(1234.5, "inr2")).toBe("₹1,234.50");
    expect(fmt(-1234.5, "inr2")).toBe("−₹1,234.50");
  });

  it("formats pct", () => {
    expect(fmt(12.345, "pct")).toBe("12.3%");
    expect(fmt(0, "pct")).toBe("0.0%");
  });

  it("formats pp", () => {
    expect(fmt(3.2, "pp")).toBe("+3.2 pp");
    expect(fmt(-1.5, "pp")).toBe("-1.5 pp");
    expect(fmt(0, "pp")).toBe("0.0 pp");
  });

  it("formats days", () => {
    expect(fmt(4.2, "days")).toBe("4.2 d");
    expect(fmt(0, "days")).toBe("0.0 d");
  });

  it("formats x", () => {
    expect(fmt(2.5, "x")).toBe("2.50×");
    expect(fmt(1, "x")).toBe("1.00×");
  });

  it("formats text and date", () => {
    expect(fmt("Completed", "text")).toBe("Completed");
    expect(fmt("2026-11-24", "date")).toBe("2026-11-24");
  });

  it("formats auto", () => {
    expect(fmt(1234, "auto", { fmt: "inr" })).toBe("₹1,234");
    expect(fmt(55.2, "auto", { fmt: "pct" })).toBe("55.2%");
    expect(fmt(100, "auto", {})).toBe("100");
  });

  it("handles null, undefined, '', NaN as —", () => {
    expect(fmt(null, "int")).toBe("—");
    expect(fmt(undefined, "inr")).toBe("—");
    expect(fmt("", "pct")).toBe("—");
    expect(fmt(NaN, "days")).toBe("—");
  });

  it("formats status", () => {
    expect(formatStatus("met")).toBe("Target met");
    expect(formatStatus("short")).toBe("Short");
    expect(formatStatus("running")).toBe("Today (running)");
    expect(formatStatus("upcoming")).toBe("Upcoming");
    expect(formatStatus("other")).toBe("other");
  });
});

describe("standards helpers", () => {
  const standards = [
    { key: "tat", label: "TAT", direction: "lower", value: 3.0, cols: ["tat_days", "tat"], kpis: ["turnaround", "tat"] },
    { key: "af_conv", label: "AF Conv", direction: "higher", value: 45.0, cols: ["af_pct", "conv_rate"], kpis: ["conversion", "af%"] },
  ];

  it("finds standard for col", () => {
    expect(stdForCol(standards, "tat_days")?.key).toBe("tat");
    expect(stdForCol(standards, "conv_rate")?.key).toBe("af_conv");
    expect(stdForCol(standards, "unknown")).toBeNull();
  });

  it("finds standard for label", () => {
    expect(stdForLabel(standards, "Average Turnaround Time")?.key).toBe("tat");
    expect(stdForLabel(standards, "Overall Conversion")?.key).toBe("af_conv");
    expect(stdForLabel(standards, "Signups count")).toBeNull();
  });

  it("computes stdClass based on direction", () => {
    const higherStd = { direction: "higher", value: 50 };
    expect(stdClass(higherStd, 60)).toBe("good");
    expect(stdClass(higherStd, 40)).toBe("bad");
    expect(stdClass(higherStd, 50)).toBe("good");

    const lowerStd = { direction: "lower", value: 5 };
    expect(stdClass(lowerStd, 4)).toBe("good");
    expect(stdClass(lowerStd, 6)).toBe("bad");
    expect(stdClass(lowerStd, 5)).toBe("good");

    expect(stdClass(null, 10)).toBe("");
  });
});
