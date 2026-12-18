import {describe,expect,it} from "vitest";
import {getKqBuddieCultivationProfile} from "./kanab-quest-buddie-cultivation";
import {createKqCultureCycle} from "./kanab-quest-culture-cycle";
import {getKqNutritionHarvest} from "./kq-nutrition-harvest";
import {getKqHarvestBreakdown,startKqGame} from "./kanab-quest-game";
import {createKqWarehouseStarter,getKqWarehouseRunSnapshot} from "./kanab-quest-warehouse";

const iso="2026-01-01T00:00:00.000Z";
const profile=getKqBuddieCultivationProfile("HH2026-002",2);
const base=createKqCultureCycle({profile,businessStartedAt:iso,plantedAt:Date.parse(iso)});
const reading={at:iso,demand:6,availableBefore:0,credited:0,taken:0,remaining:0,shortStreak:2,deficiencyActive:true,status:"deficient" as const};
const model={...base,rootNitrogenVersion:1 as const,rootHarvestVersion:1 as const};
const signatures=model.events.map((e,i)=>({
 ...e,openedAt:e.opensAt,
 ...(i===1?{rootNitrogen:reading,rootPK:{p:{...reading,observedReturn:0},k:{...reading,observedReturn:0}}}:{}),
 ...(i===2?{rootNitrogen:{...reading,status:"access-limited" as const,shortStreak:0}}:{}),
 ...(i===3?{rootNitrogen:{...reading,status:"recovering" as const,shortStreak:0,deficiencyActive:false,taken:6,availableBefore:6}}:{}),
}));

describe("récolte liée à une carence confirmée (jeu)",()=>{
 it("ne multiplie jamais les pertes du même stade et ne sanctionne pas à nouveau l’eau",()=>{
  expect(getKqNutritionHarvest({...model,events:signatures})).toEqual({stages:1,lossPercent:2});
 });
 it("plafonne les stades confirmés sans bonus de rattrapage",()=>{
  const events=signatures.map(e=>({...e,rootNitrogen:reading}));
  expect(getKqNutritionHarvest({...model,events})).toEqual({stages:4,lossPercent:4});
  expect(getKqNutritionHarvest({...model,rootHarvestVersion:undefined,events})).toEqual({stages:0,lossPercent:0});
 });
 it("respecte le plafond de santé et les récoltes déjà enregistrées",()=>{
  const layout=createKqWarehouseStarter();
  const zone={...layout.zones[0],active:true};
  const warehouse=getKqWarehouseRunSnapshot({...layout,zones:[zone]},0,zone.id);
  const state=startKqGame(442,{warehouse,cultivationProfile:profile,varietyCode:"HH2026-002",
   cultureCycle:{...model,events:signatures}});
  expect(getKqHarvestBreakdown(state).nutritionLossPercent).toBe(2);
  const saturated={...state,care:{...state.care!,yieldLossPercent:40}};
  expect(getKqHarvestBreakdown(saturated).nutritionLossPercent).toBeUndefined();
  expect(getKqHarvestBreakdown({...state,phase:"complete",harvestGrams:127.5}).finalHarvestGrams).toBe(127.5);
 });
});
