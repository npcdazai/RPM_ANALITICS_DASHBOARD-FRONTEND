import { describe, expect, it } from "vitest";
import { biParams } from "./api";
import { ENTERPRISE_PRESETS, PRESETS } from "./filters";

describe("RapidMoney enterprise filter utilities", () => {
  it("defines expected enterprise presets including Today, MTD and All time", () => {
    const labels = ENTERPRISE_PRESETS.map((p) => p[0]);
    expect(labels).toContain("Today");
    expect(labels).toContain("Last 7 days");
    expect(labels).toContain("Last 30 days");
    expect(labels).toContain("MTD");
    expect(labels).toContain("Prev month");
    expect(labels).toContain("All time");
    expect(PRESETS.length).toBeGreaterThanOrEqual(4);
  });

  it("serializes multi-select arrays and numeric ranges cleanly without empty params", () => {
    const p = biParams({
      dateFrom: "2026-12-01",
      dateTo: "2026-12-15",
      compareMode: "prev_period",
      lenders: ["FINTREE FINANCE PRIVATE LIMITED", "EMKAY CONSULTANTS LIMITED"],
      states: ["Maharashtra"],
      empTypes: ["Salaried"],
      platforms: [],
      loanAmtMin: 5000,
      loanAmtMax: "",
      customerType: "returning",
    });
    expect(p).toEqual({
      date_from: "2026-12-01",
      date_to: "2026-12-15",
      compare_mode: "prev_period",
      lenders: "FINTREE FINANCE PRIVATE LIMITED,EMKAY CONSULTANTS LIMITED",
      states: "Maharashtra",
      emp_types: "Salaried",
      loan_amt_min: 5000,
      customer_type: "returning",
    });
  });

  it("returns undefined when no filter keys are set", () => {
    expect(biParams({})).toBeUndefined();
  });
});
