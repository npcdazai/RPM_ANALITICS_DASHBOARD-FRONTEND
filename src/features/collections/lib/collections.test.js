import { describe, expect, it } from "vitest";
import { addMonths, ARW, band, downGood, fmtD, fmtM, L, me, ML, N, P, pct, PP, sum, todayIST } from "./format";
import { collapseLenders, expandIds, toggleId, treeRows } from "./tree";
import { buildXlsx, colName, crc32, sheetNames, tableToSheet } from "./xlsx";
import { resolve, validate } from "./filters";
import { paidBefore } from "./ledger";

describe("format", () => {
  it("formats lakhs, counts and percentages the portal way", () => {
    expect(L(12345678)).toBe("123.46");
    expect(L(123456789012)).toBe("12,34,567.89");
    expect(ML(150000)).toBe("₹ 1.50 L");
    expect(N(1234567.4)).toBe("12,34,567");
    expect(P(12.345)).toBe("12.35%");
    expect(L(null)).toBe("—");
  });
  it("shows changes with arrows, not signs", () => {
    expect(PP(1.234)).toBe("▲ 1.23%");
    expect(PP(-0.5)).toBe("▼ 0.50%");
    expect(PP(0.001)).toBe("0.00%");
    expect(ARW(-200000, L)).toBe("▼ 2.00");
    expect(downGood(-1)).toBe("good");
    expect(downGood(1)).toBe("bad");
    expect(downGood(0)).toBe("");
  });
  it("colours recovery bands <5 / 5–10 / 10–15 / 15+", () => {
    expect([4.99, 5, 9.99, 10, 14.99, 15, null].map(band)).toEqual(["g1", "g2", "g2", "g3", "g3", "g4", "na"]);
  });
  it("handles dates", () => {
    expect(me("2026-02-10")).toBe("2026-02-28");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-01");
    expect(fmtM("2026-11-01")).toBe("Nov-26");
    expect(fmtD("2026-11-05")).toBe("05-Nov");
    expect(todayIST(Date.UTC(2026, 11, 14, 19, 0))).toBe("2026-12-15"); // 00:30 IST
  });
  it("sums rows and computes % unpaid", () => {
    const t = sum([{ count: 1, amt: 100, recvAmt: 25, paidAmt: 75 }, { count: 2, amt: 300, recvAmt: 75, paidAmt: 225 }]);
    expect(t.count).toBe(3);
    expect(pct(t)).toBe(25);
    expect(pct({ amt: 0 })).toBe(null);
  });
});

describe("month tree", () => {
  const rows = [{ key: "2026-11-01", amt: 1 }, { key: "2026-12-01", amt: 2 }];
  const combo = (l, c) => ({ l, c, R: { "2026-11-01": { key: "2026-11-01", amt: 9 } }, Ry: {}, Rmy: {} });
  const combos = [combo("ruloans"), combo("ruloans", "fresh"), combo("ruloans", "repeat"), combo("fintree")];
  it("shows months only when nothing is open", () => {
    expect(treeRows(rows, combos, []).map((r) => r.kind)).toEqual(["month", "month"]);
  });
  it("opens month > lender > fresh / repeat", () => {
    const out = treeRows(rows, combos, ["2026-11-01", "2026-11-01|ruloans"]);
    expect(out.map((r) => `${r.kind}:${r.l || ""}:${r.c || ""}`)).toEqual([
      "month::", "lender:ruloans:", "client:ruloans:fresh", "client:ruloans:repeat", "lender:fintree:", "month::",
    ]);
  });
  it("expands, toggles and collapses", () => {
    expect(expandIds(["a"], ["ruloans", "fintree"], true)).toEqual(["a", "a|ruloans", "a|fintree"]);
    expect(expandIds(["a"], ["ruloans"], false)).toEqual(["a"]);
    expect(toggleId(["a", "a|ruloans"], "a")).toEqual([]);
    expect(toggleId([], "a")).toEqual(["a"]);
    expect(collapseLenders(["a", "a|ruloans"])).toEqual(["a"]);
  });
});

describe("xlsx writer", () => {
  it("computes CRC-32 and column names", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    expect([0, 25, 26, 27, 701].map(colName)).toEqual(["A", "Z", "AA", "AB", "ZZ"]);
  });
  it("keeps sheet names valid and unique", () => {
    expect(sheetNames(["a/b", "A/B", "x".repeat(40)])).toEqual(["a b", "A B 2", "x".repeat(31)]);
  });
  it("builds a zip with the workbook parts", () => {
    const t = { name: "Dues", head: ["Due month", "EMI amount (₹ L)"], rows: [["Nov-26", 1.5], ["Total", 1.5]], kinds: ["", "tot"], xkinds: ["S", "L"],
      groups: [{ t: "1. Total dues", g: "c1", span: 1 }] };
    const sheet = tableToSheet(t, [["Lender", "All lenders"]]);
    expect(sheet.rows[0][0].v).toBe("Dues");
    const bytes = buildXlsx([sheet]);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(bytes);
    for (const part of ["[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml", "1. Total dues", "Nov-26"]) {
      expect(text).toContain(part);
    }
  });
});

describe("filters", () => {
  it("defaults the range to the as-of month to date", () => {
    const f = resolve({ lender: "all", from: null, to: null, asof: null }, "2026-12-15");
    expect([f.from, f.to, f.asof]).toEqual(["2026-12-01", "2026-12-15", "2026-12-15"]);
    expect(validate(f)).toBe("");
    expect(validate({ ...f, from: "2026-12-20" })).toMatch(/range/);
    expect(validate({ ...f, asof: "2026-12-16" })).toMatch(/future/);
  });
});

describe("NPA ledger", () => {
  it("uses the latest entry per month and lender", () => {
    const led = [{ month: "2026-11", lender: "ruloans", val: 1 }, { month: "2026-11", lender: "ruloans", val: 5 }, { month: "2026-10", lender: "ruloans", val: 9 }];
    expect(paidBefore(led, "2026-11", "ruloans")).toBe(5);
    expect(paidBefore(led, "2026-11", "fintree")).toBe(0);
  });
});
