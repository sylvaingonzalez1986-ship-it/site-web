import { usesKqFarmObservation } from "./kq-farm-stage-assessment";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { createKqCultureCycle, getKqCultureEventWindow, type KqCultureCycle, type KqCultureEvent, type KqCultureEventStatus } from "./kanab-quest-culture-cycle";
import { advanceKqStage, getKqSituation, type KqGameState } from "./kanab-quest-game";
import { assessKqIrrigation } from "./kanab-quest-irrigation-health";
import { KQ_PRODUCTION_DRYING_MS } from "./kanab-quest-staff-production";
import { getKqPlantView, supportsKqPlantCare } from "./kq-plant-care";
import { exposure, type Study } from "../components/placard/kq-four-study";

type KqCultureCycleBoundary = { kind: "open" | "expire"; at: string; state: KqGameState; index: number };

function updateEvent(cycle: KqCultureCycle, index: number, patch: Partial<KqCultureEvent>): KqCultureCycle {
  return { ...cycle, events: cycle.events.map((event, eventIndex) => eventIndex === index ? { ...event, ...patch } : event) };
}

const foliarSurface = (study: Study) => exposure(study).leaves.reduce((total, leaf) => total + leaf.surface, 0);

function rootDemandAt(state: KqGameState, cycle: KqCultureCycle, index: number, at: number) {
  if (index < 1 || index > 3 || !state.plantCare || !supportsKqPlantCare(state)) return undefined;
  // Use the matched control, including for crops started under the older geometry.
  const view = getKqPlantView(cycle, at, state.plantCare);
  if (state.plantCare.checkpoint.tick > view.scheduled) return undefined;
  const witness = foliarSurface(view.control);
  if (!(witness > 0)) return undefined;
  const current = foliarSurface(view.study);
  // Use geometric surface, not captured light. A tie does not change demand
  // instantly; only eventual new growth does. The floor is maintenance.
  return Math.max(250, Math.min(1250, Math.round(1000 * current / witness)));
}

export function migrateKqCultureCycle(state: KqGameState, businessStartedAt: string, previousStartedAt: string, now: number, cutoverMs?: number): KqGameState {
  if (state.cultureCycle || state.campaign || state.phase === "complete") return state;
  const profile = getKqBuddieCultivationProfile(state.varietyCode, 2);
  const accelerated = cutoverMs !== undefined && cutoverMs <= now;
  const initial = createKqCultureCycle({ profile, businessStartedAt, plantedAt: now, accelerated, worldCutoverMs: cutoverMs });
  const currentIndex = Math.min(4, state.stageIndex);
  const elapsedAtStage = Date.parse(initial.events[currentIndex].opensAt) - now;
  const reconstructed = now - elapsedAtStage;
  // An old click-only lot can be younger than the age its confirmed stage
  // implies. Keep its actual receipt timestamp separately from simulated age.
  const shift = (date: string) => new Date(Date.parse(date) - elapsedAtStage).toISOString();
  const migratedAt = new Date(now).toISOString();
  const events = initial.events.map((event, index): KqCultureEvent => {
    const alreadyResolved = index < state.stageIndex || (index === state.stageIndex && state.phase === "resolved");
    const inProgress = index === state.stageIndex && state.phase === "rolled";
    const status: KqCultureEventStatus = alreadyResolved ? "resolved" : inProgress ? "available" : "upcoming";
    return { ...event, status, opensAt: shift(event.opensAt), closesAt: shift(event.closesAt),
      ...(inProgress ? { openedAt: shift(event.opensAt), ...(accelerated ? { closesAt: new Date(now + 86_400_000).toISOString() } : {}) } : {}), ...(alreadyResolved ? { settledAt: migratedAt } : {}) };
  });
  return { ...state, cultureCycle: { ...initial, plantedAt: new Date(reconstructed).toISOString(), ...(accelerated ? { spedUpAt: new Date(reconstructed).toISOString() } : {}), migratedAt, legacyStartedAt: previousStartedAt,
    stage: events[currentIndex].kind, events } };
}

/** At most ten transitions per lot. Each instant can be settled atomically. */
export function getKqCultureCycleBoundary(state: KqGameState, now: number): KqCultureCycleBoundary | null {
  const cycle = state.cultureCycle;
  if (!cycle || state.phase === "complete" || state.stageIndex >= 5) return null;
  const index = cycle.events.findIndex(event => event.status !== "resolved" && event.status !== "expired");
  if (index < 0) return null;
  const event = cycle.events[index];
  if (event.status === "upcoming") {
    const window = getKqCultureEventWindow(cycle, index);
    if (window.opensAt > now) return null;
    const open = state.stageIndex < index ? advanceKqStage(state) : state;
    // Migration can move a reconstructed opening before the actual cutover.
    const at = new Date(window.opensAt).toISOString();
    const rootDemandPermille = rootDemandAt(state, cycle, index, window.opensAt);
    const plantVitality = !cycle.migratedAt && state.rulesVersion === 3 && state.warehouse?.version === 2
      && !state.campaign && state.care ? state.care.vitality : undefined;
    const next = updateEvent(cycle, index, { status: "available", openedAt: at, closesAt: new Date(window.closesAt).toISOString(),
      ...(plantVitality === undefined ? {} : { plantVitality:Math.max(0,Math.min(100,Math.round(plantVitality))) }),
      ...(rootDemandPermille === undefined ? {} : { rootDemandPermille }) });
    return { kind: "open", at, index, state: { ...open, cultureCycle: { ...next, stage: event.kind } } };
  }
  if (Date.parse(event.closesAt) > now) return null;
  const situation = getKqSituation(state);
  const missedObservation = usesKqFarmObservation(state);
  const outcome = {
    stage: situation.stage, situation: missedObservation ? "Étape non observée" : situation.name,
    dice: missedObservation ? (state.phase === "rolled" ? state.dice : null) : [1, 1, 1] as [number, number, number],
    total: missedObservation ? 0 : 1, target: missedObservation ? 0 : 1, outcome: "fragile" as const,
    trait: missedObservation ? "Non observé" : "Fenêtre passée", expired: true as const, xpGain: 0, qualityDelta: 0,
  };
  const next = updateEvent(cycle, index, { status: "expired", settledAt: event.closesAt });
  return { kind: "expire", at: event.closesAt, index, state: { ...assessKqCycleOpeningConditions(state), cultureCycle: next,
    phase: "resolved", dice: null, bonusDie: null, lastOutcome: null, history: [...state.history, outcome] } };
}

export function assessKqCycleOpeningConditions(state: KqGameState): KqGameState {
  const cycle = state.cultureCycle;
  const sample = cycle?.events[state.stageIndex]?.irrigation;
  if (!cycle || !sample) return state;
  const { zoneId, waterPercent, nutritionStatus, lastNutritionAt, lastNutritionProduct } = sample;
  const profile = state.cultivationProfile?.version === cycle.profileVersion ? state.cultivationProfile
    : getKqBuddieCultivationProfile(state.varietyCode, cycle.profileVersion);
  return assessKqIrrigation(state, {
    needs: [{ zoneId, waterPercent, status: waterPercent >= 90 ? "excess" : "good", nutritionStatus: nutritionStatus ?? undefined }],
    network: { zones: [{ zoneId, lastNutritionAt: lastNutritionAt ?? null, lastNutritionProduct: lastNutritionProduct ?? null }] },
  }, profile);
}

export function recordKqCultureCycleAction(previous: KqGameState, next: KqGameState, action: string, now: number): KqGameState {
  const cycle = previous.cultureCycle;
  if (!cycle || previous.stageIndex >= 5) return next;
  if (action === "resolve") {
    return { ...next, cultureCycle: updateEvent(cycle, previous.stageIndex, { status: "resolved", settledAt: new Date(now).toISOString() }) };
  }
  if (action === "advance" && previous.stageIndex === 4 && !next.cultureDead) {
    return { ...next, cultureCycle: { ...cycle, harvestedAt: new Date(now).toISOString(),
      dryingReadyAt: new Date(now + KQ_PRODUCTION_DRYING_MS / (cycle.spedUpAt ? 3 : 1)).toISOString() } };
  }
  return next;
}

export function assertKqCultureCycleAction(state: KqGameState, action: string, now: number) {
  if (!state.cultureCycle) return;
  if (state.stageIndex >= 5) {
    if (state.cultureCycle.dryingReadyAt && now < Date.parse(state.cultureCycle.dryingReadyAt)) {
      throw new Error("Ce lot est encore au séchoir.");
    }
    return;
  }
  if (action === "advance" && state.stageIndex < 4) throw new Error("Le prochain rendez-vous s’ouvre à la date prévue.");
  if (action === "advance") return;
  const event = state.cultureCycle.events[state.stageIndex];
  if (event.status !== "available" || now < Date.parse(event.openedAt ?? event.opensAt) || now >= Date.parse(event.closesAt)) {
    throw new Error("Ce rendez-vous de culture n’est pas disponible.");
  }
}
