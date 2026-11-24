import { describe, expect, it } from "vitest";
import { buildFyQuarters } from "./quarters";

describe("buildFyQuarters", () => {
  it("generates 8 FY quarters backwards from reference date", () => {
    const quarters = buildFyQuarters(new Date("2026-11-24"));
    expect(quarters).toHaveLength(8);

    // In Nov 2026, current FY is FY26-27, Q3 (Oct-Dec)
    expect(quarters[0].value).toBe("2026-10-01");
    expect(quarters[0].label).toContain("Q3 FY26-27");

    // Previous quarters
    expect(quarters[1].value).toBe("2026-07-01");
    expect(quarters[1].label).toContain("Q2 FY26-27");

    expect(quarters[2].value).toBe("2026-04-01");
    expect(quarters[2].label).toContain("Q1 FY26-27");

    expect(quarters[3].value).toBe("2026-01-01");
    expect(quarters[3].label).toContain("Q4 FY25-26");
  });

  it("handles Q4 in Jan-March correctly", () => {
    const quarters = buildFyQuarters(new Date("2026-02-15"));
    expect(quarters[0].value).toBe("2026-01-01");
    expect(quarters[0].label).toContain("Q4 FY25-26");
  });
});
