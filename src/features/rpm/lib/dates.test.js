import { describe, expect, it } from "vitest";
import { daysBefore, isoToday } from "./dates";

describe("dates", () => {
  it("steps back across month and year ends", () => {
    expect(daysBefore("2026-12-24", 29)).toBe("2026-11-25");
    expect(daysBefore("2026-01-01", 1)).toBe("2025-12-31");
  });
  it("returns an ISO day", () => {
    expect(isoToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
