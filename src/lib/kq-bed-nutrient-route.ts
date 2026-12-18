import type {KqMulchNutrients} from "./kq-bed-mulch";

export type KqBedDetritivore={id:string;kind:"woodlice"|"worms"};
export type KqBedNutrientReading={
 at:number;
 crop:string|null;
 cover:string|null;
 released:KqMulchNutrients|null;
 topdress?:{id:string;released:KqMulchNutrients;decayed:number};
 decayed?:number;
 detritivores?:readonly KqBedDetritivore[];
 uptake:{at:number;points:number}|null;
};
const keys=["n","p","k"] as const;
const points=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
export function getKqBedNutrientRoute(before:KqBedNutrientReading|undefined,after:KqBedNutrientReading|undefined){
 if(!before||!after||!Number.isFinite(before.at)||!Number.isFinite(after.at)||before.at<=0||after.at<=before.at||before.crop!==after.crop)return null;
 const delta=(old:KqMulchNutrients|null|undefined,next:KqMulchNutrients|null|undefined)=>{
  if(!old||!next||!keys.every(k=>points(old[k])&&points(next[k])&&next[k]>=old[k]))return null;
  const result={n:next.n-old.n,p:next.p-old.p,k:next.k-old.k};
  return keys.some(k=>result[k]>0)?result:null;
 };
 const released=before.cover&&before.cover===after.cover?delta(before.released,after.released):null;
 const extra=after.topdress&&before.topdress?.id===after.topdress.id?delta(before.topdress.released,after.topdress.released):null;
 const uptake=after.uptake;
 const absorbed=after.crop&&uptake&&points(uptake.points)&&uptake.points>0&&uptake.at>before.at&&uptake.at<=after.at
   &&(!before.uptake||uptake.at>before.uptake.at) ? uptake.points:0;
 const release=extra?{n:(released?.n??0)+extra.n,p:(released?.p??0)+extra.p,k:(released?.k??0)+extra.k}:released;
 const matter=before.cover&&before.cover===after.cover&&points(before.decayed)&&points(after.decayed)
   &&after.decayed>before.decayed&&after.decayed<=100&&Array.isArray(after.detritivores)
   ? after.detritivores.filter((actor):actor is KqBedDetritivore=>!!actor&&typeof actor.id==="string"
       &&(actor.kind==="woodlice"?/^woodlice:\d+$/.test(actor.id):actor.kind==="worms"&&/^epigeic:\d+$/.test(actor.id))).slice(0,6):[];
 return release||absorbed||matter.length?{release,absorbed,...(extra?{includesTopdress:true as const}:{}),...(matter.length?{matter}:{})}:null;
}
export type KqBedNutrientRoute=NonNullable<ReturnType<typeof getKqBedNutrientRoute>>;


export const KQ_BED_FLOW_PHASE_MS=2450;
export type KqBedNutrientPhase="matter"|"release"|"absorb";
export function kqBedFlowPhases(route:KqBedNutrientRoute):KqBedNutrientPhase[]{
 return [...(route.matter?["matter" as const]:[]),...(route.release?["release" as const]:[]),...(route.absorbed?["absorb" as const]:[])];
}
