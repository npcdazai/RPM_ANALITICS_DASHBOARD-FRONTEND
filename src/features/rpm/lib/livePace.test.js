import { describe, expect, it } from "vitest";
import { deltaBadge, deltaTone, feesPace, rejectionPace, signedPct } from "./livePace";

describe("change badges", () => {
  it("formats % and pp changes with an arrow", () => {
    expect(deltaBadge({ change: 12.345, unit: "%" })).toBe("▲ 12.3% vs prior");
    expect(deltaBadge({ change: -1.2, unit: "pp" })).toBe("▼ 1.2 pp vs prior");
    expect(deltaBadge({ change: null })).toBeNull();
    expect(deltaBadge(undefined)).toBeNull();
    expect(deltaTone({ better: false })).toBe("bad");
  });
});

describe("rejection pace", () => {
  it("today vs yesterday in points", () => {
    const p = rejectionPace([
      { day: "2026-12-23", applications: 100, rejected: 20, pct: 20 },
      { day: "2026-12-24", applications: 50, rejected: 12, pct: 24 },
    ], "2026-12-24", "2026-12-23");
    expect(p.today.pct).toBe(24);
    expect(p.change_pp).toBe(4);
  });
  it("missing day -> null change", () => {
    expect(rejectionPace([], "a", "b").change_pp).toBeNull();
  });
});

describe("fees pace", () => {
  it("today so far against yesterday to the same hour", () => {
    const p = feesPace({ today_fees_paid: 110, yesterday_same_time: 100, today_amount: 10890,
      yesterday_same_time_amount: 9900, yesterday_total: 300, avg_fee: 99, as_of_hour: 13 });
    expect(p.count_change).toBe(10);
    expect(p.amount_change).toBe(10);
    expect(feesPace({ today_fees_paid: 5, yesterday_same_time: 0 }).count_change).toBeNull();
    expect(signedPct(10)).toBe("+10.0%");
    expect(signedPct(null)).toBe("–");
  });
});
