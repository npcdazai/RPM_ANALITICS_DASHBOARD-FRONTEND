import { describe, expect, it } from "vitest";
import { Banknote, Hash, IndianRupee, Percent, UserPlus, AlertTriangle, ShieldCheck, Ticket } from "lucide-react";
import { kpiVisual } from "./kpiVisuals";

const v = (label, fmt) => kpiVisual({ label, fmt });

describe("kpiVisual", () => {
  it("follows the Overview colour families", () => {
    expect(v("Signups")).toEqual({ icon: UserPlus, theme: "blue" });
    expect(v("AF payers")).toEqual({ icon: IndianRupee, theme: "orange" });
    expect(v("Loans disbursed")).toEqual({ icon: Banknote, theme: "brown" });
    expect(v("Signup → AF")).toEqual({ icon: Percent, theme: "light-blue" });
  });

  it("puts specific rules before broad ones", () => {
    expect(v("ATS (average ticket size)").icon).toBe(Ticket);
    expect(v("AF paid → disbursed %").icon).toBe(Percent);
    expect(v("NPA outstanding — principal")).toEqual({ icon: AlertTriangle, theme: "red" });
    expect(v("Collected (to date)")).toEqual({ icon: ShieldCheck, theme: "green" });
  });

  it("falls back on the value format, then a neutral default", () => {
    expect(v("Something new", "inr").icon).toBe(IndianRupee);
    expect(v("Something new", "pct").icon).toBe(Percent);
    expect(v("Something new")).toEqual({ icon: Hash, theme: "navy" });
    expect(kpiVisual(null)).toEqual({ icon: Hash, theme: "navy" });
  });
});
