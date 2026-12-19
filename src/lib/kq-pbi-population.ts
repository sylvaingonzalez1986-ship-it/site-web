import type {KqBedPbiCode,KqPbiCohort} from "./kq-pbi-cohort";

// Versioned game counts. Six derive from the existing pack / stock charge.
// The soil mite is sold only as a fictional release. No agronomic dose implied.
const perCharge={
 "CARE-APHIDIUS":1,"CARE-PHYTOSEIULUS":20,"CARE-STRATIOLAELAPS":50,
 "CARE-SWIRSKII":100,"CARE-ORIUS":4,"CARE-CHRYSOPERLA":20,"CARE-COCCINELLA":10,
} as const satisfies Record<KqBedPbiCode,number>;
export const kqPbiPerCharge=(code:KqBedPbiCode)=>perCharge[code];
export type PbiSite="soil"|"flower"|"leaf";
export type KqPbiPopulation={
 version:1;coverage:number;site:PbiSite;
 // The last census is frozen on withdrawal/harvest. Those individuals exit
 // the observation without being misclassified as natural deaths.
 parents:number;descendants:number;births:number;
};
export type KqPbiCounts={initial:number;adults:number;young:number;births:number;deaths:number;removed:number;total:number};
export function openKqPbiPopulation(code:KqBedPbiCode,coverage:number,flowering:boolean):KqPbiPopulation{
 const site=code==="CARE-STRATIOLAELAPS"?"soil":code==="CARE-ORIUS"&&flowering?"flower":"leaf";
 return {version:1,coverage,site,parents:kqPbiPerCharge(code)*coverage,descendants:0,births:0};
}

const count=(n:unknown,max:number)=>Number.isSafeInteger(n)&&Number(n)>=0&&Number(n)<=max;
export function validKqPbiPopulation(c:KqPbiCohort,day:number){
 const p=c.population;
 if(p===undefined)return true;
 if(!p||typeof p!=="object"||c.version!==2||p.version!==1||!count(p.coverage,1600)||!p.coverage)return false;
 const initial=kqPbiPerCharge(c.code)*p.coverage;
 const last=c.endedDay??day,exit=c.endReason==="harvest"||c.endReason==="removed";
 if(p.site!==openKqPbiPopulation(c.code,1,p.site==="flower").site||
    !count(p.parents,initial)||!count(p.births,initial)||!count(p.descendants,p.births)||
    (c.broodDay!==undefined)!==(p.births>0)||
    (!exit&&((p.parents>0)!==(c.energy>0)||(p.descendants>0)!==!!c.broodEnergy))||
    (last===c.day&&p.parents!==initial))return false;
 return true;
}

// Survival is a bounded game approximation. The original energy/age gates
// remain authoritative, including for groups of one and older saves.
function survivors(n:number,unfed:number,energy:number,daysLeft:number,life:number){
 if(!n||energy<=0)return 0;
 const starvation=Math.floor(unfed*(100-Math.min(energy,80))/100);
 const ageCap=daysLeft<life/4?Math.ceil(n*daysLeft/(daysLeft+1)):n;
 return Math.max(1,Math.min(ageCap,n-starvation));
}
// Count only hunters. Immature parasitoids already have a host.
export function kqPbiDemand(c:KqPbiCohort,youngDays:number){
 const p=c.population;
 if(!p)return kqPbiPerCharge(c.code);
 return p.parents+(c.code==="CARE-APHIDIUS"&&(c.broodProgress??0)<youngDays?0:p.descendants);
}
export function advanceKqPopulation(old:KqPbiCohort,c:KqPbiCohort,day:number,portions:number,young:number,life:number){
 const p=old.population;
 if(!p||old===c)return c;
 const immatureHost=old.code==="CARE-APHIDIUS"&&(old.broodProgress??0)<young;
 const capacity=portions*kqPbiPerCharge(old.code);
 const demand=kqPbiDemand(old,young);
 const fed=Math.min(capacity,demand);
 const fedParents=demand?Math.ceil(fed*p.parents/demand):0;
 const parents=survivors(p.parents,p.parents-fedParents,c.energy,c.day+life-day,life);
 const cohortBorn=old.broodDay===undefined&&c.broodDay===day;
 // The model supports one descendant generation per release, and only on
 // an established food/host signal. A receipt can never be multiplied by foci.
 const births=cohortBorn?Math.max(1,Math.ceil(Math.min(parents,fedParents)/2)):p.births;
 const unfedYoung=immatureHost?0:Math.max(0,p.descendants-(fed-fedParents));
 const descendants=cohortBorn?births:survivors(p.descendants,unfedYoung,c.broodEnergy??0,(c.broodDay??day)+young+life-day,young+life);
 // Rebuild the census from the live fields only. Older saves can still
 // contain visual markers, which expire at the next population update.
 const {version,coverage,site}=p;
 return {...c,population:{version,coverage,site,parents,births,descendants}};
}
export function readKqPbiPopulation(c:KqPbiCohort,youngDays:number):KqPbiCounts|undefined{
 const p=c.population;
 if(!p)return;
 const initial=p.coverage*kqPbiPerCharge(c.code);
 const total=c.endedDay!==undefined?0:p.parents+p.descendants;
 const young=total?(c.developed<youngDays?p.parents:0)+((c.broodProgress??0)<youngDays?p.descendants:0):0;
 const removed=c.endReason==="harvest"||c.endReason==="removed"?p.parents+p.descendants:0;
 return {initial,total,young,adults:total-young,removed,births:p.births,deaths:initial+p.births-total-removed};
}
