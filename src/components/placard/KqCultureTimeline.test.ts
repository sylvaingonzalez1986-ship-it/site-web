import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getKqBuddieCultivationProfile } from "@/lib/kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { getKqCultureScene, KqCultureTimeline } from "./KqCultureTimeline";

describe("frise du lot", () => {
  it("affiche les rendez-vous confirmés et distingue le dépassement d’une prévision", () => {
    const businessStartedAt = "2026-03-01T10:00:00.000Z";
    const cycle = createKqCultureCycle({
      profile: getKqBuddieCultivationProfile("HH2026-001", 2),
      businessStartedAt, plantedAt: Date.parse(businessStartedAt),
    });
    const serverNowMs = Date.parse(cycle.events[0].opensAt) + 60_000;
    const render = () => renderToStaticMarkup(createElement(KqCultureTimeline, { cycle, serverNowMs, businessStartedAt }));
    const scene = (deferred = false) => getKqCultureScene({ cultureCycle: cycle, stageIndex: 0, phase: "prepare" }, serverNowMs, deferred);
    expect(render()).toContain("ouverture à confirmer");
    expect(render()).not.toContain('data-status="available"');
    expect(scene().open).toBe(false);
    cycle.events[0].status = "available";
    expect(render()).toContain('data-status="available"');
    expect(render()).toContain("dés disponibles");
    expect(scene().open).toBe(true);
    expect(scene(true).open).toBe(false);
    cycle.events[0].status = "expired";
    expect(render()).toContain("rendez-vous expiré");
    expect(render()).not.toContain('data-status="available"');
    expect(scene().open).toBe(false);
  });
});
