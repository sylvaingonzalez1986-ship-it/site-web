import {getKqLivingInterventionDelay} from "./kanab-quest-incident-delays";
import {advanceKqPopulation,validKqPbiPopulation,type KqPbiPopulation} from "./kq-pbi-population";
import {isKqPbiPlacement,kqPbiMedium,type KqPbiOrigin} from "./kq-pbi-placement";
/** A small, versioned ecological model. All durations and energy are game units;
 * one record per release, with counts on newly recorded purchases. */
const profiles = {
 "CARE-APHIDIUS": {young: 5, brood: 3, lifespan: 18},
 "CARE-PHYTOSEIULUS": {young: 3, brood: 2, lifespan: 16},
 "CARE-STRATIOLAELAPS": {young: 5, brood: 3, lifespan: 24},
 "CARE-SWIRSKII": {young: 4, brood: 3, lifespan: 20},
 "CARE-ORIUS": {young: 6, brood: 4, lifespan: 24},
 "CARE-CHRYSOPERLA": {young: 7, brood: null, lifespan: 20},
 "CARE-COCCINELLA": {young: 7, brood: 5, lifespan: 28},
} as const;
// Calibrage de jeu, pas des durées réelles. Repères et limites : docs/bete-de-concours/bac-cycles-pbi.md.
export const KQ_PBI_CYCLE_V2 = {
 "CARE-APHIDIUS": {young:7, brood:1, lifespan:6, hunger:24},
 "CARE-PHYTOSEIULUS": {young:5, brood:2, lifespan:16, hunger:21},
 "CARE-STRATIOLAELAPS": {young:9, brood:3, lifespan:23, hunger:12},
 "CARE-SWIRSKII": {young:6, brood:2, lifespan:20, hunger:13},
 "CARE-ORIUS": {young:10, brood:4, lifespan:24, hunger:18},
 "CARE-CHRYSOPERLA": {young:9, brood:null, lifespan:22, hunger:18},
 "CARE-COCCINELLA": {young:12, brood:5, lifespan:27, hunger:14},
} as const;
export type KqBedPbiCode=keyof typeof profiles;
export const isKqBedPbiCode=(code:string):code is KqBedPbiCode=>Object.hasOwn(profiles,code);
export const MAX_KQ_PBI_COHORTS=64;
const receipt= /^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})(?=:|$)/i;
export const kqPbiReleaseReceipt=(id:string)=>id.match(receipt)?.[1]?.toLowerCase();
// First gameplay tranche: one below-ground and one canopy predator.
const relayCodes = new Set<KqBedPbiCode>(["CARE-STRATIOLAELAPS","CARE-ORIUS"]);
export const KQ_PBI_RELAY_PRESSURE = 4;
// Game tuning for a single paid release. An adult group can pursue a small
// residual focus on three days after settlement. One real prey ration per day.
export const KQ_PBI_PURSUIT = {days:3, maxPressure:24, reduction:8} as const;
const flowerDays = 2;
export const supportsKqPbiPursuit=(code:KqBedPbiCode)=>relayCodes.has(code);
export function isKqPbiPursuitDay(code:KqBedPbiCode,release:number,day:number) {
 const delay=getKqLivingInterventionDelay(code);
 return delay!==undefined&&day>release+delay&&day<=release+delay+KQ_PBI_PURSUIT.days;
}
export const canKqPbiRelay = (c:KqPbiCohort,day:number) =>
 c.version===2&&c.relayEnabled===true&&c.endedDay===undefined&&c.broodDay!==undefined&&
 c.broodDay<day&&day-c.broodDay<KQ_PBI_CYCLE_V2[c.code].young+KQ_PBI_CYCLE_V2[c.code].lifespan&&
 c.broodProgress===KQ_PBI_CYCLE_V2[c.code].young&&(c.broodEnergy??0)>0;
/** Expiry or a brood already developing inside its host does not draw this ration. */
export const needsKqPbiRation=(c:KqPbiCohort,day:number)=>{
 const p=KQ_PBI_CYCLE_V2[c.code];
 return (c.energy>0&&day-c.day<p.lifespan&&(c.code!=="CARE-CHRYSOPERLA"||c.developed<p.young))
  || ((c.broodEnergy??0)>0&&c.broodDay!==undefined&&day-c.broodDay<p.young+p.lifespan
   &&(c.code!=="CARE-APHIDIUS"||(c.broodProgress??0)>=p.young));
};
type KqPbiEndReason="resources"|"age"|"harvest"|"removed";
export type KqPbiCohort={
 version:1|2; receipt:string; zoneId:string; code:KqBedPbiCode; day:number;
 pursuitVersion?:1; lastPursuitDay?:number; companionFlowers?:true;
 population?:KqPbiPopulation; origin?:KqPbiOrigin; energy:number; fedDays:number; developed:number; broodDay?:number; broodProgress?:number; endedDay?:number;
 parentEndedDay?:number; broodEnergy?:number; endReason?:KqPbiEndReason; relayEnabled?:true; lastRelayDay?:number; foodBudgetVersion?:1; foodLimited?:true;
};
const integer=(n:unknown,min:number,max:number)=>Number.isSafeInteger(n)&&Number(n)>=min&&Number(n)<=max;
export function isKqPbiCohort(value:unknown,day:number):value is KqPbiCohort {
 if(!value||typeof value!=="object")return false;
 const c=value as Partial<KqPbiCohort>;
 if((c.version!==1&&c.version!==2)||typeof c.receipt!=="string"||kqPbiReleaseReceipt(c.receipt)!==c.receipt||
    typeof c.zoneId!=="string"||!c.zoneId||c.zoneId.length>160||!c.code||!isKqBedPbiCode(c.code)||
    !integer(c.day,0,day)||!integer(c.energy,0,100)||!integer(c.fedDays,0,day-Number(c.day))||
    !integer(c.developed,0,(c.version===2?KQ_PBI_CYCLE_V2:profiles)[c.code].young))return false;
 if(c.origin!==undefined&&(!isKqPbiPlacement(c.origin)||c.origin.medium!==kqPbiMedium(c.code)||typeof c.origin.at!=="string"||!Number.isFinite(Date.parse(c.origin.at))))return false;
 const profile=(c.version===2?KQ_PBI_CYCLE_V2:profiles)[c.code];
 if(c.broodDay!==undefined){
  if(profile.brood===null||!integer(c.broodDay,Number(c.day)+1,c.endedDay??day)||
     !integer(c.broodProgress,0,Math.min(profile.young,(c.endedDay??day)-c.broodDay)))return false;
 }else if(c.broodProgress!==undefined)return false;
 if(c.relayEnabled!==undefined&&(c.version!==2||c.relayEnabled!==true||!relayCodes.has(c.code)))return false;
 if(c.lastRelayDay!==undefined&&(c.relayEnabled!==true||c.broodDay===undefined||
    c.broodProgress!==KQ_PBI_CYCLE_V2[c.code].young||
    !integer(c.lastRelayDay,c.broodDay+KQ_PBI_CYCLE_V2[c.code].young+1,
      Math.min(c.endedDay??day,c.broodDay+KQ_PBI_CYCLE_V2[c.code].young+KQ_PBI_CYCLE_V2[c.code].lifespan-1))))return false;
 if(c.foodBudgetVersion!==undefined&&(c.version!==2||c.foodBudgetVersion!==1))return false;
 if(c.foodLimited!==undefined&&(c.foodBudgetVersion!==1||c.foodLimited!==true||c.endedDay!==undefined||day<=Number(c.day)))return false;
 if(c.pursuitVersion!==undefined&&(c.version!==2||c.pursuitVersion!==1||!c.population||
    c.foodBudgetVersion!==1||!supportsKqPbiPursuit(c.code)))return false;
 if(c.companionFlowers!==undefined&&(c.pursuitVersion!==1||c.companionFlowers!==true||c.code!=="CARE-ORIUS"))return false;
 if(c.lastPursuitDay!==undefined&&(c.pursuitVersion!==1||!c.relayEnabled||
    !integer(c.lastPursuitDay,Number(c.day),c.parentEndedDay??c.endedDay??day)||
    !isKqPbiPursuitDay(c.code,Number(c.day),c.lastPursuitDay)))return false;
 if(!validKqPbiPopulation(c as KqPbiCohort,day))return false;
 if(c.version===1)return c.endReason!=="removed"&&(c.endedDay===undefined?Number(c.energy)>0:integer(c.endedDay,Number(c.day),day)&&c.energy===0);
 if((c.broodDay===undefined)!==(c.broodEnergy===undefined)||
    c.broodEnergy!==undefined&&!integer(c.broodEnergy,0,100)||
    (c.energy===0)!==(c.parentEndedDay!==undefined)||
    c.parentEndedDay!==undefined&&!integer(c.parentEndedDay,Number(c.day),c.endedDay??day)||
    c.broodDay!==undefined&&c.parentEndedDay!==undefined&&c.broodDay>c.parentEndedDay) return false;
 if(c.endedDay===undefined)return c.endReason===undefined&&(Number(c.energy)>0||Number(c.broodEnergy)>0);
 return integer(c.endedDay,Number(c.day),day)&&c.energy===0&&!c.broodEnergy&&
    (c.endReason==="resources"||c.endReason==="age"||c.endReason==="harvest"||c.endReason==="removed");
}

export function recordKqPbiCohort(cohorts:KqPbiCohort[]|undefined,input:{id:string;action:string;zoneId:string;day:number;enableRelay?:true; enableFoodBudget?:true}){
 const key=kqPbiReleaseReceipt(input.id);
 if(!key||!isKqBedPbiCode(input.action)||(cohorts?.length??0)>=MAX_KQ_PBI_COHORTS||
    cohorts?.some(c=>c.receipt===key&&c.zoneId===input.zoneId))return cohorts;
 return [...(cohorts??[]),{version:2,receipt:key,zoneId:input.zoneId,code:input.action,day:input.day,
  ...(input.enableRelay&&relayCodes.has(input.action)?{relayEnabled:true as const}:{}),
  ...(input.enableFoodBudget?{foodBudgetVersion:1 as const}:{}),
  energy:80,fedDays:0,developed:input.action==="CARE-CHRYSOPERLA"?0:KQ_PBI_CYCLE_V2[input.action].young} satisfies KqPbiCohort];
}

export function advanceKqPbiCohort(c:KqPbiCohort,day:number,food:boolean,portions=Number(food)):KqPbiCohort{
 if(c.endedDay!==undefined||day<=c.day)return c;
 if(c.version===2){
  const profile=KQ_PBI_CYCLE_V2[c.code];
  const next=advanceV2(c,day,food);
  return advanceKqPopulation(c,next,day,portions,profile.young,profile.lifespan);
 }
 const p=profiles[c.code];
 const age=day-c.day;
 // Lacewing adults do not feed on the same prey as their larvae.
 const fed=food&&(c.code!=="CARE-CHRYSOPERLA"||c.developed<p.young);
 const energy=Math.max(0,Math.min(100,c.energy+(fed?9:-18)));
 if(!energy||age>=p.lifespan+(c.broodDay===undefined?0:p.young))
  return {...c,energy:0,endedDay:day};
 const fedDays=fed?c.fedDays+1:0;
 const developed=Math.min(p.young,c.developed+Number(fed));
 const brood=c.broodDay!==undefined?{broodDay:c.broodDay,
   broodProgress:Math.min(p.young,(c.broodProgress??0)+Number(fed))}
   :p.brood!==null&&fedDays>=p.brood&&developed===p.young?{broodDay:day,broodProgress:0}:{};
 return {...c,energy,fedDays,developed,...brood};
}

const changeEnergy=(value:number,food:boolean,hunger:number)=>Math.max(0,Math.min(100,value+(food?9:-hunger)));

function advanceV2(c:KqPbiCohort,day:number,food:boolean):KqPbiCohort{
 const p=KQ_PBI_CYCLE_V2[c.code];
 const parentFed=food&&(c.code!=="CARE-CHRYSOPERLA"||c.developed<p.young);
 const ageLimit=c.energy>0&&day-c.day>=p.lifespan;
 // Companions observed at release only temper hunger. No prey credit,
 // reproductive progress, relay or transfer to a future infestation.
 const flowers=c.code==="CARE-ORIUS"&&c.companionFlowers&&day<=c.day+flowerDays;
 const hunger=flowers?Math.ceil(p.hunger/2):p.hunger;
 const energy=c.energy&&!ageLimit?changeEnergy(c.energy,parentFed,hunger):0;
 const parentEndedDay=c.parentEndedDay??(energy===0?day:undefined);
 const fedDays=energy&&parentFed?c.fedDays+1:0;
 // The purchased Aphidius is initially a mummy. Adult emergence is
 // distinct from finding a new host to produce a descendant.
 const emerges=c.population&&c.code==="CARE-APHIDIUS"&&c.developed<p.young;
 const developed=emerges?p.young:Math.min(p.young,c.developed+Number(energy>0&&parentFed));
 let {broodDay,broodProgress,broodEnergy}=c;
 let broodAgeLimit=false;
 if(broodDay!==undefined&&broodEnergy&&broodProgress!==undefined){
  // Already-parasitised host sustains the immature Aphidius. The adult needs a new compatible host signal.
  const fed=food||(c.code==="CARE-APHIDIUS"&&broodProgress<p.young);
  broodAgeLimit=day-broodDay>=p.young+p.lifespan;
  broodEnergy=broodAgeLimit?0:changeEnergy(broodEnergy,fed,p.hunger);
  if(broodEnergy&&fed)broodProgress=Math.min(p.young,broodProgress+1);
 }else if(broodDay===undefined&&p.brood!==null&&energy&&developed===p.young&&fedDays>=p.brood){
  broodDay=day;broodProgress=0;broodEnergy=80;
 }
 return {...c,energy,fedDays,developed,
   ...(parentEndedDay===undefined?{}:{parentEndedDay}),
   ...(broodDay===undefined?{}:{broodDay,broodProgress,broodEnergy}),
   ...(!energy&&!broodEnergy?{endedDay:day,endReason:ageLimit||broodAgeLimit?"age":"resources"}:{})};
}

/** Keep the last ration result for the cutaway without exporting prey/pressure. */
export function advanceKqPbiRation(c:KqPbiCohort,day:number,food:boolean,limited:boolean,portions=Number(food)):KqPbiCohort{
 const next=advanceKqPbiCohort(c,day,food,portions);
 if(c.foodBudgetVersion!==1||(c===next&&next.endedDay!==undefined))return next;
 return withFoodLimited(next,limited&&next.endedDay===undefined);
}
function withFoodLimited(c:KqPbiCohort,limited:boolean):KqPbiCohort{
 if(limited)return {...c,foodLimited:true};
 if(!c.foodLimited)return c;
 const rest={...c};
 delete rest.foodLimited;
 return rest;
}

export function endKqPbiAtHarvest(c:KqPbiCohort,day:number):KqPbiCohort{
 if(c.endedDay!==undefined)return c;
 if(c.version===1)return {...c,energy:0,endedDay:day};
 return {...withFoodLimited(c,false),energy:0,endedDay:day,parentEndedDay:c.parentEndedDay??day,
  ...(c.broodDay===undefined?{}:{broodEnergy:0}),endReason:"harvest"};
}

export const KQ_PBI_STAGES={
 adult:"Adulte", growing:"Juvénile en croissance", descendants:"Nouvelle génération · en croissance",
 established:"Nouvelle génération · développée", ended:"Lâcher terminé dans la simulation",
} as const;
export function describeKqPbiCohort(c:KqPbiCohort){
 const modern=c.version===2;
 const mature=(modern?KQ_PBI_CYCLE_V2:profiles)[c.code].young;
 const showingBrood=c.broodDay!==undefined&&(!modern||!!c.broodEnergy);
 const progress=(showingBrood?c.broodProgress??0:c.developed)/mature;
 const stage=c.endedDay!==undefined?"ended":showingBrood?(progress<1?"descendants":"established"):(progress<1?"growing":"adult");
 return {stage,scale:.43+progress*.57,...(c.broodDay===undefined?{}:{broodDay:c.broodDay}),
  ...(c.endedDay===undefined?{}:{endedDay:c.endedDay}),
  ...(modern?{version:2 as const,vitality:showingBrood?c.broodEnergy??0:c.energy,
   ...(c.companionFlowers?{flowerSupportUntil:c.day+flowerDays}:{}),
   ...(c.lastPursuitDay!==undefined?{lastPursuitDay:c.lastPursuitDay}:{}),
   parentPresent:showingBrood&&c.energy>0,...(c.lastRelayDay===undefined?{}:{lastRelayDay:c.lastRelayDay}),...(c.foodLimited?{foodLimited:true as const}:{}),...(c.endReason?{endReason:c.endReason}:{})}:{})} as const;
}
