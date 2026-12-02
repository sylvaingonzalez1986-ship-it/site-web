import { describe, expect, it } from "vitest";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { createKqCultureCycle, getKqCultureCycleView } from "./kanab-quest-culture-cycle";
import { assertKqCultureCycleAction, getKqCultureCycleBoundary, migrateKqCultureCycle, recordKqCultureCycleAction } from "./kanab-quest-culture-cycle-engine";
import { advanceKqStage, resolveKqStage, rollKqDice, startKqGame, type KqGameState } from "./kanab-quest-game";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";

const origin = "2026-01-02T03:04:05.000Z";
const plantedAt = Date.parse(origin);
const buddie = "HH2026-022";
const profile = getKqBuddieCultivationProfile(buddie, 2);

function start() {
  const state = startKqGame(901, { varietyCode: buddie, cultivationProfile: profile, startingXp: 12, deckCodes: [] });
  return { ...state, cultureCycle: createKqCultureCycle({ profile, businessStartedAt: origin, plantedAt }) };
}

function settle(state: KqGameState, now: number): KqGameState {
  while (true) {
    const boundary = getKqCultureCycleBoundary(state, now);
    if (!boundary) return state;
    state = boundary.state;
  }
}

describe("cycle horodaté des cultures", () => {
  it("conserve l’horloge et suit des semis indépendants", () => {
    const state = start();
    const later = createKqCultureCycle({ profile, businessStartedAt: origin, plantedAt: plantedAt + 3 * KQ_GAME_DAY_MS });
    const at = Date.parse(state.cultureCycle.events[0].opensAt);
    expect(getKqCultureCycleView(state.cultureCycle, at - 1).nextEvent?.status).toBe("upcoming");
    expect(getKqCultureCycleView(state.cultureCycle, at).nextEvent?.status).toBe("available");
    expect(getKqCultureCycleView(later, at).nextEvent?.status).toBe("upcoming");
    expect(getKqCultureCycleView(state.cultureCycle, plantedAt + 24 * 60 * 60_000).ageDays).toBe(6);
  });

  it("expire sans tirages ni récompenses et donne le même résultat après une seule absence", () => {
    const state = start();
    const days = 180;
    const endpoint = plantedAt + days * KQ_GAME_DAY_MS;
    let daily: KqGameState = state;
    for (let day = 0; day <= days; day++) daily = settle(daily, plantedAt + day * KQ_GAME_DAY_MS);
    const offline = settle(state, endpoint);
    expect(offline).toEqual(daily);
    expect(offline).toMatchObject({ stageIndex: 4, phase: "resolved", xp: state.xp, quality: state.quality, usedCards: [], dice: null });
    expect(offline.cultureCycle!.events.every(event => event.status === "expired")).toBe(true);
    expect(offline.history.every(event => event.expired)).toBe(true);
    expect(parseKqGameSave(encodeKqSave(offline))).toEqual(offline);
    expect(offline.cultureCycle!.harvestedAt).toBeUndefined();
  });

  it("résout un dé à son ouverture et attend l’action de récolte puis le post-récolte", () => {
    const initial = start();
    const at = Date.parse(initial.cultureCycle.events[0].opensAt);
    expect(() => assertKqCultureCycleAction(initial, "roll", at - 1)).toThrow();
    const open = settle(initial, at);
    expect(() => assertKqCultureCycleAction(open, "roll", at)).not.toThrow();
    const rolled = rollKqDice(open);
    const resolved = recordKqCultureCycleAction(rolled, resolveKqStage(rolled), "resolve", at);
    expect(resolved.stageIndex).toBe(0);
    expect(resolved.cultureCycle!.events[0].status).toBe("resolved");
    expect(() => assertKqCultureCycleAction(resolved, "advance", at)).toThrow();
    const end = Date.parse(initial.cultureCycle.events[4].closesAt);
    const mature = settle(resolved, end);
    expect(mature.harvestGrams).toBeUndefined();
    const harvested = recordKqCultureCycleAction(mature, advanceKqStage(mature), "advance", end);
    expect(harvested.stageIndex).toBe(5);
    expect(harvested.cultureCycle!.harvestedAt).toBe(new Date(end).toISOString());
    const driedAt = Date.parse(harvested.cultureCycle!.dryingReadyAt!);
    expect(driedAt - end).toBe(6 * 60 * 60_000);
    expect(() => assertKqCultureCycleAction(harvested, "roll", driedAt - 1)).toThrow();
    expect(() => assertKqCultureCycleAction(harvested, "roll", driedAt)).not.toThrow();
    const finished = advanceKqStage(resolveKqStage(rollKqDice(harvested)));
    expect(finished.phase).toBe("complete");
    expect(finished.harvestGrams).toBeGreaterThan(0);
  });

  it("conserve un lancer et les étapes acquises en migrant l’ancien lot", () => {
    const state = startKqGame(139, { varietyCode: buddie, deckCodes: [], startingXp: 10 });
    const rolled = rollKqDice(advanceKqStage(resolveKqStage(rollKqDice(state))));
    const migrationAt = plantedAt + 32 * KQ_GAME_DAY_MS;
    const migrated = migrateKqCultureCycle(rolled, origin, origin, migrationAt);
    expect(migrated.history).toEqual(rolled.history);
    expect(migrated.dice).toEqual(rolled.dice);
    expect(migrated.cultureCycle?.events.map(event => event.status)).toEqual(["resolved", "available", "upcoming", "upcoming", "upcoming"]);
    expect(migrateKqCultureCycle(migrated, origin, origin, migrationAt + 500)).toBe(migrated);
    expect(parseKqGameSave(encodeKqSave(migrated))).toEqual(migrated);
  });

  it("laisse terminer un lot historique déjà arrivé au post-récolte", () => {
    let historical = startKqGame(901, { varietyCode: buddie, deckCodes: [], startingXp: 12 });
    for (let stage = 0; stage < 5; stage++) historical = advanceKqStage(resolveKqStage(rollKqDice(historical)));
    const now = plantedAt + 32 * KQ_GAME_DAY_MS;
    const migrated = migrateKqCultureCycle(historical, origin, origin, now);
    expect(migrated.phase).toBe("prepare");
    expect(migrated.stageIndex).toBe(5);
    expect(migrated.cultureCycle?.events.every(event => event.status === "resolved")).toBe(true);
    expect(migrated.cultureCycle?.dryingReadyAt).toBeUndefined();
    expect(() => assertKqCultureCycleAction(migrated, "roll", now)).not.toThrow();
    expect(advanceKqStage(resolveKqStage(rollKqDice(migrated))).phase).toBe("complete");
  });
});
