import { afterEach, describe, expect, it, vi } from "vitest";
import { measureKqGameMilestone } from "./kq-first-session-measurement";
import { protectVercelAnalyticsUrls } from "./vercel-analytics-privacy";

const { track, getConsent } = vi.hoisted(() => ({ track: vi.fn(), getConsent: vi.fn() }));
vi.mock("@vercel/analytics/react", () => ({ track }));
vi.mock("@/components/cookies/cookie-consent-utils", () => ({ getConsentFromCookie: getConsent }));

function setPage(pathname = "/arene/placard", storage?: Storage) {
  vi.stubGlobal("window", { location: { pathname }, sessionStorage: storage });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("game-only activation measurements", () => {
  it("does not track without analytics consent or on the public landing page", async () => {
    setPage();
    await measureKqGameMilestone("jeu_semis_confirme", "test-a");
    getConsent.mockReturnValue({ categories: { analytics: false } });
    await measureKqGameMilestone("jeu_semis_confirme", "test-a");
    setPage("/arene");
    getConsent.mockReturnValue({ categories: { analytics: true } });
    await measureKqGameMilestone("jeu_semis_confirme", "test-a");
    expect(track).not.toHaveBeenCalled();
  });

  it("tracks server confirmations once per receipt in memory without sending a payload", async () => {
    setPage();
    getConsent.mockReturnValue({ categories: { analytics: true } });
    await measureKqGameMilestone("jeu_semis_confirme", "private-run-id");
    await measureKqGameMilestone("jeu_semis_confirme", "private-run-id");
    await measureKqGameMilestone("jeu_premier_plan_confirme", "private-receipt-id");
    expect(track.mock.calls).toEqual([["jeu_semis_confirme"], ["jeu_premier_plan_confirme"]]);
  });

  it("does not impede the game action if the analytics client fails", async () => {
    setPage();
    getConsent.mockReturnValue({ categories: { analytics: true } });
    track.mockImplementation(() => { throw new Error("unavailable"); });
    await expect(measureKqGameMilestone("jeu_semis_confirme", "unavailable")).resolves.toBeUndefined();
  });

  it("deduplicates confirmed transfer and sale receipts across a reload without persisting their identities", async () => {
    const saved = new Map<string, string>();
    const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } } as Storage;
    setPage("/arene/placard", storage);
    getConsent.mockReturnValue({ categories: { analytics: true } });
    await Promise.all([
      measureKqGameMilestone("jeu_transfert_confirme", "private-transfer-one"),
      measureKqGameMilestone("jeu_transfert_confirme", "private-transfer-one"),
      measureKqGameMilestone("jeu_vente_confirmee", "private-sale-one"),
    ]);
    expect(track).toHaveBeenCalledTimes(2);
    expect(JSON.stringify([...saved])).not.toContain("private-");
    expect(JSON.parse(saved.get("kq:confirmed-measurements:v1") ?? "[]")).toHaveLength(2);
    vi.resetModules();
    const reloaded = await import("./kq-first-session-measurement");
    await reloaded.measureKqGameMilestone("jeu_vente_confirmee", "private-sale-one");
    await reloaded.measureKqGameMilestone("jeu_transfert_confirme", "private-transfer-one");
    expect(track).toHaveBeenCalledTimes(2);
    expect(track.mock.calls.every(call => call.length === 1)).toBe(true);
  });

  it("does not read or write the session ledger without consent", async () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn() } as unknown as Storage;
    setPage("/arene/placard", storage);
    getConsent.mockReturnValue({ categories: { analytics: false } });
    await measureKqGameMilestone("jeu_vente_confirmee", "declined-sale");
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
  });

  it("does not attach a lot, zone or fragment to a custom game event", () => {
    expect(protectVercelAnalyticsUrls({
      type: "event",
      url: "https://example.com/arene/placard?run=private-id&zone=private-zone#detail",
    })).toEqual({ type: "event", url: "https://example.com/arene/placard" });
  });
});
