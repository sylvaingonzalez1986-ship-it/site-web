import {readKqPbiPopulation,type KqPbiCounts} from "./kq-pbi-population";
import type {KqPbiOrigin} from "./kq-pbi-placement";
import {KQ_PBI_CYCLE_V2,describeKqPbiCohort,isKqBedPbiCode,kqPbiReleaseReceipt,type KqBedPbiCode} from "./kq-pbi-cohort";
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
export const KQ_PBI_FEEDING={
 "CARE-APHIDIUS":"La femelle pond dans un puceron. La larve le consomme de l’intérieur et laisse une momie.",
 "CARE-PHYTOSEIULUS":"Il perce les œufs et les formes mobiles des tétranyques et aspire leur contenu.",
 "CARE-STRATIOLAELAPS":"Il chasse notamment les larves de sciarides dans les premiers centimètres du sol.",
 "CARE-SWIRSKII":"Il consomme de jeunes larves de thrips, des œufs d’aleurodes et du pollen.",
 "CARE-ORIUS":"Cette punaise pique les thrips et aspire leur contenu. Elle peut aussi manger du pollen.",
 "CARE-CHRYSOPERLA":"La larve aspire le contenu des pucerons. L’adulte de la chrysope verte se nourrit surtout de nectar, de pollen et de miellat.",
 "CARE-COCCINELLA":"Les larves et les adultes broient les pucerons avec leurs mandibules.",
} satisfies Record<KqBedPbiCode,string>;
export const KQ_BED_PBI_STATUS={
 pending:"Lâcher confirmé · bilan à venir",
 effective:"Effet enregistré",
 contained:"Foyer contenu au bilan",
 unmatched:"Aucun effet confirmé sur le foyer",
 cut_short:"Suivi interrompu avant le bilan",
} as const;
type Effect=keyof typeof KQ_BED_PBI_STATUS;
export type KqBedPbiRelease={id:string;code:KqBedPbiCode;day:number;dueDay:number;elapsedDays:number;effect:Effect;visible:boolean;population?:KqPbiCounts;site?:"leaf"|"flower"|"soil";withdrawalKey?:string;origin?:KqPbiOrigin;life?:ReturnType<typeof describeKqPbiCohort>};
export function describeKqBedPbiEnd(p:KqBedPbiRelease){
 const life=p.life;
 return life?.endReason==="removed"?`Retiré du bac à J${life.endedDay}`:life?.endReason==="age"?"Fin du cycle":
  life?.endReason==="resources"?"Ressources insuffisantes":life?.endReason==="harvest"?"Suivi clos à la récolte":KQ_BED_PBI_STATUS[p.effect];
}
export type KqPbiSpeciesCounts=KqPbiCounts&{code:KqBedPbiCode};
export type KqZonePbiPopulation={area:number;total:number;adults:number;young:number;species:KqPbiSpeciesCounts[];partial:boolean};
const kqPbiRole={
 "CARE-APHIDIUS":"Parasite les pucerons",
 "CARE-PHYTOSEIULUS":"Chasse les tétranyques",
 "CARE-STRATIOLAELAPS":"Chasse les larves de sciarides",
 "CARE-SWIRSKII":"Chasse les jeunes thrips",
 "CARE-ORIUS":"Chasse les thrips",
 "CARE-CHRYSOPERLA":"Les larves chassent les pucerons et les thrips",
 "CARE-COCCINELLA":"Chasse les pucerons",
} satisfies Record<KqBedPbiCode,string>;
export function describeKqPbiAction(p:KqBedPbiRelease){
 if(!p.population||p.effect!=="effective")return KQ_BED_PBI_STATUS[p.effect];
 return kqPbiRole[p.code];
}
function populationByZone(releases:KqBedPbiRelease[],area?:number):KqZonePbiPopulation|undefined{
 if(!area||!Number.isSafeInteger(area)||area<1)return;
 const counts=new Map<KqBedPbiCode,KqPbiSpeciesCounts>();
 let partial=false,adults=0,young=0;
 for(const p of releases){
  const n=p.population;
  if(!n){if(p.visible)partial=true;continue;}
  const row=counts.get(p.code)??{code:p.code,total:0,adults:0,young:0,initial:0,births:0,deaths:0,removed:0};
  for(const key of ["total","adults","young","initial","births","deaths","removed"] as const)row[key]+=n[key];
  counts.set(p.code,row);
  adults+=n.adults;young+=n.young;
 }
 if(!counts.size)return;
 return {area,total:adults+young,adults,young,partial,species:[...counts.values()].sort((a,b)=>b.total-a.total||a.code.localeCompare(b.code))};
}
export type KqBedPbiReading={status:"current";releases:KqBedPbiRelease[];population?:KqZonePbiPopulation}|{status:"unavailable"};
const priority:Record<Effect,number>={cut_short:0,unmatched:1,contained:2,effective:3,pending:4};

/** A single request can apply to several foci. It is still one introduction.
 * The view reveals neither the underlying diagnosis nor the scheduling seed.
 * The display window is not the lifetime or population size of an animal.
 */
export function projectKqBedPbi(runId:string,zoneId:string,simulation:unknown,withdrawal=false,area?:number):KqBedPbiReading {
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
  if(cohort?.population&&area&&cohort.population.coverage!==1&&cohort.population.coverage!==area)return {status:"unavailable"};
  const population=cohort&&readKqPbiPopulation(cohort,KQ_PBI_CYCLE_V2[cohort.code].young);
  const visible=e.effect!=="cut_short"&&(cohort?cohort.endedDay===undefined:e.effect==="pending"||simulation.day<=e.dueDay+2);
  byRelease.set(id,{id,code:e.action,day:e.day,dueDay:e.dueDay,elapsedDays:simulation.day-e.day,effect:e.effect,visible,
   ...(population?{population,site:cohort?.population?.site}:{}),
   ...(withdrawal&&visible&&cohort?.version===2&&e.effect!=="pending"?{withdrawalKey:receipt}:{}),
   ...(cohort?{life:describeKqPbiCohort(cohort),...(cohort.origin?{origin:cohort.origin}:{})}:{})});
 }
 const all=[...byRelease.values()].reverse().sort((a,b)=>b.day-a.day);
 const population=populationByZone(all,area);
 // Keep every counted living release selectable even outside the last eight entries.
 const releases=all.filter((p,i)=>i<8||!!p.population&&p.visible);
 return {status:"current",releases,...(population?{population}:{})};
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
