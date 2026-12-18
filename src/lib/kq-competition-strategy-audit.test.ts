import { expect, test } from "vitest";
import { competitionResult, competitionSituation, startCompetition, stepCompetition } from "./kq-competition-engine";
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

test("aperçu après stabilisation, carte, protection et pression, sans révéler le prochain jet", () => {
  const setup = { ...scenario(1, "SIT-008", ["BOTTE-024"]), pressure: 3 };
  expect(competitionSituation(setup)).toMatchObject({ target: 3 });
  const stable = stepCompetition(setup, { action: "stabilize", attemptId: "a", key: "k", revision: 0 });
  expect(competitionSituation(stable)?.target).toBe(2);
  expect(competitionSituation(stable)).not.toHaveProperty("preview");
  const rolled = { ...stable, phase: "rolled" as const, dice: [4, 4, 1] as [number, number, number] };
  expect(competitionSituation(rolled)?.preview).toMatchObject({ target: 2, total: 2, dangers: 1, outcome: "fragile" });
  expect(competitionSituation({ ...rolled, cancelledDangers: 1 })?.preview).toMatchObject({ dangers: 0, outcome: "success" });
  const reacted = playKqCard({ ...rolled, dice: [1, 4, 2] }, "BOTTE-024");
  expect(competitionSituation(reacted)?.preview).toMatchObject({ target: 3, total: 2, dangers: 0, outcome: "fragile" });
  expect(resolveKqStage(reacted).lastOutcome).toBe(competitionSituation(reacted)?.preview?.outcome);
});

test("distingue la protection réellement déclenchée, la réussite sans aide et le vol simulé", () => {
  const setup = scenario(4, "SIT-027", ["BOTTE-034"]);
  const guard = playKqCard(setup, "BOTTE-034");
  const protectedRun = resolveKqStage(rollKqDice(guard, () => 2));
  expect(protectedRun.history[0]).toMatchObject({ trait: "Tentative de vol évitée", harvestLossPercent: 0, outcome: "failure" });
  expect(protectedRun.effectNotices?.join(" ")).toContain("évité une perte simulée de 35 %");
  const safe = resolveKqStage(rollKqDice(guard, () => 4));
  expect(safe.history[0]).toMatchObject({ trait: "Voleur repoussé", harvestLossPercent: 0 });
  expect(safe.effectNotices?.join(" ")).toContain("pas eu à intervenir");
  const loss = resolveKqStage(rollKqDice(setup, () => 2));
  expect(loss.history[0]).toMatchObject({ trait: "Production dérobée", harvestLossPercent: 35 });
  expect(loss.effectNotices?.join(" ")).toContain("Vol simulé de 35 %");
});
