import { describe, expect, it, vi } from "vitest";
import { betaNoticeStorageKey, dismissBetaNotice, hasDismissedBetaNotice } from "./arena-beta-notice";
import { synchronizeQuarterStorage } from "./quarter-adventure-storage";

describe("beta welcome per connection", () => {
  it("remembers dismissal for navigation/reload, but a new connection or owner sees it", () => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    expect(hasDismissedBetaNotice("player", "session-a", store)).toBe(false);
    dismissBetaNotice("player", "session-a", store);
    expect(hasDismissedBetaNotice("player", "session-a", store)).toBe(true);
    expect(store.getItem(betaNoticeStorageKey("player"))).toBe("session-a");
    expect(hasDismissedBetaNotice("player", "session-b", store)).toBe(false);
    expect(hasDismissedBetaNotice("other", "session-a", store)).toBe(false);
  });
  it("keeps a reset notice separate from the welcome, visible once per browser and reset version", () => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    dismissBetaNotice("reset-target", "release-a", store);
    expect(hasDismissedBetaNotice("reset-target", "release-a", store, "reset")).toBe(false);
    dismissBetaNotice("reset-target", "release-a", store, "reset");
    expect(hasDismissedBetaNotice("reset-target", "release-a", store, "reset")).toBe(true);
    expect(store.getItem(betaNoticeStorageKey("reset-target", "reset"))).toBe("release-a");
    expect(hasDismissedBetaNotice("reset-target", "release-b", store, "reset")).toBe(false);
    expect(hasDismissedBetaNotice("other-reset-target", "release-a", store, "reset")).toBe(false);
  });

  it("keeps the reset acknowledgement when the game clears an old adventure", () => {
    const data = new Map<string, string>([["kq:old-run:campaign-owner", "old"]]);
    const localStorage = {
      get length() { return data.size; },
      key: (index: number) => Array.from(data.keys())[index] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    };
    vi.stubGlobal("window", { localStorage });
    try {
      dismissBetaNotice("campaign-owner", "release-a", localStorage, "reset");
      synchronizeQuarterStorage("campaign-owner", null);
      expect(localStorage.getItem("kq:old-run:campaign-owner")).toBeNull();
      // Assert on persistent storage, not just the current tab's in-memory cache.
      expect(localStorage.getItem(betaNoticeStorageKey("campaign-owner", "reset"))).toBe("release-a");
    } finally { vi.unstubAllGlobals(); }
  });

  it("reads another tab's dismissal and remains closable if persistence is blocked", () => {
    expect(hasDismissedBetaNotice("shared", "connection", { getItem: () => "connection" })).toBe(true);
    const blocked = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
    expect(hasDismissedBetaNotice("blocked", "connection", blocked)).toBe(false);
    dismissBetaNotice("blocked", "connection", blocked);
    expect(hasDismissedBetaNotice("blocked", "connection", blocked)).toBe(true);
  });
});
