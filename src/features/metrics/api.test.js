import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useApiQuery", () => ({ default: vi.fn(), apiKey: vi.fn() }));
vi.mock("@/lib/apiClient", () => ({ default: {} }));

import { rangeParams } from "./api";

describe("rangeParams (Fees / Disbursements / Repayments summary)", () => {
  it("sends the selected IST range", () => {
    expect(rangeParams("2026-12-01", "2026-12-09")).toEqual({ date_from: "2026-12-01", date_to: "2026-12-09" });
  });
  it("sends nothing unless both ends are set", () => {
    expect(rangeParams(undefined, "2026-12-09")).toBeUndefined();
    expect(rangeParams()).toBeUndefined();
  });
});
