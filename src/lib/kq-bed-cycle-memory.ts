import type {KqBedTimelineEvent} from "./kq-medium-recipes";
import {getKqBedTimelineEvents} from "./kq-bed-timeline-reading";

type Marker=KqBedTimelineEvent & {kind:"sow"|"close";runId?:string};
export type KqBedMemoryChapter={start?:Marker;end?:Marker};
const isMarker=(e:unknown):e is Marker=>!!e&&typeof e==="object"&&
 ((e as Marker).kind==="sow"||(e as Marker).kind==="close")&&
 typeof (e as Marker).at==="string"&&Number.isFinite(Date.parse((e as Marker).at));

/** Compare recorded boundaries only. Do not invent dates, harvests or intervening events. */
export function kqBedMemoryChapters(memory:unknown, recent:Parameters<typeof getKqBedTimelineEvents>[0]):KqBedMemoryChapter[]{
 const raw=Array.isArray(memory)?memory:getKqBedTimelineEvents(recent).reverse();
 const unique=new Set<string>();
 const markers=raw.filter(isMarker).filter(e=>{
  const key=e.kind+":"+(typeof e.runId==="string"?e.runId:Date.parse(e.at));if(unique.has(key))return false;unique.add(key);return true;
 }).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)).slice(-48);
 const result:KqBedMemoryChapter[]=[];
 const byRun=new Map<string,KqBedMemoryChapter>();
 for(const mark of markers){
  if(typeof mark.runId==="string"&&mark.runId){
   const existing=byRun.get(mark.runId);
   if(existing){if(mark.kind==="sow")existing.start=mark;else existing.end=mark;}
   else{const chapter=mark.kind==="sow"?{start:mark}:{end:mark};byRun.set(mark.runId,chapter);result.push(chapter);}
   continue;
  }
  const last=result.at(-1);
  if(mark.kind==="sow")result.push({start:mark});
  else if(last?.start&&!last.end&&!last.start.runId)last.end=mark;
  else result.push({end:mark});
 }
 return result.reverse().sort((a,b)=>Date.parse(b.end?.at??b.start!.at)-Date.parse(a.end?.at??a.start!.at));
}
export const kqBedMemoryIndex=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100?value:null;
export const kqBedMemoryCount=(value:unknown)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0?value:null;
