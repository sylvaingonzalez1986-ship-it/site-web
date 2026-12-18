import {describe,expect,it} from "vitest";
import {initialLightTrial,observeTrialLight,removeTrialLeaf,trialLightReading,trialArtTargets} from "./kq-bed-light-trial";
import {EMPTY_KQ_BED_TRAINING} from "./kq-bed-training";
describe("2D light witness",()=>{
 it("a leaf unrelated to the shade cannot increase light or growth",()=>{
  const state=removeTrialLeaf(initialLightTrial,"outer");
  expect(trialLightReading(state)).toEqual({newLight:false,extent:0});
  expect(observeTrialLight(state)).toBe(state);
 });
 it("light changes immediately, the existing tiny shoot only later",()=>{
  const state=removeTrialLeaf(initialLightTrial,"cover");
  expect(trialLightReading(state)).toEqual({newLight:true,extent:0});
  expect(removeTrialLeaf(state,"cover")).toBe(state);
  const a=observeTrialLight(state),b=observeTrialLight(a);
  expect(trialLightReading(a).extent).toBeGreaterThan(0);
  expect(trialLightReading(b).extent).toBeGreaterThan(trialLightReading(a).extent);
  expect(observeTrialLight(b)).toBe(b);
  expect(trialArtTargets(EMPTY_KQ_BED_TRAINING,state).map(x=>x.id)).toEqual(["outer","apex"]);
 });
});
