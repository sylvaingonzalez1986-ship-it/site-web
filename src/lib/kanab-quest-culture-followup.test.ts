import { describe, expect, it } from "vitest";
import { startKqGame, type KqGameState } from "./kanab-quest-game";
import type { KqIncidentView } from "./kanab-quest-incident-run";
import { getKqCultureFollowup, getKqCultureHealthGauge, getKqCultureVisibleClue } from "./kanab-quest-culture-followup";

function fixture(): KqGameState {
  const state = startKqGame(119);
  if (!state.care) throw new Error("Missing health fixture");
  return { ...state, care: { ...state.care, vitality: 100, problems: [], interventions: [] } };
}
const view = (stage: KqIncidentView["observations"][number]["stage"], awaitingEffect = false, observedDay?: number): KqIncidentView => ({
  day: 2, observations: [{ id: "zone-case", zoneId: "zone", stage, appearedDay: 1, trend: "stable",
    symptoms: ["Un signe public"], permanent: { yieldLoss: 0, qualityLoss: 0, cbdLoss: 0, terpeneLoss: 0 },
    recoverableStress: 0, sector: null, isolationUntil: undefined, awaitingEffect, observedDay }], pendingSectors: [], recent: [],
  impact: { yieldLoss: 0, qualityLoss: 0, cbdLoss: 0, terpeneLoss: 0, recoverableStress: 0 },
});

describe("Suivi de la zone hors du lancer", () => {
  it("affiche l’état, sans présenter les options de soin comme des urgences", () => {
    expect(getKqCultureFollowup(fixture())).toEqual({ tone: "calm", label: "En forme", action: "Voir le suivi", vitality: 100 });
  });
  it("ouvre l’enquête sans renvoyer le symptôme privé ni sélectionner un produit", () => {
    const state = { ...fixture(), incidentView: view("early") };
    expect(getKqCultureFollowup(state)).toEqual({ tone: "notice", label: "Des signes à examiner", action: "Examiner", vitality: 100 });
    expect(getKqCultureFollowup({ ...state, phase: "rolled" })).toEqual(getKqCultureFollowup(state));
  });
  it("distingue un soin en attente d’un nouvel indice non observé", () => {
    expect(getKqCultureFollowup({ ...fixture(), incidentView: view("early", true, 1) })?.tone).toBe("waiting");
    expect(getKqCultureFollowup({ ...fixture(), incidentView: view("early", true) })?.tone).toBe("notice");
  });
  it("conserve l’information sur les dégâts sans réouvrir un foyer maîtrisé", () => {
    const incidentView = view("controlled");
    incidentView.impact.qualityLoss = 3;
    expect(getKqCultureFollowup({ ...fixture(), incidentView })?.tone).toBe("stable");
  });
  it("s’arrête à la récolte et laisse le bilan prendre le relais", () => {
    expect(getKqCultureFollowup({ ...fixture(), phase: "complete" })).toBeNull();
    expect(getKqCultureFollowup({ ...fixture(), stageIndex: 5 })).toBeNull();
  });
});

describe("Premier signe visible", () => {
  it("n’utilise que le premier indice du foyer à examiner", () => {
    const incidentView = view("early");
    incidentView.observations[0].symptoms.push("Autre indice dans l’inspection");
    expect(getKqCultureVisibleClue(incidentView)).toBe("Un signe public");
  });
  it("ne remonte ni le foyer maîtrisé ni un soin déjà en attente", () => {
    expect(getKqCultureVisibleClue(view("controlled"))).toBeNull();
    expect(getKqCultureVisibleClue(view("early", true, 1))).toBeNull();
    expect(getKqCultureVisibleClue(view("early", true))).toBe("Un signe public");
    expect(getKqCultureVisibleClue(undefined)).toBeNull();
  });
});

describe("Jauge de santé", () => {
  it.each([
    [100, 100, "En forme"], [61, 61, "En forme"], [60, 60, "Fragilisée"],
    [31, 31, "Fragilisée"], [30, 30, "En difficulté"], [-1, 0, "En difficulté"],
    [105, 100, "En forme"],
  ])("borne %s et renvoie un état lisible", (input, value, label) => {
    expect(getKqCultureHealthGauge(input)).toMatchObject({ value, label });
  });
});
