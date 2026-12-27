import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getKqBuddieCultivationProfile } from "@/lib/kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { getKqCultureScene, getKqDiceWaiting, KqCultureTimeline } from "./KqCultureTimeline";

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
  it("montre le temps écoulé jusqu’au prochain jalon sans illustrations ni ouverture prématurée", () => {
    const businessStartedAt = "2026-03-01T10:00:00.000Z";
    const cycle = createKqCultureCycle({
      profile: getKqBuddieCultivationProfile("HH2026-001", 2),
      businessStartedAt, plantedAt: Date.parse(businessStartedAt),
    });
    cycle.events[0].status = "resolved";
    const from = Date.parse(cycle.events[0].opensAt);
    const to = Date.parse(cycle.events[1].opensAt);
    const render = (elapsed: number, waitingSummaryVisible = false) => renderToStaticMarkup(createElement(KqCultureTimeline, {
      cycle, serverNowMs: from + (to - from) * elapsed, businessStartedAt, waitingSummaryVisible,
    }));
    expect(render(.5)).toContain('data-fill="50"');
    expect(render(.75)).toContain('data-fill="75"');
    expect(render(.5)).toContain("Prochain lancer dans");
    expect(render(.5)).not.toContain("<img");
    expect(render(.5, true)).toContain('data-fill="50"');
    expect(render(.5, true)).toContain("de jeu");
    expect(render(.5, true)).not.toContain("Prochain lancer dans");
    expect(render(1, true)).toContain("ouverture à confirmer");
    expect(render(1)).toContain("ouverture à confirmer");
    expect(render(1)).not.toContain('data-status="available"');
  });
  it("présente le jalon de ferme comme une vérification, avec le même calendrier", () => {
    const businessStartedAt = "2026-03-01T10:00:00.000Z";
    const cycle = createKqCultureCycle({
      profile: getKqBuddieCultivationProfile("HH2026-001", 2),
      businessStartedAt, plantedAt: Date.parse(businessStartedAt),
    });
    const opens = Date.parse(cycle.events[0].opensAt);
    const render = (serverNowMs: number) => renderToStaticMarkup(createElement(KqCultureTimeline, {
      cycle, serverNowMs, businessStartedAt, farmObservation: true,
    }));
    expect(render(opens - 65_000)).toContain("Prochaine étape dans 2 min");
    expect(render(opens)).toContain("ouverture à confirmer");
    cycle.events[0].status = "available";
    expect(render(opens)).toContain("à vérifier");
    expect(render(opens)).not.toContain("dés disponibles");
  });
  it("separate le relevé déjà enregistré de l'action suivante et préserve la récolte", () => {
    const origin = "2026-03-01T10:00:00.000Z";
    const cycle = createKqCultureCycle({profile: getKqBuddieCultivationProfile("HH2026-001",2), businessStartedAt: origin, plantedAt: Date.parse(origin)});
    cycle.events[1].status = "resolved";
    const resolved = {cultureCycle:cycle, stageIndex:1, phase:"resolved" as const};
    expect(getKqCultureScene(resolved,Date.parse(origin),false,true)).toMatchObject({open:false,harvestReady:false});
    expect(getKqCultureScene(resolved,Date.parse(origin),false,false).open).toBe(true); // historical dice behavior
    expect(getKqCultureScene({...resolved,phase:"rolled"},Date.parse(origin),false,true).open).toBe(true);
    for (const status of ["resolved","expired"] as const) {
      cycle.events[4].status=status;
      expect(getKqCultureScene({...resolved,stageIndex:4},Date.parse(origin),false,true)).toMatchObject({open:false,harvestReady:true});
    }
  });
  it("affiche le délai réel et l’heure de Paris sans déverrouiller sur la seule horloge", () => {
    const businessStartedAt = "2026-03-01T10:00:00.000Z";
    const cycle = createKqCultureCycle({
      profile: getKqBuddieCultivationProfile("HH2026-001", 2),
      businessStartedAt, plantedAt: Date.parse(businessStartedAt),
    });
    const opens = Date.parse(cycle.events[0].opensAt);
    expect(getKqDiceWaiting(cycle, opens - 65_000)).toMatchObject({ delay: "2 min", checking: false, opensAt: cycle.events[0].opensAt });
    expect(getKqDiceWaiting(cycle, opens - 500)?.delay).toBe("moins d’une minute");
    expect(getKqDiceWaiting(cycle, opens)).toMatchObject({ delay: null, checking: true });
    expect(getKqDiceWaiting(cycle)).toMatchObject({ delay: null, checking: false });
    expect(getKqDiceWaiting(cycle)?.date).toContain("mars");
    expect(getKqCultureScene({ cultureCycle: cycle, stageIndex: 0, phase: "prepare" }, opens + 1, false).open).toBe(false);
    cycle.events[0].status = "available";
    expect(getKqDiceWaiting(cycle, opens + 1)).toBeNull();
    expect(getKqCultureScene({ cultureCycle: cycle, stageIndex: 0, phase: "prepare" }, opens + 1, false).open).toBe(true);
  });

});
