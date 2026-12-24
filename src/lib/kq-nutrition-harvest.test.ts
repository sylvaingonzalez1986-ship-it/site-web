import {describe,expect,it} from "vitest";
import {getKqBuddieCultivationProfile} from "./kanab-quest-buddie-cultivation";
import {createKqCultureCycle,isKqCultureCycle} from "./kanab-quest-culture-cycle";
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

describe("carences graduées des nouveaux semis",()=>{
 const v2={...model,rootHarvestVersion:2 as const};
 it("relit le contrat du semis sans convertir les sauvegardes",()=>{
  expect(isKqCultureCycle(JSON.parse(JSON.stringify(v2)))).toBe(true);
  expect(isKqCultureCycle(model)).toBe(true);
  expect(isKqCultureCycle({...v2,rootHarvestVersion:3})).toBe(false);
  expect(isKqCultureCycle({...v2,rootNitrogenVersion:undefined})).toBe(false);
  expect(getKqNutritionHarvest({...model,events:signatures}).lossPercent).toBe(2);
  expect(getKqNutritionHarvest({...v2,events:signatures}).lossPercent).toBe(1.5);
 });
 function single(taken:number,accessLimit?:number){
  const n={...reading,taken,availableBefore:taken,accessLimit};
  const events=base.events.map((e,i)=>i===1?{...e,openedAt:e.opensAt,rootNitrogen:n}:e);
  return getKqNutritionHarvest({...v2,events});
 }
 it("mesure les quantités manquantes et exclut la fraction inaccessible",()=>{
  expect(single(0).lossPercent).toBe(0.5);
  expect(single(3).lossPercent).toBe(0.3);
  expect(single(5).lossPercent).toBe(0.1);
  expect(single(2,3).lossPercent).toBe(0.1);
  expect(getKqNutritionHarvest({...v2,events:signatures})).toEqual({stages:1,lossPercent:1.5});
 });
 it("totalise les fractions avant l’arrondi, sans compter le stade récolte",()=>{
  const events=base.events.map(e=>({...e,openedAt:e.opensAt,rootNitrogen:{...reading,taken:5,availableBefore:5}}));
  expect(getKqNutritionHarvest({...v2,events})).toEqual({stages:4,lossPercent:0.3});
  expect(getKqNutritionHarvest({...v2,events:events.map(e=>({...e,openedAt:undefined}))})).toEqual({stages:0,lossPercent:0});
 });
 it("respecte les deux plafonds et le poids déjà mis en stock",()=>{
  const mineral={...reading,observedReturn:0};
  const events=base.events.map(e=>({...e,openedAt:e.opensAt,rootNitrogen:reading,rootPK:{p:mineral,k:mineral},rootMg:mineral}));
  const cycle={...v2,events};
  expect(getKqNutritionHarvest(cycle)).toEqual({stages:4,lossPercent:4});
  const layout=createKqWarehouseStarter();
  const zone={...layout.zones[0],active:true};
  const warehouse=getKqWarehouseRunSnapshot({...layout,zones:[zone]},0,zone.id);
  const state=startKqGame(442,{warehouse,cultivationProfile:profile,varietyCode:"HH2026-002",cultureCycle:cycle});
  const limited={...state,care:{...state.care!,yieldLossPercent:39}};
  expect(getKqHarvestBreakdown(limited).nutritionLossPercent).toBe(1);
  expect(getKqHarvestBreakdown({...state,phase:"complete",harvestGrams:127.5}).finalHarvestGrams).toBe(127.5);
 });
});
