import {describe,expect,it} from "vitest";
import {writeFileSync} from "node:fs";
import {createKqIncidentCalendarV2,isKqIncidentCalendarV2,KQ_CALENDAR_V2_CAUSES,kqIncidentCalendarV2PilotEnabled,kqIncidentCalendarV2ClockReady} from "./kq-incident-calendar-v2";
import {createKqIncidentState} from "./kanab-quest-incidents";
import {kqIncidentArrival,kqIncidentArrivals} from "./kanab-quest-incident-schedule";
describe("Calendrier V2 privé et équilibrage des situations du jeu",()=>{
 it("a near-identical expected event budget to legacy, no evidence-only conditions, 0 to 2 independent windows",()=>{
  const counts=[0,0,0],legacy=[0,0],families=new Set<string>(),dates=new Set<number>();let startingPressure=0,arrivals=0;
  for(let seed=0;seed<20000;seed++){
   const plan=createKqIncidentCalendarV2(seed,10,100)!;
   expect(isKqIncidentCalendarV2(plan,seed)).toBe(true);
   counts[plan.arrivals.length]++;
   const old=kqIncidentArrival({...createKqIncidentState(10),seedKey:seed,extendedSchedule:true,soilSchedule:true,nutritionNeedsEvidence:true},10);
   legacy[old&&KQ_CALENDAR_V2_CAUSES.some(cause=>cause===old.cause)?1:0]++;
   for(const a of plan.arrivals){
    expect(KQ_CALENDAR_V2_CAUSES).toContain(a.cause);
    expect(a.day).toBeGreaterThanOrEqual(13);expect(a.day).toBeLessThanOrEqual(97);
    families.add(a.cause);dates.add(a.day);expect([15,30]).toContain(a.initialPressure);startingPressure+=a.initialPressure;arrivals++;
   }
   if(plan.arrivals.length===2){
    expect(plan.arrivals[1].day-plan.arrivals[0].day).toBeGreaterThanOrEqual(4);
    expect(plan.arrivals[1].cause).not.toBe(plan.arrivals[0].cause);
   }
  }
  expect(counts[0]/20000).toBeGreaterThan(.69);expect(counts[0]/20000).toBeLessThan(.75);
  expect(counts[2]/20000).toBeGreaterThan(.02);expect(counts[2]/20000).toBeLessThan(.04);
  const mean=(counts[1]+2*counts[2])/20000;
  expect(Math.abs(mean-legacy[1]/20000)).toBeLessThan(.035);
  expect(Math.abs(startingPressure/arrivals-19)).toBeLessThan(.5);
  expect(families.size).toBe(5);expect(dates.size).toBeGreaterThan(70);
  if(process.env.KQ_INCIDENT_CALENDAR_DISTRIBUTION)writeFileSync(process.env.KQ_INCIDENT_CALENDAR_DISTRIBUTION,JSON.stringify({seedCount:20000,counts,legacyTransmissible:legacy[1],newPlannedArrivals:arrivals,mean,meanStartingPressure:startingPressure/arrivals,distinctDays:dates.size,families:[...families]},null,2));
 });
 it("does not reroll and does not add a schedule to old saves",()=>{
  const plan=createKqIncidentCalendarV2(42,1,94)!;
  expect(createKqIncidentCalendarV2(42,1,94)).toEqual(plan);
  expect(kqIncidentArrivals({...createKqIncidentState(1),seedKey:42,calendarV2:plan},2)).toEqual(plan.arrivals);
  const legacy={...createKqIncidentState(1),seedKey:14,soilSchedule:true as const,extendedSchedule:true as const};
  expect(kqIncidentArrivals(legacy,1)).toEqual([kqIncidentArrival(legacy,1)]);
 });
 it("refuses shorter/inconsistent bounds, altered events and unauthorised pilot",()=>{
  expect(createKqIncidentCalendarV2(1,20,21)).toBeNull();
  const seed=Array.from({length:100},(_,i)=>i).find(i=>createKqIncidentCalendarV2(i,1,94)!.arrivals.length===1)!;
  const plan=createKqIncidentCalendarV2(seed,1,94)!;
  expect(isKqIncidentCalendarV2({...plan,arrivals:[{...plan.arrivals[0],day:plan.arrivals[0].day+1}]},seed)).toBe(false);
  expect(isKqIncidentCalendarV2({...plan,arrivals:[{...plan.arrivals[0],cause:"MAGNESIUM"}]},seed)).toBe(false);
  expect(isKqIncidentCalendarV2({...plan,arrivals:[{...plan.arrivals[0],initialPressure:100}]},seed)).toBe(false);
  const owner="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  expect(kqIncidentCalendarV2PilotEnabled(owner,owner,"1")).toBe(true);
  for(const [a,b] of [["*","1"],[owner,"0"],[owner,undefined],[undefined,"1"]] as const)expect(kqIncidentCalendarV2PilotEnabled(owner,a,b)).toBe(false);
 });
});

it("requires both clocks to have switched before the new run",()=>{
 expect(kqIncidentCalendarV2ClockReady(1000,900,950)).toBe(true);
 expect(kqIncidentCalendarV2ClockReady(1000,1000,1000)).toBe(true);
 expect(kqIncidentCalendarV2ClockReady(1000,undefined,950)).toBe(false);
 expect(kqIncidentCalendarV2ClockReady(1000,900,undefined)).toBe(false);
 expect(kqIncidentCalendarV2ClockReady(1000,1001,950)).toBe(false);
 expect(kqIncidentCalendarV2ClockReady(1000,900,1001)).toBe(false);
});
