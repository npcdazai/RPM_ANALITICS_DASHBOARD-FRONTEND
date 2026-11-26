import { describe, expect, it } from "vitest";
import axios, { AxiosError } from "axios";
import { createStats, installDiagnostics } from "./apiDiagnostics";
import { toApiError } from "./apiError";

function client(delay = 5) {
  const c = axios.create();
  c.defaults.adapter = async (config) => {
    await new Promise((r) => setTimeout(r, delay));
    if (config.url === "/fail") {
      throw new AxiosError("x", "ERR_BAD_RESPONSE", config, null, { status: 500, data: {}, headers: {}, config });
    }
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  return c;
}

const silent = { info() {}, warn() {} };

describe("API diagnostics", () => {
  it("counts requests and duplicate in-flight calls", async () => {
    const c = client();
    const stats = installDiagnostics(c, createStats(), silent);
    await Promise.all([c.get("/a", { params: { x: 1 } }), c.get("/a", { params: { x: 1 } }), c.get("/a", { params: { x: 2 } })]);
    await c.get("/a", { params: { x: 1 } });          // sequential: not a duplicate
    expect(stats.total).toBe(4);
    expect(stats.duplicates).toBe(1);
    expect(stats.byEndpoint["GET /a"]).toBe(4);
  });

  it("counts failures and cancellations separately", async () => {
    const c = client(30);
    const stats = installDiagnostics(c, createStats(), silent);
    await c.get("/fail").catch(() => {});
    const ctl = new AbortController();
    const p = c.get("/slow", { signal: ctl.signal }).catch(() => {});
    ctl.abort();
    await p;
    expect(stats.failed).toBe(1);
    expect(stats.cancelled).toBe(1);
  });

  it("records paths only, never query values", async () => {
    const c = client();
    const stats = installDiagnostics(c, createStats(), silent);
    await c.get("/intel/leads?q=9876543210", { params: { phone: "9876543210" } });
    expect(JSON.stringify(stats)).not.toContain("9876543210");
  });
});

describe("standard API error", () => {
  const err = (status, code) => new AxiosError("x", "ERR", {}, null, { status, data: code ? { code, detail: "d" } : {} });

  it("classifies and marks only transient failures retryable", () => {
    expect(toApiError(err(401))).toMatchObject({ kind: "unauthorized", retryable: false });
    expect(toApiError(err(403, "UNAUTHORIZED"))).toMatchObject({ kind: "forbidden", code: "UNAUTHORIZED" });
    expect(toApiError(err(422))).toMatchObject({ kind: "validation", retryable: false });
    expect(toApiError(err(409, "ROLE_IN_USE"))).toMatchObject({ kind: "conflict", message: "d" });
    expect(toApiError(err(503))).toMatchObject({ kind: "server", retryable: true });
    expect(toApiError(new AxiosError("t", "ECONNABORTED"))).toMatchObject({ kind: "timeout", retryable: false });
    expect(toApiError(new AxiosError("n", "ERR_NETWORK"))).toMatchObject({ kind: "network", retryable: true });
  });
});
