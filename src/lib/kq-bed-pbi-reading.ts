import type {KqPbiOrigin} from "./kq-pbi-placement";
import {describeKqPbiCohort,isKqBedPbiCode,kqPbiReleaseReceipt,type KqBedPbiCode} from "./kq-pbi-cohort";
export type {KqBedPbiCode} from "./kq-pbi-cohort";
import {inspectKqIncident,isKqIncidentState} from "./kanab-quest-incidents";

/** Only living products already accepted by the treatment server. */
export const KQ_BED_PBI_SPECIES={
 "CARE-APHIDIUS":{label:"Aphidius colemani",role:"Parasitoïde de certains pucerons.",layer:"canopy",silhouette:"wasp"},
 "CARE-PHYTOSEIULUS":{label:"Phytoseiulus persimilis",role:"Acarien prédateur des tétranyques.",layer:"canopy",silhouette:"mite"},
 "CARE-STRATIOLAELAPS":{label:"Stratiolaelaps scimitus",role:"Acarien du sol, notamment prédateur des larves de sciarides.",layer:"soil",silhouette:"mite"},
 "CARE-SWIRSKII":{label:"Amblyseius swirskii",role:"Acarien prédateur des jeunes larves de thrips.",layer:"canopy",silhouette:"mite"},
 "CARE-ORIUS":{label:"Orius laevigatus",role:"Punaise prédatrice des thrips sur la plante.",layer:"canopy",silhouette:"bug"},
 "CARE-CHRYSOPERLA":{label:"Chrysope",role:"Les larves consomment des pucerons et certains thrips.",layer:"canopy",silhouette:"larva"},
 "CARE-COCCINELLA":{label:"Coccinelle à sept points",role:"Prédatrice de pucerons.",layer:"canopy",silhouette:"ladybird"},
} as const satisfies Record<KqBedPbiCode,{label:string;role:string;layer:string;silhouette:string}>;
export const KQ_BED_PBI_STATUS={
 pending:"Lâcher confirmé · bilan à venir",
 effective:"Effet enregistré",
 contained:"Foyer contenu au bilan",
 unmatched:"Aucun effet confirmé sur le foyer",
 cut_short:"Suivi interrompu avant le bilan",
} as const;
type Effect=keyof typeof KQ_BED_PBI_STATUS;
export type KqBedPbiRelease={id:string;code:KqBedPbiCode;day:number;dueDay:number;elapsedDays:number;effect:Effect;visible:boolean;withdrawalKey?:string;origin?:KqPbiOrigin;life?:ReturnType<typeof describeKqPbiCohort>};
export function describeKqBedPbiEnd(p:KqBedPbiRelease){
 const life=p.life;
 return life?.endReason==="removed"?`Retiré du bac à J${life.endedDay}`:life?.endReason==="age"?"Fin du cycle":
  life?.endReason==="resources"?"Ressources insuffisantes":life?.endReason==="harvest"?"Suivi clos à la récolte":KQ_BED_PBI_STATUS[p.effect];
}
export type KqBedPbiReading={status:"current";releases:KqBedPbiRelease[]}|{status:"unavailable"};
const priority:Record<Effect,number>={cut_short:0,unmatched:1,contained:2,effective:3,pending:4};

/** A single request can apply to several foci. It is still one introduction.
 * The view reveals neither the underlying diagnosis nor the scheduling seed.
 * The display window is not the lifetime or population size of an animal.
 */
export function projectKqBedPbi(runId:string,zoneId:string,simulation:unknown,withdrawal=false):KqBedPbiReading {
 if(!isKqIncidentState(simulation))return {status:"unavailable"};
 const zoneFoci=new Set(simulation.incidents.filter(x=>x.zoneId===zoneId).map(x=>x.id));
 const entries=[...simulation.interventions.filter(x=>zoneFoci.has(x.incidentId)),
   ...(simulation.unfocusedInterventions??[]).filter(x=>x.target.zoneId===zoneId)];
 const cohorts=new Map(simulation.pbiCohorts?.filter(c=>c.zoneId===zoneId).map(c=>[c.receipt,c]));
 const byRelease=new Map<string,KqBedPbiRelease>();
 for(const e of entries){
  if(!isKqBedPbiCode(e.action))continue;
  const receipt=kqPbiReleaseReceipt(e.id);
  if(!receipt)continue; // Never infer a physical release from an unverified legacy action.
  const id=`pbi:${runId}:${receipt}`;
  const previous=byRelease.get(id);
  if(previous&&priority[e.effect]<=priority[previous.effect])continue;
  const cohort=cohorts.get(receipt);
  const visible=e.effect!=="cut_short"&&(cohort?cohort.endedDay===undefined:e.effect==="pending"||simulation.day<=e.dueDay+2);
  byRelease.set(id,{id,code:e.action,day:e.day,dueDay:e.dueDay,elapsedDays:simulation.day-e.day,effect:e.effect,visible,
   ...(withdrawal&&visible&&cohort?.version===2&&e.effect!=="pending"?{withdrawalKey:receipt}:{}),
   ...(cohort?{life:describeKqPbiCohort(cohort),...(cohort.origin?{origin:cohort.origin}:{})}:{})});
 }
 return {status:"current",releases:[...byRelease.values()].reverse().sort((a,b)=>b.day-a.day).slice(0,8)};
}


export type KqBedIncidentNotice={id:string;day:number;sign:string;controlled:boolean};
/** Same owner/zone read as the cutaway's PBI. Never send the internal cause or seed. */
export function projectKqBedIncidentNotices(zoneId:string,simulation:unknown):KqBedIncidentNotice[]{
 if(!isKqIncidentState(simulation))return [];
 return simulation.incidents.filter(i=>i.zoneId===zoneId).slice(-8).reverse().map(i=>{
  const observation=inspectKqIncident(i);
  return {id:i.id,day:observation.appearedDay,sign:observation.symptoms.at(-1)??"Signe à examiner.",
   controlled:observation.stage==="controlled"};
 });
}
