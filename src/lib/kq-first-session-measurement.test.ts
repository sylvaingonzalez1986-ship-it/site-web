import { afterEach, describe, expect, it, vi } from "vitest";
import { measureKqGameMilestone } from "./kq-first-session-measurement";
import { protectVercelAnalyticsUrls } from "./vercel-analytics-privacy";

const { track, getConsent } = vi.hoisted(() => ({ track: vi.fn(), getConsent: vi.fn() }));
vi.mock("@vercel/analytics/react", () => ({ track }));
vi.mock("@/components/cookies/cookie-consent-utils", () => ({ getConsentFromCookie: getConsent }));

function setPage(pathname = "/arene/placard") {
  vi.stubGlobal("window", { location: { pathname } });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("game-only activation measurements", () => {
  it("does not track without analytics consent or on the public landing page", () => {
    setPage();
    measureKqGameMilestone("jeu_semis_confirme", "test-a");
    getConsent.mockReturnValue({ categories: { analytics: false } });
    measureKqGameMilestone("jeu_semis_confirme", "test-a");
    setPage("/arene");
    getConsent.mockReturnValue({ categories: { analytics: true } });
    measureKqGameMilestone("jeu_semis_confirme", "test-a");
    expect(track).not.toHaveBeenCalled();
  });

  it("tracks server confirmations once per receipt in memory without sending a payload", () => {
    setPage();
    getConsent.mockReturnValue({ categories: { analytics: true } });
    measureKqGameMilestone("jeu_semis_confirme", "private-run-id");
    measureKqGameMilestone("jeu_semis_confirme", "private-run-id");
    measureKqGameMilestone("jeu_premier_plan_confirme", "private-receipt-id");
    expect(track.mock.calls).toEqual([["jeu_semis_confirme"], ["jeu_premier_plan_confirme"]]);
  });

  it("does not impede the game action if the analytics client fails", () => {
    setPage();
    getConsent.mockReturnValue({ categories: { analytics: true } });
    track.mockImplementation(() => { throw new Error("unavailable"); });
    expect(() => measureKqGameMilestone("jeu_semis_confirme", "unavailable")).not.toThrow();
  });

  it("does not attach a lot, zone or fragment to a custom game event", () => {
    expect(protectVercelAnalyticsUrls({
      type: "event",
      url: "https://example.com/arene/placard?run=private-id&zone=private-zone#detail",
    })).toEqual({ type: "event", url: "https://example.com/arene/placard" });
  });
});
