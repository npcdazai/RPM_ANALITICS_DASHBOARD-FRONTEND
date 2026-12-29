import { describe, expect, it } from "vitest";
import { isNewKeyLoad, loadingLabel } from "./newKeyLoading";

const q = (fetchStatus, data, meta) => ({ state: { fetchStatus, data }, meta });

describe("new-key loading predicate", () => {
  it("new key fetching with no data -> true", () => {
    expect(isNewKeyLoad(q("fetching", undefined))).toBe(true);
  });
  it("background refetch of a key that has data -> false", () => {
    expect(isNewKeyLoad(q("fetching", { a: 1 }))).toBe(false);
  });
  it("reference data -> false", () => {
    expect(isNewKeyLoad(q("fetching", undefined, { reference: true }))).toBe(false);
  });
  it("idle / paused -> false", () => {
    expect(isNewKeyLoad(q("idle", undefined))).toBe(false);
    expect(isNewKeyLoad(q("paused", undefined))).toBe(false);
  });
});

describe("banner text", () => {
  it("uses the URL filter", () => {
    const s = loadingLabel("?preset=Custom&from=2026-12-01&to=2026-12-23&lender=FINTREE&channel=group:vl");
    expect(s).toBe("Loading figures for 2026-12-01 – 2026-12-23 · FINTREE · group vl…");
  });
  it("generic without a filter, slow hint after 15 s", () => {
    expect(loadingLabel("?tab=live")).toBe("Loading new figures…");
    expect(loadingLabel("", true)).toMatch(/up to a minute/);
  });
});
