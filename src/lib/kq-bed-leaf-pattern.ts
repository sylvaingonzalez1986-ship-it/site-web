import {getKqDialReadings} from "./kq-bed-nutrient-dial";
import {getKqNutritionHarvest} from "./kq-nutrition-harvest";
import type {KqRootNitrogen} from "./kq-root-nitrogen";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";

// Paint weights, never game scores. No marks for an unconfirmed shortfall,
// missing data, or limited access by itself. A prior active flag survives a block.
function mark(r?:KqRootNitrogen) {
 if(!r)return 0;
 if(r.deficiencyActive)return 1;
 return r.status==="recovering"?.32:0;
}
export function kqBedLeafPattern(cycle:KqCultureCycle|undefined,running:boolean) {
 const d=getKqDialReadings(cycle,running);
 return {late:running&&(cycle?.stage==="maturation"||cycle?.stage==="harvest"),n:mark(d.n),p:mark(d.p),k:mark(d.k),mg:mark(d.mg),
  // Only past and current eligible events. Never add a second harvest deduction.
  nutritionLoss:running?getKqNutritionHarvest(cycle).lossPercent:0};
}
export type KqLeafPattern=ReturnType<typeof kqBedLeafPattern>;

// Qualify a confirmed flag only. A blocked reading keeps its separate label.
export function kqBedLeafCaption(cycle:KqCultureCycle|undefined,running:boolean,fallback:string|null){
 const d=getKqDialReadings(cycle,running);
 if(Object.values(d).some(r=>r?.status==="access-limited"))return fallback;
 const signs=[d.n?.deficiencyActive&&"N · feuilles basses jaunes",
  d.p?.deficiencyActive&&"P · taches brunes",d.k?.deficiencyActive&&"K · bords brunis",
  d.mg?.deficiencyActive&&"Mg · zones pâles entre les nervures"].filter(Boolean);
 if(!signs.length)return fallback;
 return "Carence simulée · "+signs.join(" / ");
}
