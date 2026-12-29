import { describe, it, expect } from "vitest";
import { splitToSteps, byDayRows } from "./api";

describe("round-2 funnel adapters", () => {
  it("turns /funnel/splits into one row per step with overall/fresh/repeat columns", () => {
    const d = {
      overall: { steps: [{ step: "login_signup", label: "Sign up", reached: 100, pct_of_first: 100, pct_prev: null }] },
      fresh_repeat: [
        { segment: "fresh", steps: [{ step: "login_signup", reached: 70, pct_of_first: 100, pct_prev: null }] },
        { segment: "repeat", steps: [{ step: "login_signup", reached: 30, pct_of_first: 100, pct_prev: null }] },
      ],
    };
    const r = splitToSteps(d).steps[0];
    expect(r).toMatchObject({ step: "login_signup", label: "Sign up", overall: 100, fresh: 70, repeat: 30, fresh_pct_first: 100 });
  });
  it("maps af_cleared to af_paid on by-day rows and total", () => {
    const out = byDayRows({ rows: [{ date: "2026-12-20", af_cleared: 5 }], total: { af_cleared: 5 } });
    expect(out.rows[0].af_paid).toBe(5);
    expect(out.total.af_paid).toBe(5);
  });
});
