import {getKqBedNitrogenReading} from "./kq-bed-nitrogen-reading";
import {getKqBedWaterProfile} from "./kq-bed-water-reading";
import type {KqLivingBed} from "./kq-medium-recipes";

/** Indices of the existing habitat model, not substrate moisture or oxygen concentrations. */
const dryFloor = 42, airFloor = 30;
const layerShares = [
 [1,0,0], [1,0,0], [3,2,0], [2,3,1], [2,3,1], [2,3,2], [2,3,2],
] as const; // Game weights for the zones explored by the visual root system, not real rooting depths.
const index = (n: unknown): n is number => typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=100;

export type KqRootDiagnosis = {
 condition:"unknown"|"dry"|"air"|"mixed"|"observed";
 water:number|null;
 air:number|null;
 layers:readonly number[];
 phaseLabel:string;
 reserve:number|null;
 mulchGoal:{available:number;target:number;staged:boolean}|null;
};

export function getKqBedRootDiagnosis(bed:KqLivingBed, growth: {phase:number;label:string}|null|undefined):KqRootDiagnosis|null {
 if(!growth||!Number.isInteger(growth.phase)||growth.phase<1||growth.phase>=layerShares.length)return null;
 const h=bed.colonies?.habitat;
 const weights=layerShares[growth.phase];
 const profile=h?.active?getKqBedWaterProfile(h):null;
 const layers=profile?Array.from(profile):[];
 const water=profile?Math.round(weights.reduce((sum:number,w,i)=>sum+w*layers[i],0)/weights.reduce((sum:number,w)=>sum+w,0)):null;
 // A whole-bed aeration index is not presented as a local oxygen reading.
 const air=h?.active&&index(h.airIndex)?Math.round(h.airIndex):null;
 const dry=water!==null&&water<dryFloor;
 const lowAir=h?.active===true&&index(h.airIndex)&&h.airIndex<airFloor;
 const condition=dry&&lowAir?"mixed":lowAir?"air":dry?"dry":water===null||air===null?"unknown":"observed";
 const n=getKqBedNitrogenReading(bed.nitrogen);
 const tracked=n&&(n.tracking||n.available>0);
 return {condition,water,air,layers,phaseLabel:growth.label,
  reserve:Number.isInteger(bed.reserve)&&bed.reserve>=0&&bed.reserve<=4?bed.reserve:null,
  // This is the established *harvest reserve* rule. It is not a requirement of the living plant.
  mulchGoal:tracked?{available:n.available,target:n.threshold,staged:bed.reserve>=1&&bed.reserve<=2}:null};
}

export const KQ_ROOT_CONDITION = {
 unknown:{label:"Relevé incomplet",action:"Aucun diagnostic tiré des mesures manquantes."},
 dry:{label:"Zone des racines sèche",action:"Vérifie l’arrosage de cette zone avant de corriger les apports."},
 air:{label:"Bac peu aéré",action:"Vérifie l’excès d’eau et la structure. N’ajoute pas de correcteur sur ce seul signe."},
 mixed:{label:"Racines au sec et bac peu aéré",action:"Compare les couches et l’aération avant de décider d’arroser."},
 observed:{label:"Pas d’alerte eau ou air sur ce relevé",action:"Cela ne permet pas de confirmer ou d’exclure une carence."},
} as const;
