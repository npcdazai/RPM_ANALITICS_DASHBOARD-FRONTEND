import { describe, expect, it } from "vitest";
import { csvOf } from "./csv";

describe("csvOf", () => {
  it("builds UTF-8 BOM CSV with header, rows, and total", () => {
    const section = {
      columns: [
        { key: "channel", label: "Channel" },
        { key: "signups", label: "Signups" },
        { key: "af_paid", label: "AF Paid" },
      ],
      rows: [
        { channel: "Google", signups: 100, af_paid: 50 },
        { channel: 'Meta, "FB"', signups: 200, af_paid: 120 },
      ],
      total: { channel: "Total", signups: 300, af_paid: 170 },
    };

    const csv = csvOf(section);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const content = csv.slice(1);
    const lines = content.split("\n");
    expect(lines[0]).toBe('"Channel","Signups","AF Paid"');
    expect(lines[1]).toBe('"Google","100","50"');
    expect(lines[2]).toBe('"Meta, ""FB""","200","120"');
    expect(lines[3]).toBe('"Total","300","170"');
  });

  it("supports array-style column definitions [key, label, fmt]", () => {
    const section = {
      columns: [
        ["col1", "Column 1"],
        ["col2", "Column 2"],
      ],
      rows: [{ col1: "A", col2: "B" }],
    };
    const csv = csvOf(section);
    expect(csv.slice(1).split("\n")[0]).toBe('"Column 1","Column 2"');
    expect(csv.slice(1).split("\n")[1]).toBe('"A","B"');
  });
});
