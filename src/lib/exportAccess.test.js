import { afterEach, describe, expect, it, vi } from "vitest";

const post = vi.fn(() => Promise.resolve({}));
vi.mock("@/lib/apiClient", () => ({ default: { post: (...a) => post(...a) } }));
const { canExport, setExportAccess, startExport } = await import("./exportAccess");

describe("exportAccess", () => {
  afterEach(() => { setExportAccess(true); post.mockClear(); });
  it("records an allowed download", () => {
    expect(startExport("a.xlsx", 5)).toBe(true);
    expect(post).toHaveBeenCalledWith("/rpm/export-log", { file: "a.xlsx", rows: 5 });
  });
  it("makes no file and no log entry without the permission", () => {
    setExportAccess(false);
    expect(canExport()).toBe(false);
    expect(startExport("a.xlsx")).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
});
