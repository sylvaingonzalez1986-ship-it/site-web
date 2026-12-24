import {kqBedMemoryCount,kqBedMemoryIndex,type KqBedMemoryChapter} from "./kq-bed-cycle-memory";
export type KqComparableCycle=Required<KqBedMemoryChapter>;
/** A chapter is comparable only with both authentic boundaries and an ordered
 * chronology. A missing marker is not a zero or an inferred end. */
export function kqComparableCycles(chapters:readonly KqBedMemoryChapter[]):KqComparableCycle[]{
 return chapters.flatMap(c=>{
  const {start,end}=c;
  if(!start||!end||start.kind!=="sow"||end.kind!=="close"||
   !Number.isFinite(Date.parse(start.at))||!Number.isFinite(Date.parse(end.at))||
   Date.parse(start.at)>Date.parse(end.at)||((start.runId||end.runId)&&start.runId!==end.runId))return [];
  return [{start,end}];
 }).sort((a,b)=>Date.parse(b.end.at)-Date.parse(a.end.at));
}
export type KqCyclePair={older:KqComparableCycle;newer:KqComparableCycle};
/** The bed cannot host overlapping cycles. Do not silently correlate two
 * records that overlap or collapse an unknown incomplete cycle into either. */
export function kqCyclePairs(cycles:readonly KqComparableCycle[]):KqCyclePair[]{
 return cycles.slice(0,-1).flatMap((newer,i)=>{
  const older=cycles[i+1];
  if(Date.parse(older.end.at)>Date.parse(newer.start.at)||
    (older.start.runId&&older.start.runId===newer.start.runId))return [];
  return [{older,newer}];
 });
}
export function kqCycleComparisonRows(pair:KqCyclePair,boundary:"start"|"end"){
 const old=pair.older[boundary],recent=pair.newer[boundary];
 const rows=[
  {id:"water",label:"Eau",unit:"/100",before:kqBedMemoryIndex(old.water),after:kqBedMemoryIndex(recent.water)},
  {id:"worms",label:"Vers",unit:"",before:kqBedMemoryCount(old.worms),after:kqBedMemoryCount(recent.worms)},
  {id:"springtails",label:"Collemboles",unit:"",before:kqBedMemoryCount(old.springtails),after:kqBedMemoryCount(recent.springtails)},
  {id:"woodlice",label:"Cloportes",unit:"",before:kqBedMemoryCount(old.woodlice),after:kqBedMemoryCount(recent.woodlice)},
 ] as const;
 return rows.map(r=>({...r,delta:r.before===null||r.after===null?null:Math.round((r.after-r.before)*100)/100,
  max:r.id==="water"?100:Math.max(1,r.before??0,r.after??0)}));
}
