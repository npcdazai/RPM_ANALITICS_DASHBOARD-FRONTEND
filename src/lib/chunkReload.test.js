import { describe, expect, it, vi } from "vitest";
import { isChunkLoadError, reloadForNewBuild } from "./chunkReload";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

describe("chunk reload after a deploy", () => {
  it("recognises missing-chunk errors from each browser", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/FunnelPage-N3PAnQRN.js"))).toBe(true);
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error("error loading dynamically imported module"))).toBe(true);
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
  });

  it("reloads once, then not again within a minute", () => {
    const s = memory();
    const reload = vi.fn();
    expect(reloadForNewBuild(s, reload, 1_000_000)).toBe(true);
    expect(reloadForNewBuild(s, reload, 1_030_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadForNewBuild(s, reload, 1_100_001)).toBe(true);
  });

  it("still reloads when storage is unavailable", () => {
    const reload = vi.fn();
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(reloadForNewBuild(broken, reload, 5)).toBe(true);
  });
});
