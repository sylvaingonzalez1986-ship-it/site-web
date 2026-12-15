import { expect, test } from "vitest";
import { competitionResult, competitionSituation, startCompetition } from "./kq-competition-engine";
import { advanceKqStage, getKqStageTarget, playKqCard, previewKqResolution, resolveKqStage, rollKqDice } from "./kanab-quest-game";

const scenario = (stage: number, situation: string, cards: string[]) => {
  const state = startCompetition(18, "HH2026-001", cards, "");
  const situationCodes = [...state.situationCodes];
  situationCodes[stage] = situation;
  return { ...state, stageIndex: stage, situationCodes, xp: 20 };
};

test("L’illustration d’origine appartient à la situation active, le verdict ne paraît qu’après validation", () => {
  const turn = scenario(0, "SIT-007", []);
  const scene = competitionSituation(turn)!;
  expect(scene).toMatchObject({code:"SIT-007",artwork:{src:expect.stringMatching(/nuit-fraiche/)},target:2});
  expect(scene).not.toHaveProperty("verdict");
  expect(Object.keys(scene).sort()).toEqual(["artwork","code","name","story","target"]);
  expect(competitionSituation(resolveKqStage(rollKqDice(turn, () => 6)))?.verdict?.artwork.src).toContain("germination-critical");
});

test("Réserve d’eau : sa pression peut neutraliser le passage en réussite sur le même lancer", () => {
  const setup = scenario(1, "SIT-008", ["BOTTE-024"]);
  const low = { ...setup, phase:"rolled" as const, dice:[1,4,2] as [number,number,number], pressure:1 };
  const raised = { ...low, pressure:2 };
  expect(getKqStageTarget(raised)).toBe(2);
  const safer = playKqCard(low,"BOTTE-024");
  const risky = playKqCard(raised,"BOTTE-024");
  expect(risky.dice).toEqual([4,4,2]);
  expect(risky.pressure).toBe(3);
  expect(previewKqResolution(safer)).toMatchObject({outcome:"success",target:2});
  expect(previewKqResolution(risky)).toMatchObject({outcome:"fragile",target:3});
});

test("À score identique, la Maîtrise ajoute deux points pour une carte simplement jouée", () => {
  let state = scenario(0,"SIT-007",["BOTTE-034"]);
  for (let i=0;i<6;i++) state = advanceKqStage(resolveKqStage(rollKqDice(state,()=>4)));
  expect(state.phase).toBe("complete");
  const base = competitionResult(state)!;
  const noRealEffect = competitionResult({...state,usedCards:["BOTTE-034"],harvestLossPercent:20})!;
  expect(noRealEffect.stats.mastery - base.stats.mastery).toBe(2);
  expect({...noRealEffect.stats,mastery:base.stats.mastery}).toEqual(base.stats);
});

test("Le voile d’ombrage coûte des XP et monte la pression même sans danger à corriger", () => {
  const state = scenario(3,"SIT-045",["BOTTE-013"]);
  const played = playKqCard(state,"BOTTE-013");
  expect(played).toMatchObject({xp:state.xp-1,pressure:state.pressure+1});
  expect(rollKqDice(played,()=>2).dice).toEqual([2,2,2]);
});
