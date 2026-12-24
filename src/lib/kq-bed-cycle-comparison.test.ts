import {describe,it,expect} from "vitest";
import {kqComparableCycles,kqCyclePairs,kqCycleComparisonRows} from "./kq-bed-cycle-comparison";
import {kqBedMemoryChapters} from "./kq-bed-cycle-memory";
const mk=(kind:"sow"|"close",day:number,runId:string,values:object={})=>({kind,at:new Date(Date.UTC(2026,0,day)).toISOString(),runId,...values});
describe("Comparaison de cycles enregistrés",()=>{
 it("selects only chronological, nonoverlapping completed runs and keeps active/partial untouched",()=>{
  const markers=[mk("sow",1,"a",{water:0,worms:0}),mk("close",3,"a",{water:30}),mk("sow",4,"b",{water:40}),mk("close",6,"b",{water:50,worms:0}),mk("sow",7,"c"),mk("close",8,"orphan")];
  const cycles=kqComparableCycles(kqBedMemoryChapters(markers,undefined));
  expect(cycles.map(c=>c.start.runId)).toEqual(["b","a"]);
  const pairs=kqCyclePairs(cycles);expect(pairs).toHaveLength(1);
  expect(pairs[0]).toMatchObject({older:{start:{runId:"a"}},newer:{start:{runId:"b"}}});
  expect(kqCycleComparisonRows(pairs[0],"start")[0]).toMatchObject({before:0,after:40,delta:40,max:100});
  expect(kqCycleComparisonRows(pairs[0],"end")[1]).toMatchObject({before:null,after:0,delta:null});
 });
 it("does not join overlapping or invalid runs",()=>{
  const cycles=kqComparableCycles(kqBedMemoryChapters([mk("sow",1,"a"),mk("sow",2,"b"),mk("close",3,"a"),mk("close",4,"b"),mk("close",5,"broken"),mk("sow",6,"broken")],undefined));
  expect(cycles.map(c=>c.start.runId)).toEqual(["b","a"]);
  expect(kqCyclePairs(cycles)).toEqual([]);
 });
 it("exposes adjacent pairs across three closed cycles, never creates a fourth",()=>{
  const markers=[mk("sow",1,"a"),mk("close",2,"a"),mk("sow",3,"b"),mk("close",4,"b"),mk("sow",5,"c"),mk("close",6,"c")];
  const pairs=kqCyclePairs(kqComparableCycles(kqBedMemoryChapters(markers,undefined)));
  expect(pairs.map(p=>[p.older.start.runId,p.newer.start.runId])).toEqual([["b","c"],["a","b"]]);
 });
});
