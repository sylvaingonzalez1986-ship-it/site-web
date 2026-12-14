import {KQ_MULCH_LABELS,type KqMulchCode} from "./kq-bed-mulch";
import {formatKqBedWaterIndex} from "./kq-bed-water-reading";
import type {KqBedTimeline,KqBedTimelineCheckpoint,KqBedTimelineEvent} from "./kq-medium-recipes";

const dateFormat=new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"});
const knownKind=new Set(["mulch","remove","water","sow","close","introduce","relocate"]);
export const kqBedDate=(value:unknown)=>typeof value==="string"&&Number.isFinite(Date.parse(value))?dateFormat.format(new Date(value)):null;
const count=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const point=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100;
export function getKqBedTimelineEvents(timeline:KqBedTimeline|undefined) {
 if(!Array.isArray(timeline?.events))return [];
 return timeline.events.filter(e=>e&&knownKind.has(e.kind)&&kqBedDate(e.at)!==null).slice(-16).reverse();
}
const introLabels:Record<string,string>={worms:"Vers introduits",epigeic:"Vers épigés introduits",endogeic:"Vers endogés introduits",anecic:"Vers anéciques introduits",springtails:"Collemboles introduits",woodlice:"Cloportes introduits"};
const own=(o:object,v:string)=>Object.prototype.hasOwnProperty.call(o,v);
export function describeKqBedTimelineEvent(e:KqBedTimelineEvent) {
 switch(e.kind) {
  case "water": {
   const label=e.detail==="crop"?(count(e.count)&&e.count>1?"Arrosages en culture ×"+e.count:"Arrosage en culture"):e.detail==="rest"?"Arrosage au repos":"Arrosage enregistré";
   return point(e.water)?label+" · eau après apport : "+formatKqBedWaterIndex(e.water)+"/100":label;
  }
  case "sow": return "Culture lancée";
  case "close": return "Fin de culture";
  case "remove": return "Paillage retiré";
  case "relocate": return "Excédent de population réduit";
  case "introduce": return e.detail&&own(introLabels,e.detail)?introLabels[e.detail]:"Habitants introduits";
  case "mulch": return e.detail&&own(KQ_MULCH_LABELS,e.detail)?KQ_MULCH_LABELS[e.detail as KqMulchCode]+" : paillage posé":"Paillage modifié";
 }
}
type Values=Omit<KqBedTimelineCheckpoint,"at">;
export function compareKqBedTimelineCheckpoint(checkpoint:KqBedTimelineCheckpoint|undefined,present:Values) {
 if(!checkpoint||kqBedDate(checkpoint.at)===null)return [];
 const items:string[]=[];
 if(point(checkpoint.water)&&point(present.water)&&Math.abs(checkpoint.water-present.water)>=5) {
  items.push("Eau moyenne : "+formatKqBedWaterIndex(checkpoint.water)+" → "+formatKqBedWaterIndex(present.water)+"/100");
 }
 for(const [key,label] of [["worms","Vers"],["springtails","Collemboles"],["woodlice","Cloportes"]] as const){
  const before=checkpoint[key],after=present[key];
  if(count(before)&&count(after)&&before!==after)items.push(`${label} observés : ${before} → ${after}`);
 }
 return items;
}
