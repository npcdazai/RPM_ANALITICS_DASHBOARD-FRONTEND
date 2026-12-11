import { describe, expect, it } from "vitest";
import { cleanIntelParams, targetTemplateName } from "./api";

describe("targetTemplateName", () => {
  it("uses the server's Content-Disposition name when exposed", () => {
    expect(targetTemplateName("2026-11", 'attachment; filename="QM_daily_targets_Nov2026.csv"'))
      .toBe("QM_daily_targets_Nov2026.csv");
  });
  it("rebuilds the portal name from the month otherwise", () => {
    expect(targetTemplateName("2026-02")).toBe("QM_daily_targets_Feb2026.csv");
    expect(targetTemplateName(undefined)).toBe("QM_daily_targets.csv");
  });
});

describe("cleanIntelParams", () => {
  it("includes common filters and removes empty/all", () => {
    const params = {
      date_from: "2026-11-01",
      date_to: "2026-11-24",
      basis: "cohort",
      view: "channel",
      channel: "all",
      lf: "all",
    };
    const clean = cleanIntelParams("overview", params);
    expect(clean.date_from).toBe("2026-11-01");
    expect(clean.date_to).toBe("2026-11-24");
    expect(clean.channel).toBeUndefined();
    expect(clean.lf).toBeUndefined();
  });

  it("includes declared page extras and omits undeclared extras", () => {
    const params = {
      date_from: "2026-11-24",
      date_to: "2026-11-24",
      top_mode: "pct",
      bottom_mode: "count",
      unrelated_param: "should_be_dropped",
    };
    const clean = cleanIntelParams("lender", params);
    expect(clean.top_mode).toBe("pct");
    expect(clean.bottom_mode).toBe("count");
    expect(clean.unrelated_param).toBeUndefined();
  });

  it("sends as_of only on the pages with the As of switch", () => {
    const params = { date_from: "2026-12-01", date_to: "2026-12-10", as_of: "range_end" };
    expect(cleanIntelParams("collections", params).as_of).toBe("range_end");
    expect(cleanIntelParams("overview", params).as_of).toBe("range_end");
    expect(cleanIntelParams("npa", params).as_of).toBeUndefined();
    expect(cleanIntelParams("collections", { date_from: "2026-12-01" }).as_of).toBeUndefined();
  });

  it("handles leads pagination parameters", () => {
    const params = {
      q: "John",
      limit: 50,
      after: "123456789.abc",
      page: 2,
      invalid: "drop_me",
    };
    const clean = cleanIntelParams("leads", params);
    expect(clean.q).toBe("John");
    expect(clean.limit).toBe(50);
    expect(clean.after).toBe("123456789.abc");
    expect(clean.page).toBe(2);
    expect(clean.invalid).toBeUndefined();
  });
});
