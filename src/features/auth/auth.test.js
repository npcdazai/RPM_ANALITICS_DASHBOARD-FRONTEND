import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AxiosError } from "axios";
import { installMemoryStorage } from "@/test/memoryStorage";
import api from "@/lib/apiClient";
import { clearSession, getStoredUser, getToken, notifySessionEnded, setSession } from "@/lib/auth";
import { actionSanitizer, makeStore, stateSanitizer } from "@/app/store";
import { login, logout, restoreSession } from "./authThunks";
import { selectUser } from "./authSelectors";

installMemoryStorage();

/* A fake transport on the real axios instance: the real thunks, interceptors,
 * reducers and selectors run; only the network is replaced. */
let calls;
let routes;
const realAdapter = api.defaults.adapter;

function respond(config, status, data) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 400) throw new AxiosError(`HTTP ${status}`, "ERR_BAD_RESPONSE", config, null, response);
  return response;
}

beforeEach(() => {
  calls = [];
  routes = {};
  clearSession();
  api.defaults.adapter = async (config) => {
    calls.push(`${config.method.toUpperCase()} ${config.url}`);
    const route = routes[`${config.method.toUpperCase()} ${config.url}`];
    if (!route) throw new AxiosError("Network Error", "ERR_NETWORK", config);
    const [status, data] = typeof route === "function" ? route(config) : route;
    return respond(config, status, data);
  };
});
afterEach(() => {
  api.defaults.adapter = realAdapter;
});

const ME = {
  username: "asha@example.com", role: "viewer", group: "Finance", roles: [{ id: 3, name: "Finance" }],
  permissions: ["dash.fees"], modules: ["metrics"],
  user: { id: 3, username: "asha@example.com", email: "asha@example.com", name: "Asha", status: "Active" },
};
const futureToken = () => {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${b64({ alg: "HS256" })}.${b64({ sub: "asha@example.com", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
};

describe("login", () => {
  it("stores the token outside Redux and the user inside it", async () => {
    routes["POST /auth/login"] = [200, { ...ME, access_token: "tok-123" }];
    const store = makeStore();
    await store.dispatch(login({ identifier: "asha@example.com", password: "pw" }));
    const s = store.getState().auth;
    expect(s.status).toBe("authenticated");
    expect(getToken()).toBe("tok-123");
    expect(JSON.stringify(store.getState())).not.toContain("tok-123");
    const user = selectUser(store.getState());
    expect(user.permissions.has("dash.fees")).toBe(true);
    expect(user.modules.has("metrics")).toBe(true);
  });

  it("maps 401 / inactive / network failures to form messages", async () => {
    const store = makeStore();
    routes["POST /auth/login"] = [401, { detail: "x", code: "INVALID_CREDENTIALS" }];
    let r = await store.dispatch(login({ identifier: "a", password: "b" }));
    expect(r.payload).toMatchObject({ status: 401, kind: "unauthorized", message: "Invalid email/username or password" });
    routes["POST /auth/login"] = [403, { detail: "x", code: "ACCOUNT_INACTIVE" }];
    r = await store.dispatch(login({ identifier: "a", password: "b" }));
    expect(r.payload.message).toMatch(/inactive/);
    delete routes["POST /auth/login"];
    r = await store.dispatch(login({ identifier: "a", password: "b" }));
    expect(r.payload).toMatchObject({ kind: "network", retryable: true });
    expect(store.getState().auth.loginStatus).toBe("failed");
  });

  it("ignores a second submit while the first is running", async () => {
    let release;
    routes["POST /auth/login"] = () => [200, { ...ME, access_token: "t" }];
    const gate = new Promise((r) => { release = r; });
    const adapter = api.defaults.adapter;
    api.defaults.adapter = async (config) => { await gate; return adapter(config); };
    const store = makeStore();
    const a = store.dispatch(login({ identifier: "a", password: "b" }));
    const b = store.dispatch(login({ identifier: "a", password: "b" }));
    release();
    await Promise.all([a, b]);
    expect(calls.filter((c) => c === "POST /auth/login")).toHaveLength(1);
  });
});

describe("restoreSession", () => {
  it("does nothing without a token", async () => {
    const store = makeStore();
    await store.dispatch(restoreSession());
    expect(store.getState().auth.status).toBe("anonymous");
    expect(calls).toEqual([]);
  });

  it("validates once even when dispatched twice (StrictMode)", async () => {
    setSession(futureToken(), null);
    routes["GET /auth/me"] = [200, ME];
    const store = makeStore();
    await Promise.all([store.dispatch(restoreSession()), store.dispatch(restoreSession())]);
    expect(calls).toEqual(["GET /auth/me"]);
    expect(store.getState().auth.status).toBe("authenticated");
  });

  it("clears an ended session", async () => {
    setSession(futureToken(), { username: "old" });
    routes["GET /auth/me"] = [403, { detail: "x", code: "INVALID_OR_EXPIRED_TOKEN" }];
    const store = makeStore();
    await store.dispatch(restoreSession());
    expect(store.getState().auth.status).toBe("anonymous");
    expect(getToken()).toBe(null);
  });

  it("keeps the last known user through a server blip", async () => {
    setSession(futureToken(), { username: "asha@example.com", role: "viewer", permissions: ["dash.fees"], modules: null });
    routes["GET /auth/me"] = [502, {}];
    const store = makeStore();
    await store.dispatch(restoreSession());
    const s = store.getState().auth;
    expect(s.status).toBe("authenticated");
    expect(s.stale).toBe(true);
    expect(getToken()).not.toBe(null);
  });
});

describe("logout and session end", () => {
  it("clears storage and state even if the server call fails", async () => {
    setSession("tok", { username: "a" });
    const store = makeStore({ auth: { status: "authenticated", restoring: false, user: { username: "a" },
      stale: false, loginStatus: "idle", error: null } });
    await store.dispatch(logout());              // no route: network error
    expect(getToken()).toBe(null);
    expect(getStoredUser()).toBe(null);
    expect(store.getState().auth.status).toBe("anonymous");
  });

  it("drops the user when the API client reports the session ended", async () => {
    const { store } = await import("@/app/store");
    routes["POST /auth/login"] = [200, { ...ME, access_token: "t" }];
    await store.dispatch(login({ identifier: "a", password: "b" }));
    notifySessionEnded();
    expect(store.getState().auth.user).toBe(null);
  });
});

describe("selectors and DevTools sanitising", () => {
  it("keeps the user object identity until the session changes", async () => {
    routes["POST /auth/login"] = [200, { ...ME, access_token: "t" }];
    const store = makeStore();
    await store.dispatch(login({ identifier: "a", password: "b" }));
    const first = selectUser(store.getState());
    store.dispatch({ type: "unrelated/action" });
    expect(selectUser(store.getState())).toBe(first);
  });

  it("never shows the password or personal details", () => {
    const a = actionSanitizer({ type: "auth/login/pending", meta: { arg: { identifier: "x@y.z", password: "secret" } } });
    expect(JSON.stringify(a)).not.toContain("secret");
    expect(JSON.stringify(a)).not.toContain("x@y.z");
    const s = stateSanitizer({ auth: { user: { email: "x@y.z", name: "Asha", username: "u" } } });
    expect(JSON.stringify(s)).not.toContain("x@y.z");
    expect(JSON.stringify(s)).not.toContain("Asha");
  });
});
