import { describe, expect, it } from "vitest";
import { isLive, onLiveChange, pollUnlessLive, SAFETY_POLL_MS, setLive } from "./liveStatus";
import { refetchOnFocus } from "./queryClient";

describe("liveStatus — polling only as a fallback to server push", () => {
  it("polls at the normal cadence while push is down, ≥5 min while it is up", () => {
    const live30 = pollUnlessLive(30_000);
    const slow = pollUnlessLive(300_000);
    setLive(false);
    expect(live30()).toBe(30_000);
    expect(slow()).toBe(300_000);
    setLive(true);
    expect(live30()).toBe(SAFETY_POLL_MS);
    expect(slow()).toBe(SAFETY_POLL_MS);
    expect(pollUnlessLive(600_000)()).toBe(600_000);   // never polls MORE often than its own cadence
    setLive(false);
  });

  it("never polls queries that opted out", () => {
    expect(pollUnlessLive(false)).toBe(false);
    expect(pollUnlessLive(0)).toBe(false);
  });

  it("refetches on window focus only while push is down", () => {
    setLive(false);
    expect(refetchOnFocus()).toBe(true);
    setLive(true);
    expect(refetchOnFocus()).toBe(false);
    setLive(false);
  });

  it("notifies listeners only on a real change", () => {
    const seen = [];
    const off = onLiveChange((v) => seen.push(v));
    setLive(true);
    setLive(true);
    setLive(false);
    off();
    setLive(true);
    expect(seen).toEqual([true, false]);
    expect(isLive()).toBe(true);
    setLive(false);
  });
});
