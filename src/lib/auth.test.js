import { describe, expect, it } from "vitest";
import { installMemoryStorage } from "@/test/memoryStorage";
import { clearSession, getStoredUser, getToken, isSessionEnded, setSession, TOKEN_KEY } from "./auth";

installMemoryStorage();

const err = (status, code, url = "/intel/daily") => ({ response: { status, data: code ? { code } : {} }, config: { url } });

describe("session end detection", () => {
  it("ends the session on 403 INVALID_OR_EXPIRED_TOKEN / ACCOUNT_INACTIVE", () => {
    expect(isSessionEnded(err(403, "INVALID_OR_EXPIRED_TOKEN"))).toBe(true);
    expect(isSessionEnded(err(403, "ACCOUNT_INACTIVE"))).toBe(true);
  });

  it("keeps the session on a page-level 403", () => {
    expect(isSessionEnded(err(403, "UNAUTHORIZED"))).toBe(false);
    expect(isSessionEnded(err(403, "MODULE_NOT_ALLOCATED"))).toBe(false);
    expect(isSessionEnded(err(500))).toBe(false);
  });

  it("treats a 401 as ended, except bad credentials on login", () => {
    expect(isSessionEnded(err(401))).toBe(true);
    expect(isSessionEnded(err(401, "INVALID_CREDENTIALS", "/auth/login"))).toBe(false);
  });
});

describe("session storage", () => {
  it("stores and clears token + user", () => {
    setSession("tok-1", { username: "a" });
    expect(getToken()).toBe("tok-1");
    expect(getStoredUser()).toEqual({ username: "a" });
    clearSession();
    expect(getToken()).toBe(null);
    expect(getStoredUser()).toBe(null);
  });

  it("moves a legacy rpm_token to rpm.token once", () => {
    clearSession();
    localStorage.setItem("rpm_token", "old");
    expect(getToken()).toBe("old");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("old");
    expect(localStorage.getItem("rpm_token")).toBe(null);
    clearSession();
  });
});
