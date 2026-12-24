import {hasKqFinalNutritionReading} from "./kq-bed-nutrition-forecast";
import {getKqDialReadings,type KqDialReadings} from "./kq-bed-nutrient-dial";
import type {KqCultureCycle} from "./kanab-quest-culture-cycle";
import type {KqWarehouseCareNeed,KqWarehouseNutritionCode} from "./kanab-quest-warehouse-care";

const recipes={n:"WAREHOUSE-NUTRITION-BASE",mg:"WAREHOUSE-NUTRITION-SUPPLEMENT"} as const satisfies Record<string,KqWarehouseNutritionCode>;
type Evidence={finished?:boolean;accessKnown?:boolean;waterBlocked?:boolean;lastNutritionAt?:string|null;pending?:boolean};
type Advice={label:string;correction?:KqWarehouseNutritionCode;both?:true};

// "due" is a permission after a cooldown. Only current root evidence can
// suggest a correction. No automatic order or dose is inferred from this.
export function kqLiquidAdvice(readings:KqDialReadings,evidence:Evidence={}):Advice{
 if(evidence.finished)return {label:"Pour le cycle suivant"};
 if(evidence.pending)return {label:"Attendre le bilan"};
 if(evidence.waterBlocked||!evidence.accessKnown&&Object.values(readings).some(r=>r?.status==="access-limited"))return {label:"Eau et air d’abord"};
 const {n,mg}=readings;
 const last=Date.parse(evidence.lastNutritionAt??"");
 const deficits=(["n","mg"] as const).filter(key=>{
  const r=readings[key];
  return r?.status==="deficient"&&r.taken<r.demand&&!(last>=Date.parse(r.at));
 });
 if(evidence.accessKnown&&Object.values(readings).some(r=>r?.status==="access-limited")&&!deficits.length)
  return {label:"Accès rétabli"};
 if(deficits.length===2)return {label:"Manques · N et Mg",both:true};
 if(deficits.length===1)return {label:deficits[0]==="n"?"Manque d’azote":"Manque de Mg",correction:recipes[deficits[0]]};
 if([n,mg].some(r=>r&&last>=Date.parse(r.at)))return {label:"Attendre le bilan"};
 if(n?.status==="short"||mg?.status==="short")return {label:"À surveiller"};
 if(!n&&!mg)return {label:"À examiner"};
 return {label:n&&mg?"N et Mg couverts":"Bilan partiel"};
}

export function kqZoneLiquidAdvice(cycle:KqCultureCycle|undefined,need:KqWarehouseCareNeed|undefined,lastNutritionAt?:string|null){
 const readings=getKqDialReadings(cycle,true);
 const finished=hasKqFinalNutritionReading(cycle);
 const advice=kqLiquidAdvice(readings,{finished,
   lastNutritionAt,waterBlocked:need?.status==="care"||need?.status==="excess",
   pending:!!need?.pending||need?.nutritionStatus==="recent",
 });
 const actionable=need?.nutritionStatus==="due"&&!!(advice.correction||advice.both);
 // A real shortfall is still an observation when an irrigation order makes
 // liquid nutrition unavailable. It is not permission to order another dose.
 const measured=kqLiquidAdvice({
   n:readings.n?.status==="deficient"?readings.n:undefined,
   mg:readings.mg?.status==="deficient"?readings.mg:undefined,
 },{lastNutritionAt});
 const observedLabel=!finished&&(measured.correction||measured.both) ? measured.label : undefined;
 const delivered=Date.parse(lastNutritionAt??"");
 const reportedAfterDelivery=[readings.n,readings.mg].some(reading=>reading&&Date.parse(reading.at)>delivered);
 const awaitingNutrition=!finished&&(measured.label==="Attendre le bilan"
   ||(need?.nutritionStatus==="recent"&&!reportedAfterDelivery));
 return {...advice,actionable,observedLabel,awaitingNutrition,finished};
}
