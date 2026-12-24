import {describe,expect,it} from "vitest";
import {kqBedMemoryChapters,kqBedMemoryCount,kqBedMemoryIndex} from "./kq-bed-cycle-memory";
import type {KqBedTimelineEvent} from "./kq-medium-recipes";
const marker=(kind:KqBedTimelineEvent["kind"],day:number,extra:Partial<KqBedTimelineEvent>={}):KqBedTimelineEvent=>({kind,at:new Date(Date.UTC(2026,0,day)).toISOString(),...extra});
describe("Mémoire des cycles, observations persistantes seulement",()=>{
 it("pairs known boundaries and leaves incomplete ones incomplete",()=>{
  const entries=[marker("close",1),marker("sow",2,{water:0,worms:0}),marker("water",3),marker("close",4,{water:25}),marker("sow",5)];
  expect(kqBedMemoryChapters(entries,undefined)).toEqual([
   {start:entries[4]},{start:entries[1],end:entries[3]},{end:entries[0]}]);
 });
 it("does not claim a missing closing date or infer a failed crop",()=>{
  const entries=[marker("sow",1),marker("sow",2),marker("close",3)];
  expect(kqBedMemoryChapters(entries,undefined)).toEqual([{start:entries[1],end:entries[2]},{start:entries[0]}]);
 });
 it("keeps equal timestamp order and deduplicates replayed markers",()=>{
  const a=marker("sow",1),b=marker("close",2),c=marker("sow",2);
  expect(kqBedMemoryChapters([a,b,b,c],undefined)).toEqual([{start:c},{start:a,end:b}]);
 });
 it("uses only the most recent 48 supplied markers, never concatenates unrelated records",()=>{
  const entries=Array.from({length:60},(_,i)=>marker(i%2?"close":"sow",i+1));
  const result=kqBedMemoryChapters(entries,{events:[marker("sow",80)]});
  expect(result).toHaveLength(24);expect(result[0].end).toEqual(entries[59]);expect(result.at(-1)?.start).toEqual(entries[12]);
 });
 it("legacy fallback uses the actual short journal, without a new history",()=>{
  const e=marker("close",1);
  expect(kqBedMemoryChapters(undefined,{events:[e]})).toEqual([{end:e}]);
  expect(kqBedMemoryChapters(undefined,undefined)).toEqual([]);
  expect(kqBedMemoryChapters([null,{kind:"close",at:"x"}],undefined)).toEqual([]);
  expect(kqBedMemoryCount(0)).toBe(0);expect(kqBedMemoryCount(undefined)).toBeNull();
  expect(kqBedMemoryCount(0.5)).toBeNull();expect(kqBedMemoryIndex(101)).toBeNull();
 });
});

it("pairs different runs sharing both timestamps by id, never by position",()=>{
 const a={...marker("sow",1),runId:"a"},b={...marker("sow",1),runId:"b"};
 const aEnd={...marker("close",2),runId:"a"},bEnd={...marker("close",2),runId:"b"};
 const chapters=kqBedMemoryChapters([a,b,aEnd,bEnd],undefined);
 expect(chapters).toHaveLength(2);
 expect(chapters).toContainEqual({start:a,end:aEnd});
 expect(chapters).toContainEqual({start:b,end:bEnd});
 expect(kqBedMemoryChapters([marker("sow",1),bEnd],undefined)).toEqual([{end:bEnd},{start:marker("sow",1)}]);
});
