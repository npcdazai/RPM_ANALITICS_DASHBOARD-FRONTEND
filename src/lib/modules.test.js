import { describe, expect, it } from "vitest";
import { DEFAULT_MODULES, MODULE_KEYS, SECTION_MODULE, sanitizeModules } from "./modules";

// Must equal MODULE_KEYS in backend app/auth/modules.py (same order).
const BACKEND_KEYS = ["overview", "business", "sources", "journey", "collections", "money",
  "records", "analytics", "metrics", "admin"];

describe("module catalogue", () => {
  it("mirrors the backend keys", () => {
    expect(MODULE_KEYS).toEqual(BACKEND_KEYS);
  });

  it("defaults to every module except admin", () => {
    expect(DEFAULT_MODULES).toEqual(BACKEND_KEYS.filter((k) => k !== "admin"));
  });

  it("maps every sidebar section to a known module", () => {
    for (const key of Object.values(SECTION_MODULE)) expect(MODULE_KEYS).toContain(key);
  });

  it("sanitizes to known keys in catalogue order", () => {
    expect(sanitizeModules(["admin", "nope", "overview", "admin"])).toEqual(["overview", "admin"]);
  });
});
