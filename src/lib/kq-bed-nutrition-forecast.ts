import {getKqCultureAgeDays,getKqCultureEventWindow,type KqCultureCycle} from "./kanab-quest-culture-cycle";
import {KQ_LEGACY_GAME_DAY_MS,kqGameElapsedMs} from "./kanab-quest-game-clock";
import {getKqBedNitrogenReading} from "./kq-bed-nitrogen-reading";
import {isKqBedResources,type ResourcePoints} from "./kq-bed-resources";
import type {KqLivingBed} from "./kq-medium-recipes";

// Same integer demand as the N / PK / Mg checkpoints and kq_plant_root_stage_demand.
const schedule=[
 {name:"Installation",n:2,p:1,k:1,mg:1},
 {name:"Croissance",n:6,p:3,k:4,mg:2},
 {name:"Transition florale",n:8,p:5,k:6,mg:3},
 {name:"Maturation",n:7,p:4,k:6,mg:2},
] as const;
const points=(f:(key:keyof ResourcePoints)=>number):ResourcePoints=>({n:f("n"),p:f("p"),k:f("k"),mg:f("mg")});

export function hasKqFinalNutritionReading(cycle?:KqCultureCycle){
 if(!cycle)return false;
 const last=cycle.events.find(e=>e.kind==="maturation");
 return !!cycle.harvestedAt||cycle.stage==="harvest"||!!last&&(!!last.rootNitrogen||last.status==="available"||last.status==="resolved"||last.status==="expired");
}

/** The server's projected balance includes delivered liquids and returned P/K.
 * Count available surface N independently. Only a dated compost credit can
 * safely be added before the next checkpoint. Never count future cover twice. */
export function getKqNutritionForecast(bed:KqLivingBed,cycle?:KqCultureCycle,now?:number){
 if(!cycle||cycle.rootNitrogenVersion!==1||cycle.rootPKVersion!==1||cycle.rootMgVersion!==1||
    cycle.migratedAt||cycle.legacyStartedAt||cycle.events.length!==5)return null;
 if(hasKqFinalNutritionReading(cycle))return {state:"finished" as const,days:null};
 const i=cycle.events.findIndex(e=>e.status==="upcoming");
 const base=schedule[i];
 if(!base||now===undefined||!Number.isFinite(now))return null;
 const {opensAt}=getKqCultureEventWindow(cycle,i);
 if(!Number.isFinite(opensAt)||!Number.isFinite(Date.parse(cycle.plantedAt)))return null;
 // An unfinished die can delay the accelerated calendar. Never forecast from
 // a balance taken after the opening of a deferred reading.
 if(opensAt<=now)return {state:"pending" as const,days:undefined};
 const cutover=cycle.spedUpAt?Date.parse(cycle.spedUpAt):undefined;
 const days=kqGameElapsedMs(now,opensAt,cutover)/KQ_LEGACY_GAME_DAY_MS;
 const day=getKqCultureAgeDays(cycle,opensAt);
 const previous=cycle.events[i-1];
 const at=Date.parse(previous?.rootNitrogen?.at??"");
 const sampledDay=Number.isFinite(at)?getKqCultureAgeDays(cycle,at):null;
 const delayed=!!cycle.spedUpAt&&previous?.status==="available";
 const projected=bed.cultureObservation?.cycle===cycle?bed.cultureObservation.nextDemandPermille:undefined;
 const coefficient=projected??previous?.rootDemandPermille??1000;
 const demand=points(k=>Math.max(1,Math.round(base[k]*coefficient/1000)));
 const r=bed.resources;
 const surface=i===0||previous?.rootNitrogen?.surfaceTaken!==undefined
   ?getKqBedNitrogenReading(bed.nitrogen)?.available:undefined;
 const stock=isKqBedResources(r)&&r.projected?points(k=>r.available[k]+(k==="n"?surface??0:0)):null;
 const ready=Date.parse(bed.feedReadyAt??"");
 const compost=bed.feedCredit===2&&Number.isFinite(ready)&&ready>now
    ?ready<=opensAt?"due":"late":null;
 const incoming=compost==="due"?{n:12,p:6,k:10,mg:4}:null;
 const gap=stock?points(k=>Math.max(0,demand[k]-stock[k]-(incoming?.[k]??0))):null;
 const living=bed.companions?.some(c=>c.container==="bed");
 const releasing=!!(bed.topdress&&bed.topdress.layer.decomposedPercent<100||
   bed.mulchNutrients?.layer&&bed.mulchNutrients.layer.decomposedPercent<100);
 return {state:"next" as const,days,day,opensAt,delayed,name:base.name,sampledDay,
  demand,stock,gap,surface,compost,incoming,living,releasing,coefficient,
  simulated:projected!==undefined};
}
export type KqNutritionForecast=ReturnType<typeof getKqNutritionForecast>;
