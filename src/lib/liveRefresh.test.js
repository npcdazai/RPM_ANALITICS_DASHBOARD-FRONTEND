import { describe, expect, it } from "vitest";
import { planRefresh } from "./liveRefresh";

const q = (name, dataUpdatedAt) => ({ name, state: { dataUpdatedAt } });

describe("planRefresh (LiveSync invalidate)", () => {
  const now = 1_000_000;

  it("does not refetch data loaded seconds ago (no second round after page load)", () => {
    const { refetchNow, later, waitMs } = planRefresh([q("kpis", now - 4_500)], now, 15_000);
    expect(refetchNow).toEqual([]);
    expect(later.map((x) => x.name)).toEqual(["kpis"]);
    expect(waitMs).toBe(10_500);   // refreshed once it is 15 s old
  });

  it("refetches older data now", () => {
    const { refetchNow, later } = planRefresh([q("old", now - 60_000), q("edge", now - 15_000)], now, 15_000);
    expect(refetchNow.map((x) => x.name)).toEqual(["old", "edge"]);
    expect(later).toEqual([]);
  });

  it("leaves first loads that are still in flight alone", () => {
    const { refetchNow, later } = planRefresh([q("loading", 0)], now, 15_000);
    expect(refetchNow).toEqual([]);
    expect(later).toEqual([]);
  });

  it("waits for the youngest deferred query", () => {
    const { waitMs } = planRefresh([q("a", now - 1_000), q("b", now - 12_000)], now, 15_000);
    expect(waitMs).toBe(14_000);
  });
});
