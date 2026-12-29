import { describe, expect, it } from "vitest";
import { sectionKind, targetLines } from "./targetLines";

describe("exec overview card lines", () => {
  it("shows % of target, projection and previous period", () => {
    const t = targetLines({ value: 50, fmt: "int", target: 100, pct_of_target: 50, projected: 120, prev: 40, rel: 25 });
    expect(t.meta).toBe("50.0% of target 100");
    expect(t.progress).toBe(50);
    expect(t.lines).toEqual(["Projected month-end 120", "Previous period 40 (+25.0%)"]);
  });
  it("says when no target is set; nothing for plain cards", () => {
    expect(targetLines({ target: null, pct_of_target: null }).meta).toBe("no target set");
    expect(targetLines({ value: 1 })).toEqual({ meta: undefined, lines: [], progress: undefined });
  });
  it("classifies sections", () => {
    expect([{ target_table: true }, { type: "funnel" }, { bridge: true }, { attention: true }].map(sectionKind))
      .toEqual(["target", "funnel", "bridge", "attention"]);
  });
});
