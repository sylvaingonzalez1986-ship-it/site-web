import {describe,expect,it} from "vitest";
import {getKqNutritionForecast} from "./kq-bed-nutrition-forecast";
import {kqZoneLiquidAdvice} from "./kq-bed-liquid-advice";
import {KQ_FAST_GAME_DAY_MS} from "./kanab-quest-game-clock";
import {KQ_CULTURE_EVENTS,type KqCultureCycle} from "./kanab-quest-culture-cycle";
import type {KqLivingBed} from "./kq-medium-recipes";
import type {KqWarehouseCareNeed} from "./kanab-quest-warehouse-care";

const start=Date.parse("2026-12-01T10:00:00Z");
const instant=(d:number)=>start+d*KQ_FAST_GAME_DAY_MS;
const iso=(d:number)=>new Date(instant(d)).toISOString();
const zero={n:0,p:0,k:0,mg:0};
const cycle:KqCultureCycle={
 version:1,profileVersion:2,plantedAt:iso(0),spedUpAt:iso(0),stage:"flowering",
 rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,
 events:KQ_CULTURE_EVENTS.map((kind,i)=>({
  kind,id:kind,opensAt:iso([7,21,44,73,94][i]),closesAt:iso([14,30,51,80,100][i]),
  status:i<2?"resolved":i===2?"available":"upcoming",
  ...(i===2?{openedAt:iso(44),rootNitrogen:{at:iso(44),surfaceTaken:0,credited:0,demand:8,availableBefore:10,
    taken:8,remaining:2,shortStreak:0,deficiencyActive:false,status:"covered" as const}}:{}),
 })),
};
const bed:KqLivingBed={
 area:1,volumeMl:250000,revision:1,cycles:1,covered:false,springtails:false,careDue:false,feedReadyAt:null,reserve:3,
 resources:{version:1,projected:true,legacy:false,opening:{n:18,p:9,k:15,mg:6},available:{n:2,p:0,k:4,mg:0},
  slow:zero,inputs:zero,plant:{n:16,p:9,k:11,mg:6},exports:zero,observed:{p:0,k:0},nextStep:2,
  mycoTakenP:0,savedN:0,surfaceTakenN:0,compostSteps:0},
};
describe("Prévision de Nutrition",()=>{
 it("distingue le bilan de J44 et les manques à J73 sans modifier la culture",()=>{
  const before=JSON.stringify({bed,cycle});
  expect(getKqNutritionForecast(bed,cycle,instant(44))).toMatchObject({
   state:"next",days:29,day:73,sampledDay:44,name:"Maturation",stock:{n:2,p:0,k:4,mg:0},
   demand:{n:7,p:4,k:6,mg:2},gap:{n:5,p:4,k:2,mg:2},
  });
  expect(JSON.stringify({bed,cycle})).toBe(before);
 });
 it("compte une fois le compost à temps et jamais les livraisons futures après échéance",()=>{
  for(const ms of [-1000,0,1000]){
   const feedReadyAt=new Date(instant(73)+ms).toISOString();
   expect(getKqNutritionForecast({...bed,feedCredit:2,feedReadyAt},cycle,instant(44)))
    .toMatchObject(ms<=0?{compost:"due",incoming:{n:12,p:6,k:10,mg:4},gap:zero}:{compost:"late",incoming:null,gap:{n:5}});
  }
  expect(getKqNutritionForecast({...bed,feedCredit:2,feedReadyAt:iso(44)},cycle,instant(44))).toMatchObject({incoming:null});
  expect(getKqNutritionForecast({...bed,feedCredit:1,feedReadyAt:iso(46)},cycle,instant(44))).toMatchObject({incoming:null});
 });
 it("tient compte du feuillage et de l’azote encore présent en surface",()=>{
  const nitrogen={available:4,released:6,absorbed:2,threshold:12,lastSaved:false,tracking:true};
  const observation={cycle,at:iso(44),runId:"A",nextDemandPermille:750};
  expect(getKqNutritionForecast({...bed,nitrogen,cultureObservation:observation},cycle,instant(44))).toMatchObject({
    demand:{n:5,p:3,k:5,mg:2},stock:{n:6,p:0,k:4,mg:0},gap:{n:0,p:3,k:1,mg:2},simulated:true,
  });
 });
 it("n’invente aucun manque sans stock projeté ou après une échéance en attente",()=>{
  expect(getKqNutritionForecast({...bed,resources:undefined},cycle,instant(45))).toMatchObject({stock:null,gap:null});
  expect(getKqNutritionForecast({...bed,resources:{...bed.resources!,projected:undefined}},cycle,instant(45))).toMatchObject({stock:null,gap:null});
  expect(getKqNutritionForecast(bed,cycle,instant(74))?.state).toBe("pending");
  expect(getKqNutritionForecast(bed,{...cycle,rootMgVersion:undefined},instant(45))).toBeNull();
  expect(getKqNutritionForecast(bed,cycle)).toBeNull();
 });
 it("arrête les suggestions et les promesses de bilan après le dernier prélèvement",()=>{
  const last:KqCultureCycle={...cycle,stage:"maturation",events:cycle.events.map((e,i)=>
   i===3?{...e,status:"available",rootNitrogen:{...cycle.events[2].rootNitrogen!,at:iso(73),status:"deficient",taken:0}}:e)};
  expect(getKqNutritionForecast(bed,last,instant(74))?.state).toBe("finished");
  for(const nutritionStatus of ["due","recent"]){
   expect(kqZoneLiquidAdvice(last,{nutritionStatus} as KqWarehouseCareNeed)).toMatchObject({
    awaitingNutrition:false,actionable:false,finished:true,label:"Pour le cycle suivant",
   });
  }
 });
});
