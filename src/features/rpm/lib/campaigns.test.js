import { describe, expect, it } from "vitest";
import { buildClickers, buildFeed, clampRange } from "./campaigns";

const camp = (name, purpose, clicked, paid, cost) =>
  ({ name, purpose, audience: 100, delivered: 80, read: 40, clicked, paid, amount: paid * 2, cost, signed_up: clicked, new_signups: 0 });
const feed = { days: [
  { day: "2026-12-22", kpi: {}, campaigns: [camp("a", "Dues", 0, 0, 10)] },
  { day: "2026-12-23", generated_at: "2026-12-24T01:00", kpi: { campaigns: 2, clicked: 11, delivered: 160, af_after_click: 5, af_amount: 10, cost: 60 },
    campaigns: [camp("a", "Dues", 2, 1, 20), camp("b", "In-funnel", 10, 4, 40)] },
] };

describe("campaign funnel feed", () => {
  it("uses the day's own people count unfiltered, campaign sums when filtered", () => {
    const all = buildFeed(feed);
    expect(all.total.clicked).toBe(11);
    expect(all.total.cost).toBe(70);
    expect(all.byDay.map((d) => d.day)).toEqual(["2026-12-23", "2026-12-22"]);
    const dues = buildFeed(feed, "Dues,Collections");
    expect(dues.total.clicked).toBe(2);
    expect(dues.total.cost_af).toBe(30);
    expect(dues.byCampaign).toHaveLength(1);
    expect(dues.byCampaign[0].campaigns).toBe(2);
    expect(dues.counts).toEqual({ Dues: 2, "In-funnel": 1 });
  });
  it("empty feed gives zeros and no false rates", () => {
    expect(buildFeed(null).total.cost_click).toBeNull();
    expect(buildFeed({ days: [] }).byDay).toEqual([]);
  });
  it("turns the clickers' stage table into a row per campaign, filtered by purpose", () => {
    const doc = { stages: { purpose: { RPM_X: "In-funnel", RPM_Y: "Lead-gen" }, rejections: [], where: [
      { row: "Stuck at: PAN verification", RPM_X: 3, RPM_Y: 0, Total: 3 },
      { row: "Rejected – lender", RPM_X: 1, RPM_Y: 5, Total: 6 },
      { row: "Clicked phones (unique)", RPM_X: 4, RPM_Y: 5, Total: 9 }] } };
    expect(buildClickers(doc).rows.map((r) => [r.name, r.users])).toEqual([["RPM Y", 5], ["RPM X", 4]]);
    const f = buildClickers(doc, "Lead-gen");
    expect(f.rows).toHaveLength(1);
    expect(f.states).toEqual(["Rejected – lender"]);
    expect(buildClickers({ stages: null })).toBeNull();
  });
});

describe("clampRange", () => {
  it("keeps up to 31 days and shortens anything longer or open", () => {
    expect(clampRange({ dateFrom: "2026-12-01", dateTo: "2026-12-31" }).clamped).toBe(false);
    const r = clampRange({ dateFrom: "2026-04-01", dateTo: "2026-12-31", lender: "x" });
    expect(r).toEqual({ clamped: true, filter: { dateFrom: "2026-12-01", dateTo: "2026-12-31", lender: "x" } });
    expect(clampRange({ dateFrom: null, dateTo: null }).clamped).toBe(true);
  });
});
