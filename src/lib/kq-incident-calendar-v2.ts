import type {KqIncidentCause} from "./kanab-quest-incidents";

/**
 * Fictional scheduling only. The weights and time windows are game-design
 * choices, not frequencies, phenology or real cultivation recommendations.
 * Freeze this plan when a NEW game run is created by the server.
 */
export const KQ_CALENDAR_V2_CAUSES=["MITES","THRIPS","APHIDS","SCIARIDS","MILDEW"] as const satisfies readonly KqIncidentCause[];
type Cause=typeof KQ_CALENDAR_V2_CAUSES[number];
export type KqCalendarArrivalV2={day:number;cause:Cause;draw:number;initialPressure:15|30};
export type KqIncidentCalendarV2={version:2;startDay:number;harvestDay:number;arrivals:KqCalendarArrivalV2[]};
const UINT=0xffffffff;
const validInt=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max;
// Different salts keep risk, time, family and protection draws independent
// for game purposes; they never reroll on refresh.
function mixed(seed:number,salt:number){
 let x=(seed^Math.imul(salt,0x9e3779b9))>>>0;
 x=Math.imul(x^(x>>>16),0x85ebca6b);x=Math.imul(x^(x>>>13),0xc2b2ae35);
 return (x^(x>>>16))>>>0;
}
const range=(draw:number,min:number,max:number)=>min+draw%(max-min+1);
export function createKqIncidentCalendarV2(seed:number,startDay:number,harvestDay:number):KqIncidentCalendarV2|null{
 if(!validInt(seed,0,UINT)||!validInt(startDay,1,Number.MAX_SAFE_INTEGER-4096)
  ||!validInt(harvestDay,startDay+16,startDay+4096))return null;
 const first=startDay+3,last=harvestDay-3,mid=Math.floor((first+last)/2);
 const risk=mixed(seed,1)%100;
 // 72 quiet, 25 one, 3 two: 0.31 planned transmissible arrivals/run.
 // Legacy planned transmissible mean is about 0.308; non-transmissible
 // physiological symptoms still need the existing evidence pathways.
 const count=risk<72?0:risk<97?1:2;
 const available=[...KQ_CALENDAR_V2_CAUSES];
 const arrivals:KqCalendarArrivalV2[]=[];
 for(let i=0;i<count;i++){
  const cause=available.splice(mixed(seed,10+i)%available.length,1)[0];
  const day=count===1?range(mixed(seed,20+i),first,last):
   i===0?range(mixed(seed,20+i),first,mid-2):range(mixed(seed,20+i),mid+2,last);
  // Both begin without permanent damage. Same expected starting pressure
  // as the old fixed 19, but a visible stronger focus can warrant a
  // different in-game response. This is a fictional severity band.
  const initialPressure=mixed(seed,40+i)%100<73?15:30;
  arrivals.push({day,cause,draw:mixed(seed,30+i),initialPressure});
 }
 return {version:2,startDay,harvestDay,arrivals};
}
export function isKqIncidentCalendarV2(raw:unknown,seed:unknown):raw is KqIncidentCalendarV2{
 if(!raw||typeof raw!=="object"||!validInt(seed,0,UINT))return false;
 const p=raw as KqIncidentCalendarV2;
 if(p.version!==2||!Array.isArray(p.arrivals)||p.arrivals.length>2||Object.keys(p).length!==4)return false;
 const expected=createKqIncidentCalendarV2(seed,p.startDay,p.harvestDay);
 return !!expected&&p.arrivals.length===expected.arrivals.length&&p.arrivals.every((a,i)=>{
  const e=expected.arrivals[i];
  return a&&typeof a==="object"&&Object.keys(a).length===4&&a.day===e.day&&a.cause===e.cause&&a.draw===e.draw&&a.initialPressure===e.initialPressure;
 });
}
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function kqIncidentCalendarV2PilotEnabled(owner:string,allowlist?:string,release?:string){
 return release==="1"&&UUID.test(owner)&&!!allowlist?.split(",").some(x=>UUID.test(x.trim())&&x.trim().toLowerCase()===owner.toLowerCase());
}

/** Both common clocks must already be on their current cadence before sowing. */
export function kqIncidentCalendarV2ClockReady(plantedAt:number,worldCutover?:number,incidentCutover?:number){
 return Number.isFinite(plantedAt)&&typeof worldCutover==="number"&&Number.isFinite(worldCutover)&&worldCutover<=plantedAt
  &&typeof incidentCutover==="number"&&Number.isFinite(incidentCutover)&&incidentCutover<=plantedAt;
}
