import { describe, expect, it } from "vitest";
import { buildTableModel } from "./classTable";
import { funnelBars, reasonColumns } from "./cready";

describe("Credeau BRE helpers", () => {
  it("colours branch outcomes and shades the main line", () => {
    const b = funnelBars([
      { step: "sent", n: 10 }, { step: "passed", n: 6, branch: true }, { step: "rejected", n: 4, branch: true },
      { step: "cleared", n: 6 }, { step: "disbursed", n: 2 },
    ]);
    expect(b.map((x) => x.shade)).toEqual(["bg-primary-700", "bg-emerald-500", "bg-red-500", "bg-primary-600", "bg-primary-500"]);
    expect(funnelBars(null)).toEqual([]);
  });
  it("adds a column per lender and totals to Sent", () => {
    const cols = reasonColumns(["RULOANS"], 10);
    const m = buildTableModel(cols, [
      { label: "DPD 90", code: "BRE_DPD_90", outcome: "reject", n: 4, pct_of_rejects: 100, pct_of_sent: 40, "l:RULOANS": 4 },
      { label: "Pass", code: "BUREAU_BRE_PASS", outcome: "pass", n: 6, pct_of_rejects: null, pct_of_sent: 60, "l:RULOANS": 6 },
    ]);
    expect(m.cols.map((c) => c.key)).toContain("l:RULOANS");
    expect(m.total.n).toBe(10);
    expect(m.total.pct_of_sent).toBe(100);
    expect(m.total.pct_of_rejects).toBeUndefined();
    expect(m.total["l:RULOANS"]).toBe(10);
  });
});
