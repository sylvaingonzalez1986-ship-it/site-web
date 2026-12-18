import { describe, expect, it } from "vitest";
import { competitionClock } from "./kq-competition-clock";
import { competitionResult, competitionScenarioSeed, startCompetition, stepCompetition } from "./kq-competition-engine";
import { KQ_STAGES, KQ_BUDDIES, resolveKqStage, type KqGameState } from "./kanab-quest-game";

const key = "12345678-0000-4000-8000-000000000001";
function play(state: KqGameState, action: "roll" | "resolve" | "next", draw = () => 1) {
  return stepCompetition(state, { action, attemptId: key, key, revision: 0 }, draw);
}

describe("arène express : mêmes étapes, aucun état de ferme", () => {
  it("va au bout des six étapes même avec six échecs, sans sauver un lot fictif", () => {
    let state = startCompetition(1924, KQ_BUDDIES[0].code, [], "2026-12-15T20:00:00Z");
    expect(state.xp).toBe(1 + KQ_BUDDIES[0].advantageLevel);
    let farm = state;
    for (let i = 0; i < KQ_STAGES.length; i++) {
      const rolled = play(state, "roll");
      expect(rolled.dice).toEqual([1, 1, 1]);
      expect(play(rolled, "roll")).toBe(rolled);
      if (i === 1) farm = resolveKqStage(rolled);
      state = play(play(rolled, "resolve"), "next");
    }
    expect(farm.cultureDead).toBe(true);
    expect(state.history.map(h => h.stage)).toEqual(KQ_STAGES);
    expect(state).not.toHaveProperty("warehouse");
    expect(state).not.toHaveProperty("cultureCycle");
    expect(competitionResult(state)).toMatchObject({ score: expect.any(Number) });
  });
  it("fait varier le résultat par les dés, pas le scénario commun ni le bonus Buddie", () => {
    const seed = competitionScenarioSeed("2026-12-16");
    const a = startCompetition(seed, KQ_BUDDIES[0].code, [], "");
    const b = startCompetition(seed, KQ_BUDDIES.at(-1)!.code, [], "");
    expect(a.situationCodes).toEqual(b.situationCodes);
    expect(a.xp - b.xp).toBe(4);
    expect(play(a, "roll", () => 2).dice).toEqual([2, 2, 2]);
    expect(play(a, "roll", () => 6).dice).toEqual([6, 6, 6]);
  });
  it("clôture à 21 h exactement en été, en hiver et aux changements d’heure", () => {
    expect(competitionClock(new Date("2026-12-15T19:59:59Z"))).toMatchObject({day:"2026-12-15",closesAt:"2026-12-15T20:00:00.000Z"});
    expect(competitionClock(new Date("2026-12-15T20:00:00Z"))).toMatchObject({day:"2026-12-16",closesAt:"2026-12-16T20:00:00.000Z"});
    expect(competitionClock(new Date("2026-03-28T20:00:00Z"))).toMatchObject({day:"2026-03-29",closesAt:"2026-03-29T19:00:00.000Z"});
    expect(competitionClock(new Date("2026-10-24T19:00:00Z"))).toMatchObject({day:"2026-10-25",closesAt:"2026-10-25T20:00:00.000Z"});
  });
});

it("stabilise sans carte à un coût réel et ferme le créneau de préparation", () => {
  const initial = {...startCompetition(1924,KQ_BUDDIES[0].code,[], ""), pressure: 2};
  const action = {action:"stabilize",attemptId:key,key,revision:0} as const;
  const adjusted = stepCompetition(initial, action);
  expect(adjusted).toMatchObject({xp:initial.xp-2,pressure:1,preparationPlayed:true});
  expect(stepCompetition(adjusted, action)).toBe(adjusted);
  expect(stepCompetition({...initial,xp:1}, action).pressure).toBe(2);
});

it("fige le barème au départ, indépendamment du libellé et de la reprise", () => {
  const initial = startCompetition(11, "HH2026-001", ["BOTTE-034"], "");
  function finish(state: KqGameState) {
    for (let stage = 0; stage < 6; stage++) {
      const loaded = JSON.parse(JSON.stringify(state)) as KqGameState;
      state = play(play(play(loaded, "roll", () => stage < 4 ? 4 : 2), "resolve"), "next");
    }
    return state;
  }
  const old = finish({ ...initial, competitionScoringVersion: undefined });
  expect(old.traits).toContain("Arômes dissipés");
  expect(competitionResult(old)).toMatchObject({ stats: { aroma: 86 }, score: 7.8 });
  const corrected = finish(initial);
  expect(competitionResult(corrected)).toMatchObject({ stats: { aroma: 82 }, score: 7.7 });
  expect(competitionResult({ ...corrected, traits: ["Aromas lost"] })).toEqual(competitionResult(corrected));
  const history = corrected.history.map((entry, i) => i === 5 ? { ...entry, outcome: "success" as const, trait: "Conservés" } : entry);
  const witness = { ...corrected, history, traits: ["Conservés"] };
  const preserved = { ...witness, situationCodes: [...witness.situationCodes.slice(0, 5), "SIT-006"] };
  expect(competitionResult(preserved)!.stats.aroma - competitionResult(witness)!.stats.aroma).toBe(4);
});

it.each([
  ["2026-01-07T19:59:59Z", "2025-12-31"], ["2026-01-07T20:00:00Z", "2026-01-01"],
  ["2026-03-29T18:59:59Z", "2026-03-22"], ["2026-03-29T19:00:00Z", "2026-03-23"],
  ["2026-10-25T19:59:59Z", "2026-10-18"], ["2026-10-25T20:00:00Z", "2026-10-19"],
])("prend sept dates civiles closes à %s", (at, rankingFrom) => {
  expect(competitionClock(new Date(at)).rankingFrom).toBe(rankingFrom);
});
