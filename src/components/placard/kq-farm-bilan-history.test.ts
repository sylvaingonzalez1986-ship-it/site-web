import {expect, test} from "vitest";
import {getKqBuddieCultivationProfile} from "@/lib/kanab-quest-buddie-cultivation";
import {createKqCultureCycle,getKqCultureEventWindow} from "@/lib/kanab-quest-culture-cycle";
import {getKqCultureCycleBoundary, recordKqCultureCycleAction} from "@/lib/kanab-quest-culture-cycle-engine";
import {startKqGame, resolveKqStage, advanceKqStage, type KqGameState} from "@/lib/kanab-quest-game";
import {createKqWarehouseStarter,getKqWarehouseRunSnapshot} from "@/lib/kanab-quest-warehouse";
import {assessFarmStage} from "@/lib/kq-farm-stage-assessment";
import {getDailyCulture,dailyTourActions} from "@/lib/kq-daily-tour";
import {warehouseCycleAlerts} from "./kq-warehouse-cycle-alerts";
import {farmBilanHistory, hasRecoveredFarmBilan} from "./kq-farm-bilan-history";
const origin=Date.parse("2026-12-26T12:00:00Z"), at=new Date(origin).toISOString();
const observation=assessFarmStage({vitality:87,waterPercent:64,appliedYieldLossPercent:3});
function fixture(zoneId="z1") {
  const cultureCycle=createKqCultureCycle({profile:getKqBuddieCultivationProfile("HH2026-001",2),businessStartedAt:at,plantedAt:origin});
  cultureCycle.events[0]={...cultureCycle.events[0],status:"available",openedAt:at,closesAt:new Date(origin+86400000).toISOString()};
  return {...startKqGame(14),rulesVersion:3,phase:"rolled",warehouse:{...getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter"),zoneId},cultureCycle,dice:null,bonusDie:null} as KqGameState;
}
const settle=(s:KqGameState)=>recordKqCultureCycleAction(s,resolveKqStage(s,undefined,{observation}),"resolve",origin+1000);
test("receipt uses saved measurement only and the next server boundary opens without a confirmation",()=>{
  const old=fixture(), done=settle(old), stored=structuredClone(done);
  expect(farmBilanHistory(done)).toMatchObject([{status:"resolved",observation}]);
  expect(farmBilanHistory(done)).toEqual(farmBilanHistory(stored));
  const opened=getKqCultureCycleBoundary(done,Date.parse(done.cultureCycle!.events[1].opensAt));
  expect(opened?.state.phase).toBe("prepare"); expect(opened?.state.stageIndex).toBe(1);
  expect(farmBilanHistory(opened!.state)).toMatchObject([{status:"resolved",observation}]);
  expect(done).toEqual(stored);
});
test("ambiguous resolve recovery verifies the same persisted culture, not another zone or expired window",()=>{
  const before=fixture(), done=settle(before);
  expect(hasRecoveredFarmBilan(before,done)).toBe(true);
  expect(hasRecoveredFarmBilan(before,structuredClone(done))).toBe(true);
  expect(hasRecoveredFarmBilan(before,settle(fixture("z2")))).toBe(false);
  expect(hasRecoveredFarmBilan(before,{...done,phase:"rolled"})).toBe(false);
  expect(hasRecoveredFarmBilan(before,{...done,history:[]})).toBe(false);
  const expired=structuredClone(done);expired.cultureCycle!.events[0].status="expired";
  expect(hasRecoveredFarmBilan(before,expired)).toBe(false);
  expect(farmBilanHistory(expired)[0].observation).toBeUndefined();
});
test("old saved entries and missing observation stay unknown, never use another stage",()=>{
  const done=settle(fixture());
  const old={...done,history:[{...done.history[0],observation:undefined}]};
  expect(farmBilanHistory(old)[0].observation).toBeUndefined();
  expect(farmBilanHistory({...done,history:[{...done.history[0],stage:"Floraison"}]} as KqGameState)[0].observation).toBeUndefined();
  expect(farmBilanHistory({...done,history:[done.history[0],done.history[0]]})[0].observation).toBeUndefined();
  expect(farmBilanHistory({...done,cultureCycle:undefined})).toEqual([]);
});
test("return after an expired window preserves absence and does not invent a reading",()=>{
  const before=fixture();
  const expiration=Date.parse(before.cultureCycle!.events[0].closesAt);
  const next=getKqCultureCycleBoundary(before,expiration);
  expect(next?.kind).toBe("expire");
  expect(next?.state.xp).toBe(before.xp);
  expect(next?.state.history.at(-1)).toMatchObject({expired:true,xpGain:0,qualityDelta:0});
  expect(farmBilanHistory(next!.state)).toMatchObject([{status:"expired",observation:undefined}]);
  expect(hasRecoveredFarmBilan(before,next!.state)).toBe(false);
});

test("return after the last window never harvests until an explicit advance",()=>{
  const ready=settle(fixture());
  ready.stageIndex=4;
  ready.cultureCycle!.events=ready.cultureCycle!.events.map((event,index)=>({...event,status:index===4?"expired":"resolved"}));
  const prior=structuredClone(ready);
  expect(getKqCultureCycleBoundary(ready,origin+90*86400000)).toBeNull();
  expect(ready.cultureCycle!.harvestedAt).toBeUndefined();
  expect(ready).toEqual(prior);
  const afterUserAdvance=recordKqCultureCycleAction(ready,advanceKqStage(ready),"advance",origin+90*86400000);
  expect(afterUserAdvance.stageIndex).toBe(5);
  expect(afterUserAdvance.cultureCycle!.harvestedAt).toBe(new Date(origin+90*86400000).toISOString());
  expect(ready).toEqual(prior);
});

test("a fresh visit after two missed windows exposes only the current real action and preserves the unobserved journal",()=>{
  const first=fixture();
  const expired1=getKqCultureCycleBoundary(first,Date.parse(first.cultureCycle!.events[0].closesAt))!;
  const open1=getKqCultureCycleBoundary(expired1.state,getKqCultureEventWindow(expired1.state.cultureCycle!,1).opensAt)!;
  const expired2=getKqCultureCycleBoundary(open1.state,Date.parse(open1.state.cultureCycle!.events[1].closesAt))!;
  const readyAt=getKqCultureEventWindow(expired2.state.cultureCycle!,2).opensAt;
  const opened=getKqCultureCycleBoundary(expired2.state,readyAt)!;
  const current=structuredClone(opened.state);
  const receipts=farmBilanHistory(current);
  expect(current.stageIndex).toBe(2); expect(current.phase).toBe("prepare");
  expect(current.xp).toBe(first.xp);
  expect(receipts.map(row=>({status:row.status,observation:row.observation}))).toEqual([
    {status:"expired",observation:undefined},{status:"expired",observation:undefined},
  ]);
  expect(current.history.map(row=>({expired:row.expired,xpGain:row.xpGain,qualityDelta:row.qualityDelta,situation:row.situation}))).toEqual([
    {expired:true,xpGain:0,qualityDelta:0,situation:"Étape non observée"},
    {expired:true,xpGain:0,qualityDelta:0,situation:"Étape non observée"},
  ]);
  const runId="c0a00002-0000-4000-8000-000000000002", zoneId="z1";
  // A genuinely settled receipt from another run is still not an action on a new browser.
  const done=settle(fixture("z2")), doneId="c0a00001-0000-4000-8000-000000000001";
  const actions=getDailyCulture([{runId,zoneId,state:current},{runId:doneId,zoneId:"z2",state:done}],new Date(readyAt).toISOString())!;
  expect(actions.map(row=>({runId:row.runId,eventId:row.eventId,kind:row.kind}))).toEqual([{runId,eventId:current.cultureCycle!.events[2].id,kind:"bilan"}]);
  expect(dailyTourActions(actions,null,null,undefined).map(row=>row.kind)).toEqual(["culture"]);
  const project=(id:string,z:string,state:KqGameState)=>({runId:id,zoneId:z,buddieCode:state.varietyCode,phase:state.phase,stageIndex:state.stageIndex,startedAt:at,cultureCycle:state.cultureCycle});
  expect(warehouseCycleAlerts([project(runId,zoneId,current),project(doneId,"z2",done)],readyAt).map(row=>({zoneId:row.zoneId,label:row.label}))).toEqual([{zoneId,label:"Étape à vérifier"}]);
  expect(current).toEqual(opened.state); expect(farmBilanHistory(current)).toEqual(receipts);
});
