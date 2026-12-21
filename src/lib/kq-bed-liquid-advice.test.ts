import {describe,it,expect} from "vitest";
import {kqLiquidAdvice,kqZoneLiquidAdvice} from "./kq-bed-liquid-advice";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";
import type {KqWarehouseCareNeed} from "./kanab-quest-warehouse-care";
import type {KqRootNitrogen} from "./kq-root-nitrogen";
const reading=(status:KqRootNitrogen["status"])=>({status,at:"2026-12-19T13:00:00Z",demand:6,taken:status==="covered"?6:3} as KqRootNitrogen);
const due={status:"good",nutritionStatus:"due"} as KqWarehouseCareNeed;
const deficit=reading("deficient");
const cycle={stage:"growth",events:[{kind:"growth",rootNitrogen:deficit}]} as unknown as KqCultureCycle;
describe("Conseils d’apport dans Mon bac",()=>{
 it("ne confond pas le délai entre deux commandes avec un besoin",()=>{
  expect(kqZoneLiquidAdvice(undefined,due).actionable).toBe(false);
  expect(kqZoneLiquidAdvice({...cycle,stage:"flowering"},due).actionable).toBe(false);
  for(const status of ["covered","recovering","short"] as const){
   const r=reading(status);
   expect(kqLiquidAdvice({n:r,mg:r,p:deficit,k:deficit}).correction).toBeUndefined();
  }
 });
 it("distingue azote, magnésium et manque simultané sans choisir un flacon arbitraire",()=>{
  expect(kqZoneLiquidAdvice(cycle,due)).toMatchObject({actionable:true,correction:"WAREHOUSE-NUTRITION-BASE"});
  expect(kqLiquidAdvice({mg:deficit}).correction).toBe("WAREHOUSE-NUTRITION-SUPPLEMENT");
  expect(kqLiquidAdvice({mg:deficit,n:deficit})).toEqual({both:true,label:"Manques · N et Mg"});
 });
 it("donne priorité à l’eau, à l’air et à l’effet encore attendu",()=>{
  for(const status of ["excess","care"] as const)expect(kqZoneLiquidAdvice(cycle,{...due,status}).actionable).toBe(false);
  expect(kqLiquidAdvice({mg:deficit,n:reading("access-limited")}).correction).toBeUndefined();
  const mixed={...cycle,events:[{kind:"growth",rootNitrogen:reading("access-limited"),rootMg:deficit}]} as unknown as KqCultureCycle;
  expect(kqZoneLiquidAdvice(mixed,due)).toMatchObject({actionable:false, observedLabel:"Manque de Mg"});
  expect(kqZoneLiquidAdvice(cycle,{...due,nutritionStatus:"recent"},"2026-12-19T12:00:00Z"))
    .toMatchObject({actionable:false, observedLabel:"Manque d’azote", awaitingNutrition:false});
  expect(kqZoneLiquidAdvice(cycle,{...due,nutritionStatus:"recent"}).actionable).toBe(false);
  expect(kqZoneLiquidAdvice(cycle,due,"2026-12-19T14:00:00Z").actionable).toBe(false);
  expect(kqZoneLiquidAdvice(cycle,due,"2026-12-19T12:00:00Z").actionable).toBe(true);
 });
});
