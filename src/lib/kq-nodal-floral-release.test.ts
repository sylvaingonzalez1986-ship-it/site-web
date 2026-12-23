import {describe,expect,it} from "vitest";
import {getKqBuddieCultivationProfile} from "./kanab-quest-buddie-cultivation";
import {createKqCultureCycle,isKqCultureCycle} from "./kanab-quest-culture-cycle";
import {getKqCultureCycleBoundary,recordKqCultureCycleAction} from "./kanab-quest-culture-cycle-engine";
import {startKqGame,advanceKqStage,type KqGameState} from "./kanab-quest-game";
import {encodeKqSave,parseKqGameSave} from "./kanab-quest-persistence";
import {createKqWarehouseStarter,getKqWarehouseRunSnapshot} from "./kanab-quest-warehouse";
import {getKqPlantView,isKqPlantCheckpoint,prepareKqPlantCommand,settleKqPlantCare} from "./kq-plant-care";
import {kqNodalFloralPilotEnabled} from "./kq-nodal-floral-release";
import {previewKqHarvestMagnesium} from "./kq-harvest-magnesium";

const owner="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002";
const startAt="2026-01-02T03:04:05.000Z";
const profile=getKqBuddieCultivationProfile("HH2026-022",2);
const legacy=createKqCultureCycle({profile,businessStartedAt:startAt,plantedAt:Date.parse(startAt)});
const pilot={...legacy,plantModelVersion:2 as const};
const warehouse=getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter");
const growth=Date.parse(legacy.events[1].opensAt),end=Date.parse(legacy.events[4].closesAt)+86400000;
function until(state:KqGameState,now:number) {
 while(true){const next=getKqCultureCycleBoundary(state,now);if(!next)return state;state=next.state;}
}
function start(cycle=legacy){
 return until(startKqGame(901,{warehouse,cultivationProfile:profile,varietyCode:profile.buddieCode,cultureCycle:cycle,deckCodes:[]}),growth);
}
const gesture={expectedZoneId:"starter",expectedStageIndex:1,expectedRevision:0,expectedTick:0,expectedGeneration:"beta-tested",command:{kind:"orient" as const,key:"0",angle:.2}};
const restore=(s:unknown)=>parseKqGameSave(encodeKqSave(s));

describe("version of the fictional floral game cycle",()=>{
 it("is disabled by default and requires an explicit named server pilot",()=>{
  expect(kqNodalFloralPilotEnabled(owner,owner,undefined)).toBe(false);
  expect(kqNodalFloralPilotEnabled(owner,"*","1")).toBe(false);
  expect(kqNodalFloralPilotEnabled(owner,other,"1")).toBe(false);
  expect(kqNodalFloralPilotEnabled(owner,other+","+owner,"1")).toBe(true);
  expect(legacy.plantModelVersion).toBeUndefined();
 });
 it("chooses the model from the frozen cycle even before a first gesture; refuses legacy migration markers",()=>{
  expect(getKqPlantView(legacy,growth).study.nodalFloral).toBeUndefined();
  expect(getKqPlantView(pilot,growth).study.nodalFloral).toMatchObject({version:1,sites:{}});
  expect(isKqCultureCycle(pilot)).toBe(true);
  expect(isKqCultureCycle({...pilot,plantModelVersion:3})).toBe(false);
  expect(isKqCultureCycle({...pilot,migratedAt:startAt})).toBe(false);
  const noGestures=recordKqCultureCycleAction(until(start(pilot),end),advanceKqStage(until(start(pilot),end)),"advance",end);
  expect(noGestures.plantReceipt).toBeUndefined();
 });
 it("accepts only a checkpoint matching the locked cycle and refuses mixed schemas",()=>{
  const dot=start(pilot),base=start();
  const next=prepareKqPlantCommand(dot,growth,gesture)!;
  const old=prepareKqPlantCommand(base,growth,gesture)!;
  expect(isKqPlantCheckpoint(next.plantCare,pilot)).toBe(true);
  expect(isKqPlantCheckpoint(next.plantCare,legacy)).toBe(false);
  expect(isKqPlantCheckpoint(old.plantCare,pilot)).toBe(false);
  expect(restore({...dot,plantCare:next.plantCare})).toEqual({...dot,plantCare:next.plantCare});
  expect(restore({...base,plantCare:next.plantCare})).toBeNull();
  expect(restore({...dot,plantCare:old.plantCare})).toBeNull();
  expect(prepareKqPlantCommand({...base,plantCare:next.plantCare},growth,gesture)).toBeNull();
  expect(prepareKqPlantCommand({...dot,plantCare:next.plantCare},growth,gesture)).toEqual({...next,replayed:true});
 });
 it("replays the same new-model receipt and accounts for Mg once without increasing the tissue quota",()=>{
  const dot=start(pilot);
  const care=prepareKqPlantCommand(dot,growth,gesture)!.plantCare;
  const growing={...dot,plantCare:care};
  const offline=until(growing,end), online=until(until(growing,Date.parse(pilot.events[2].opensAt)),end);
  expect(offline).toEqual(online);
  const dry=recordKqCultureCycleAction(offline,advanceKqStage(offline),"advance",end);
  expect(dry.plantReceipt).toEqual(settleKqPlantCare(care,pilot));
  expect(restore(dry)).toEqual(dry);
  expect(restore({...dry,plantReceipt:{...dry.plantReceipt,yieldPercent:20}})).toBeNull();
  expect(dry.plantReceipt!.yieldPercent).toBeLessThanOrEqual(5);
  const result=previewKqHarvestMagnesium(dry,{zoneId:"starter",taken:16,retainLeaves:true});
  expect(result).toBeDefined();
  expect(result!.retained+result!.notReturned).toBe(16);
  expect(result!.tissues.flowers).toBeLessThanOrEqual(3*(result!.tissues.structure-1));
  expect(restore({...dry,cultureCycle:legacy})).toBeNull();
 });
});
