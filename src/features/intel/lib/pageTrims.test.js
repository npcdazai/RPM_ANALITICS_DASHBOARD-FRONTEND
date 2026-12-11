import { describe, expect, it } from "vitest";
import { freshRepeatLine, trimKpis, trimSections } from "./pageTrims";
import { sortRows } from "./sortRows";

const k = (label, value, note = "", extra = {}) => ({ label, value, note, ...extra });

describe("trimKpis — Executive overview folds", () => {
  const kpis = [
    k("AF payers", 2960, "avg AF ₹99", { group: "Assessment fee (AF)" }),
    k("AF paid: fresh | repeat users", "1,600 | 1,360", "fresh 54.1% · repeat 45.9%"),
    k("AF collected", 293040, "₹2.93 L"),
    k("AF ₹: fresh | repeat users", "₹1 | ₹2", "fresh 50.0% · repeat 50.0%"),
    k("Loans disbursed", 1605, "872 fresh · 733 repeat", { group: "Disbursal" }),
    k("Disbursals: fresh | repeat users", "872 | 733", "fresh 54.3% · repeat 45.7%"),
    k("Disbursed amount", 1e7, "₹100.00 L lender principal"),
    k("Disbursed ₹: fresh | repeat users", "₹50.00 L | ₹50.00 L", "fresh 50.0% · repeat 50.0%"),
    k("ATS (average ticket size)", 6230, "disbursed amount ÷ loans"),
    k("ATS: fresh | repeat", "₹6,000 | ₹6,500", "872 fresh · 733 repeat loans"),
    k("AF paid → disbursed %", 54.2, "1,605 disbursed ÷ 2,960 AF paid (same signups)"),
    k("AF → disbursed: fresh | repeat", "50.0% | 60.0%", "fresh users | repeat users"),
    k("Journeys started", 9000, "1,286 a day", { group: "Volume & conversion" }),
    k("Signup → AF", 32.9, "signup cohort"),
    k("AF → disbursal", 54.2, "signup cohort · fresh 50.0% | repeat 60.0%"),
  ];
  const out = trimKpis("overview", kpis);
  const by = Object.fromEntries(out.map((x) => [x.label, x]));

  it("drops every fresh | repeat card and the period AF→disbursed card", () => {
    expect(out.map((x) => x.label)).toEqual(["AF payers", "AF collected", "Loans disbursed", "Disbursed amount",
      "ATS (average ticket size)", "Journeys started", "Signup → AF", "AF → disbursal"]);
  });

  it("folds them into the parent's sub-line", () => {
    expect(by["AF payers"].note).toBe("avg AF ₹99 · fresh 1,600 (54.1%) · repeat 1,360 (45.9%)");
    expect(by["Loans disbursed"].note).toBe("fresh 872 (54.3%) · repeat 733 (45.7%)");
    expect(by["ATS (average ticket size)"].note).toBe("disbursed amount ÷ loans · fresh ₹6,000 · repeat ₹6,500");
    expect(by["AF → disbursal"].note).toContain("period basis 54.2% (1,605 disbursed ÷ 2,960 AF paid (same signups) · fresh 50.0% · repeat 60.0%)");
  });

  it("keeps group headings", () => {
    expect(by["Loans disbursed"].group).toBe("Disbursal");
    expect(by["AF payers"].group).toBe("Assessment fee (AF)");
  });

  it("does not mutate the input", () => {
    expect(kpis).toHaveLength(15);
    expect(kpis[0].note).toBe("avg AF ₹99");
  });
});

describe("trimKpis — keep lists", () => {
  it("keeps 3 headline cards on period pages", () => {
    const kpis = ["Journeys started", "AF payments", "Disbursals", "Direct contribution", "ATS",
      "AF paid → disbursed %"].map((l) => k(l, 1));
    expect(trimKpis("monthly", kpis).map((x) => x.label)).toEqual(["Journeys started", "Disbursals", "Direct contribution"]);
  });
  it("keeps 4 cards on Channel performance", () => {
    const kpis = ["Channels active", "Journeys started", "AF paid", "Disbursed", "Signup→AF", "AF→disbursal",
      "Signup→disbursal", "ATS"].map((l) => k(l, 1));
    expect(trimKpis("channels", kpis).map((x) => x.label)).toEqual(["Channels active", "AF paid", "Disbursed", "ATS"]);
  });
  it("leaves other pages alone", () => {
    expect(trimKpis("npa", [k("A", 1)])).toEqual([k("A", 1)]);
  });
});

describe("trimSections", () => {
  const s = (title, type = "table") => ({ title, type });
  it("hides repeated sections", () => {
    const items = trimSections("channels", [s("By lender — Fintree | Overall"), s("Channel ledger"),
      s("Lender outcomes by source (signup cohort)")]);
    expect(items.map((i) => i.section.title)).toEqual(["Channel ledger"]);
  });
  it("collapses the history ledger right under the chart", () => {
    const items = trimSections("daily", [s("History", "lines"), s("KPI comparison — x"), s("History ledger (event dates)"),
      s("By Channel")]);
    expect(items.map((i) => [i.kind, i.section.title])).toEqual([["section", "History"],
      ["collapsed", "History ledger (event dates)"], ["section", "KPI comparison — x"], ["section", "By Channel"]]);
  });
  it("merges Ageing and Delinquency into one toggle", () => {
    const items = trimSections("collections", [s("Target"), s("Ageing (all disbursed loans) — your buckets: 7"),
      s("Delinquency — 0–30 / 31–60 / 61–90 / 90+ DPD"), s("By lender (all loans)")]);
    expect(items.map((i) => i.kind)).toEqual(["section", "toggle", "section"]);
    expect(items[1].options.map((o) => o.section.title[0])).toEqual(["D", "A"]);
  });
  it("marks the lender page's full table sortable and drops Top/Bottom 5", () => {
    const items = trimSections("lender", [s("Best performing — Top 5 by disbursal count"),
      s("Worst performing — Bottom 5 by rejection count"), s("All channels for this lender")]);
    expect(items).toHaveLength(1);
    expect(items[0].section.sortable).toBe(true);
  });
  it("drops 'Rejections by signup day' from the funnel", () => {
    expect(trimSections("funnel", [s("Rejections by signup day"), s("Where journeys are now")])).toHaveLength(1);
  });
});

describe("helpers", () => {
  it("freshRepeatLine without percentages", () => {
    expect(freshRepeatLine("1 | 2", "")).toBe("fresh 1 · repeat 2");
  });
  it("sortRows: numbers desc/asc, empty cells last", () => {
    const rows = [{ v: 2 }, { v: null }, { v: 10 }];
    expect(sortRows(rows, { key: "v", dir: "desc" }).map((r) => r.v)).toEqual([10, 2, null]);
    expect(sortRows(rows, { key: "v", dir: "asc" }).map((r) => r.v)).toEqual([2, 10, null]);
  });
});
