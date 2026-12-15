import { expect, test } from "vitest";
import { assessFarmStage } from "./kq-farm-stage-assessment";

test("le suivi lit les observations, sans tirage ni bonus critique automatique", () => {
  const healthy = { vitality:85, waterPercent:55, appliedYieldLossPercent:0 };
  expect(assessFarmStage(healthy)).toEqual(assessFarmStage(healthy));
  expect(assessFarmStage(healthy)).toMatchObject({outcome:"success",factors:[]});
  expect(assessFarmStage({...healthy,waterPercent:11})).toMatchObject({outcome:"fragile",factors:["water-low"]});
  expect(assessFarmStage({...healthy,waterPercent:95})).toMatchObject({outcome:"fragile",factors:["water-excess"]});
  expect(assessFarmStage({...healthy,vitality:22})).toMatchObject({outcome:"failure",factors:["vitality-low"]});
});
test("inconnu n’est pas nul, une récupération n’annule pas les dommages mesurés", () => {
  expect(assessFarmStage({vitality:null,waterPercent:100,appliedYieldLossPercent:null})).toMatchObject({outcome:null,factors:["water-excess"]});
  expect(assessFarmStage({vitality:85,waterPercent:60,appliedYieldLossPercent:12})).toMatchObject({outcome:"success",factors:["damage-recorded"],measurement:{appliedYieldLossPercent:12}});
});

test("résoudre conserve le relevé, ne génère ni dé ni incident historique", async () => {
  const {startKqGame,resolveKqStage} = await import("./kanab-quest-game");
  const {encodeKqSave,parseKqGameSave} = await import("./kanab-quest-persistence");
  const initial = {...startKqGame(14),phase:"rolled" as const,dice:null,bonusDie:null,farmObservationVersion:1 as const};
  const observation = assessFarmStage({vitality:80,waterPercent:60,appliedYieldLossPercent:12});
  const end = resolveKqStage(initial, undefined, {observation});
  expect(end.phase).toBe("resolved");
  expect(end.history[0]).toMatchObject({dice:null,observation,situation:"Observation de la culture",outcome:"success"});
  expect(parseKqGameSave(encodeKqSave(end))?.history[0]?.observation).toEqual(observation);
  const unknown = resolveKqStage(initial,undefined,{observation:assessFarmStage({vitality:null,waterPercent:null,appliedYieldLossPercent:null})});
  expect(unknown.phase).toBe("resolved");
  expect(unknown.quality).toBe(initial.quality);
  expect(unknown.xp).toBe(initial.xp);
  expect(unknown.history[0]).toMatchObject({dice:null,expired:true,trait:"Non noté"});
});
