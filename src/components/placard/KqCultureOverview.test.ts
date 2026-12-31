import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getKqBuddieCultivationProfile } from "@/lib/kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import type { KqRootNitrogen } from "@/lib/kq-root-nitrogen";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "@/lib/kanab-quest-warehouse";
import { startKqGame } from "@/lib/kanab-quest-game";
import { KqCultureOverview } from "./KqCultureOverview";

const readCare = vi.hoisted(() => vi.fn());
vi.mock("./useWarehouseCareOrders", () => ({ useWarehouseCareOrders: readCare }));

const runId = "lot-1";
const zoneId = "zone-1";
const buddieCode = "HH2026-005";
const startedAt = "2026-03-01T10:00:00Z";
function renderOverview(clock?: number, available = false, nitrogen?: "covered" | "deficient", observedStatus?: "resolved" | "expired") {
  const state = startKqGame(1, { varietyCode: buddieCode });
  state.cultureCycle = createKqCultureCycle({
    profile: getKqBuddieCultivationProfile(buddieCode, 2),
    businessStartedAt: startedAt, plantedAt: Date.parse(startedAt),
  });
  if (available) state.cultureCycle.events[0].status = "available";
  if (observedStatus) {
    state.rulesVersion = 3;
    const snapshot = getKqWarehouseRunSnapshot(createKqWarehouseStarter(), 1, "starter");
    if (snapshot.version !== 2) throw new Error("Le témoin doit être associé à une zone.");
    state.warehouse = { ...snapshot, zoneId };
    state.phase = "resolved";
    state.cultureCycle.events[0].status = observedStatus;
  }
  if (nitrogen) {
    const taken = nitrogen === "covered" ? 6 : 3;
    const reading: KqRootNitrogen = { at: startedAt, status: nitrogen, taken,
      demand: 6, availableBefore: taken, credited: 0, remaining: 0,
      shortStreak: nitrogen === "covered" ? 0 : 2, deficiencyActive: nitrogen === "deficient" };
    state.cultureCycle.events[0].rootNitrogen = reading;
  }
  return renderToStaticMarkup(createElement(KqCultureOverview, {
    serverNowMs: clock, artwork: {}, onOpen: vi.fn(), onOpenPilotage: vi.fn(),
    runs: [{ runId, zoneId, buddieCode, startedAt, updatedAt: startedAt, burnReceipts: [], state }],
  }));
}

describe("aperçu d’un lot", () => {
  it.each([["resolved", "Bilan enregistré"], ["expired", "Étape manquée"]] as const)("affiche le reçu %s en lecture et non comme action urgente", (status, title) => {
    readCare.mockReturnValue({ state: { needs: [], missions: [], programs: [], serverNow: startedAt } });
    const html = renderOverview(Date.parse(startedAt), false, undefined, status);
    expect(html).toContain(title);
    expect(html).toContain('data-rendezvous="quiet"');
    expect(html).toContain("Consulter le bilan");
  });
  it("affiche les deux besoins, la progression et les raccourcis sans accordéon", () => {
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: "care", nutritionStatus: "due" }],
      missions: [], programs: [], serverNow: startedAt,
    } });
    const html = renderOverview(undefined, false, "deficient");
    expect(html).toContain("data-culture-dashboard");
    expect(html).not.toContain("<details");
    expect(html).toContain("Arrosage conseillé");
    expect(html).toContain("Manque d’azote");
    expect(html).toContain("Eau et air d’abord");
    expect(html).toContain("data-culture-progress");
    expect(html).toContain("data-culture-pilot");
    expect(html).toContain("data-culture-variety");
  });

  it.each(["completed", "blocked"])("garde le programme visible après une mission %s", status => {
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: "care", pending: "scheduled" }],
      missions: [{ id: "ancien-arrosage", zoneId, runId, kind: "water", status }],
      programs: [], serverNow: startedAt,
    } });
    const html = renderOverview();
    expect(html).toContain("Intervention programmée");
    expect(html).not.toContain("Arrosage conseillé");
  });

  it("distingue l’arrosage pris en charge du besoin nutritif encore à traiter", () => {
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: "care", nutritionStatus: "due", pending: "working" }],
      missions: [{ id: "arrosage", zoneId, runId, kind: "water", status: "working", endsAt: null }],
      programs: [], serverNow: startedAt,
    } });
    const html = renderOverview(undefined, false, "deficient");
    expect(html).toContain("Arrosage en cours");
    expect(html).toContain("Manque d’azote");
    expect(html).toContain("Après le relevé d’arrosage");
    expect(html).not.toContain("Arrosage conseillé");
    expect(html).toContain("Nutrition et réglages");
    expect(html).toContain("Suivre la culture · ACDC");
  });

  it.each([
    { title: "eau seule, lecture nutritive absente", water: "care", nitrogen: undefined, waterAlert: true, nutritionAlert: false },
    { title: "eau seule, nutrition couverte", water: "care", nitrogen: "covered", waterAlert: true, nutritionAlert: false },
    { title: "nutrition seule", water: "good", nitrogen: "deficient", waterAlert: false, nutritionAlert: true },
    { title: "aucun besoin", water: "good", nitrogen: "covered", waterAlert: false, nutritionAlert: false },
  ] as const)("affiche les observations sans en inventer : $title", ({water,nitrogen,waterAlert,nutritionAlert})=>{
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: water, nutritionStatus: "due", pending:null }], missions: [], programs: [], serverNow: startedAt,
    } });
    const html = renderOverview(undefined,false,nitrogen);
    expect(html.includes('data-culture-notice="water"')).toBe(waterAlert);
    expect(html.includes('data-culture-notice="nutrition"')).toBe(nutritionAlert);
    if(nutritionAlert){
      expect(html).toContain("Nutrition et réglages");
      expect(html).toContain("Ouvrir la zone · ACDC");
    }
  });

  it("après livraison, attend un nouveau bilan sans répéter une ancienne alerte nutritive",()=>{
    readCare.mockReturnValue({ state: {
      needs: [{zoneId,runId,status:"good",nutritionStatus:"recent",pending:null}],
      missions: [],programs:[],serverNow:startedAt,
    } });
    const html=renderOverview(undefined,false,"deficient");
    expect(html).toContain("Nutrition · bilan à venir");
    expect(html).not.toContain('data-culture-notice="nutrition"');
    expect(html).not.toContain("Manque d’azote");
  });

  it("garde le lot consultable si le suivi des soins et l’heure serveur sont indisponibles", () => {
    readCare.mockReturnValue({ state: null, error: "Suivi des soins indisponible." });
    const html = renderOverview();
    expect(html).toContain("Actualiser le suivi");
    expect(html).toContain("Suivre la culture · ACDC");
    expect(html).toContain("Dés pas encore disponibles");
    expect(html).not.toContain("(temps réel)");
  });
  it("distingue une zone calme d’un suivi non chargé", () => {
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: "good" }], missions: [], programs: [], serverNow: startedAt,
    } });
    expect(renderOverview()).toContain("Rien à faire côté arrosage");
    readCare.mockReturnValue({ state: null });
    const waiting = renderOverview();
    expect(waiting).toContain("Soins à vérifier");
    expect(waiting).not.toContain("Rien à faire côté arrosage");
  });
  it("ne propose le lancer qu’après confirmation de la disponibilité", () => {
    readCare.mockReturnValue({ state: null });
    const clock = Date.parse(startedAt) - 65_000;
    const waiting = renderOverview(clock);
    expect(waiting).toContain("Prochain lancer dans");
    expect(waiting).toContain("(temps réel)");
    expect(waiting).not.toContain("Accéder au lancer");
    expect(renderOverview(Date.parse(startedAt), true)).toContain("Accéder au lancer");
  });

});

it("recommande le lot dont les signes empirent avant un arrosage et conserve la cible santé", () => {
  const deteriorating = "zone-2";
  readCare.mockReturnValue({ state: {
    needs: [{ zoneId, runId, status: "care" }],
    missions: [], programs: [], serverNow: startedAt,
  } });
  const healthy = startKqGame(1, { varietyCode: buddieCode });
  const affected = {
    ...startKqGame(2, { varietyCode: buddieCode }),
    incidentView: {
      day: 10, catchup: { days: 2, newObservations: 1 },
      observations: [{ stage: "advanced", trend: "worsening", awaitingEffect: false }],
    } as ReturnType<typeof startKqGame>["incidentView"],
  };
  const mk = (id: string, zone: string, state: ReturnType<typeof startKqGame>) =>
    ({ runId:id, zoneId:zone, buddieCode, startedAt, updatedAt:startedAt, burnReceipts:[],state });
  const html = renderToStaticMarkup(createElement(KqCultureOverview, {
    artwork:{},runs:[mk(runId,zoneId,healthy),mk("lot-2",deteriorating,affected)],
  }));
  expect(html).toContain('data-culture-priority="zone-2"');
  expect(html).toContain('Examiner les signes');
  expect(html).toContain('focus=care');
  expect(html).toContain("Pendant ton absence : nouveaux signes dans");
});
