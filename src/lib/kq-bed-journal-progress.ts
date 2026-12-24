import type {KqBedTimelineEvent} from "./kq-medium-recipes";
import {getKqBedTimelineEvents,getKqBedWaterPassage} from "./kq-bed-timeline-reading";
import {kqBedMemoryCount,kqBedMemoryIndex} from "./kq-bed-cycle-memory";
const costKinds=new Set(["mulch","mulch-topup","remove"]);
const validInt=(n:unknown,max:number):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=max;
/** Only future log events explicitly annotated by the receipt trigger carry cost. */
export function kqBedJournalCost(event:KqBedTimelineEvent){
 const c=event.cost;
 return costKinds.has(event.kind)&&c&&validInt(c.cents,999999999999999)&&validInt(c.minutes,720)?c:null;
}
export function kqBedJournalProgress(timeline:Parameters<typeof getKqBedTimelineEvents>[0]){
 // Retain every valid entry and its ordering; never infer or merge distinct actions.
 return getKqBedTimelineEvents(timeline).map(event=>{
  const water=kqBedMemoryIndex(event.water),worms=kqBedMemoryCount(event.worms),
   springtails=kqBedMemoryCount(event.springtails),woodlice=kqBedMemoryCount(event.woodlice);
  const passage=event.kind==="water"?getKqBedWaterPassage([event]):null;
  return {event,cost:kqBedJournalCost(event),water,worms,springtails,woodlice,passage,
   observed:water!==null||worms!==null||springtails!==null||woodlice!==null||passage!==null};
 });
}
export type KqBedJournalProgressEntry=ReturnType<typeof kqBedJournalProgress>[number];
