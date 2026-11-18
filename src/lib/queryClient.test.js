import { describe, expect, it } from "vitest";
import { shouldRetry } from "./queryClient";

describe("shouldRetry", () => {
  it("never retries client errors", () => {
    expect(shouldRetry(0, { response: { status: 400 } })).toBe(false);
    expect(shouldRetry(0, { response: { status: 401 } })).toBe(false);
    expect(shouldRetry(0, { response: { status: 404 } })).toBe(false);
  });
  it("retries server and network errors twice", () => {
    expect(shouldRetry(0, { response: { status: 503 } })).toBe(true);
    expect(shouldRetry(1, { code: "ERR_NETWORK" })).toBe(true);
    expect(shouldRetry(2, { response: { status: 500 } })).toBe(false);
  });
});
