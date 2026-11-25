import { describe, expect, it } from "vitest";
import { getErrorMessage } from "./apiClient";

describe("getErrorMessage", () => {
  it("prefers FastAPI's string detail", () => {
    expect(getErrorMessage({ response: { data: { detail: "File is not a CSV" } } })).toBe("File is not a CSV");
  });
  it("joins validation error messages", () => {
    const err = { response: { data: { detail: [{ msg: "field required" }, { msg: "bad date" }] } } };
    expect(getErrorMessage(err)).toBe("field required; bad date");
  });
  it("explains network failures", () => {
    expect(getErrorMessage({ code: "ERR_NETWORK" })).toMatch(/reach the server/);
  });
  it("falls back when there is nothing useful", () => {
    expect(getErrorMessage({}, "Upload failed")).toBe("Upload failed");
  });
});

describe("request timeout", () => {
  it("explains a timed-out request", () => {
    expect(getErrorMessage({ code: "ECONNABORTED" })).toMatch(/took too long/);
  });
});
