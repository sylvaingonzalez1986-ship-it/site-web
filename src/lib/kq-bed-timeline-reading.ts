import {KQ_BED_COMPANION_NAMES,isKqBedCompanionSpecies} from "./kq-bed-companions";
import {KQ_MULCH_LABELS,type KqMulchCode} from "./kq-bed-mulch";
import {formatKqBedWaterIndex,KQ_BED_WATER_LAYER_NAMES} from "./kq-bed-water-reading";
import type {KqBedTimeline,KqBedTimelineCheckpoint,KqBedTimelineEvent} from "./kq-medium-recipes";

const dateFormat=new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"});
const knownKind=new Set(["mulch","mulch-topup","remove","water","sow","close","introduce","relocate","bed-companion-plant","bed-companion-prune","bed-companion-remove","bed-companion-water","basil-arrival-blocked"]);
export const kqBedDate=(value:unknown)=>typeof value==="string"&&Number.isFinite(Date.parse(value))?dateFormat.format(new Date(value)):null;
const count=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const point=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100;
export function getKqBedTimelineEvents(timeline:KqBedTimeline|undefined) {
 if(!Array.isArray(timeline?.events))return [];
 return timeline.events.filter(e=>e&&knownKind.has(e.kind)&&kqBedDate(e.at)!==null).slice(-16).reverse();
}
const introLabels:Record<string,string>={worms:"Vers introduits",epigeic:"Vers épigés introduits",endogeic:"Vers endogés introduits",anecic:"Vers anéciques introduits",springtails:"Collemboles introduits",woodlice:"Cloportes introduits"};
const relocatedLabels:Record<string,string>={epigeic:"Ver épigé",endogeic:"Ver endogé",anecic:"Ver anécique",springtails:"Collembole",woodlice:"Cloporte"};
const own=(o:object,v:string)=>Object.prototype.hasOwnProperty.call(o,v);
export function describeKqBedTimelineEvent(e:KqBedTimelineEvent) {
 const companion=isKqBedCompanionSpecies(e.detail)?KQ_BED_COMPANION_NAMES[e.detail]:"Plante compagne";
 switch(e.kind) {
  case "basil-arrival-blocked": return "Basilic · une installation de pucerons a été évitée (règle du jeu)";
  case "bed-companion-plant":return companion+" · plantation";
  case "bed-companion-prune":return companion+" · taille";
  case "bed-companion-remove":return companion+" · retrait";
  case "bed-companion-water":return companion+" · pot arrosé";
  case "water": {
   const label=e.detail==="crop"?(count(e.count)&&e.count>1?"Arrosages en culture ×"+e.count:"Arrosage en culture"):e.detail==="rest"?"Arrosage au repos":"Arrosage enregistré";
   return point(e.water)?label+" · eau après apport : "+formatKqBedWaterIndex(e.water)+"/100":label;
  }
  case "sow": return "Culture lancée";
  case "close": return "Fin de culture";
  case "remove": return "Paillage retiré";
  case "relocate": {
   if(e.detail==="pbi")return "Lâcher PBI retiré du bac";
   const moved=typeof e.detail==="string"?/^(epigeic|endogeic|anecic|springtails|woodlice):([1-9]\d{0,9})$/.exec(e.detail):null;
   return moved?`${relocatedLabels[moved[1]]} nº ${moved[2]} déplacé hors du bac`:"Excédent de population réduit";
  }
  case "introduce": return e.detail&&own(introLabels,e.detail)?introLabels[e.detail]:"Habitants introduits";
  case "mulch-topup": return e.detail&&own(KQ_MULCH_LABELS,e.detail)?`Paillage complété · ${KQ_MULCH_LABELS[e.detail as KqMulchCode]}`:"Paillage complété";
  case "mulch": {
   const mix=typeof e.detail==="string"?/^(leaves|straw|chips):(25|50|75)\+(leaves|straw|chips):(25|50|75)$/.exec(e.detail):null;
   if(mix&&Number(mix[2])+Number(mix[4])===100)return `Paillage mélangé : ${mix[2]} % ${KQ_MULCH_LABELS[mix[1] as KqMulchCode]} + ${mix[4]} % ${KQ_MULCH_LABELS[mix[3] as KqMulchCode]}`;
   return e.detail&&own(KQ_MULCH_LABELS,e.detail)?KQ_MULCH_LABELS[e.detail as KqMulchCode]+" : paillage posé":"Paillage modifié";
  }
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

export function getKqBedWaterPassage(events:KqBedTimelineEvent[]) {
 const event=events.find(e=>e.kind==="water");
 const pair=event?.waterLayers;
 const profile=(value:unknown):value is [number,number,number]=>Array.isArray(value)&&value.length===3&&
  [...value].every(point);
 if(!event||!profile(pair?.before)||!profile(pair?.after))return null;
 const {before,after}=pair;
 return {at:event.at,rows:KQ_BED_WATER_LAYER_NAMES.map((name,i)=>({name,before:before[i],after:after[i]}))};
}
