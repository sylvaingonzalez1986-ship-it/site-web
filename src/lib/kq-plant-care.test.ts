import { baseLeaves, branches, sectionImpact } from "../components/placard/kq-four-study";
import { createKqFlower } from "./kanab-quest-battle";
import { expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { applyKqPlayerRunAction } from "./supabase/kanab-quest-backend";
const {service,clock}=vi.hoisted(()=>({service:vi.fn(),clock:vi.fn()}));
vi.mock("./supabase/admin",()=>({createSupabaseServiceClient:service}));
vi.mock("./supabase/kanab-quest-culture-cycle-backend",()=>({settleKqCultureCycles:clock}));
vi.mock("./supabase/kanab-quest-staff-backend",()=>({settleKqStaffIfAvailable:vi.fn()}));
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "./kanab-quest-culture-cycle";
import { getKqCultureCycleBoundary, recordKqCultureCycleAction } from "./kanab-quest-culture-cycle-engine";
import { advanceKqStage, getKqHarvestBreakdown, getKqRunProjection, resolveKqStage, startKqGame, type KqGameState } from "./kanab-quest-game";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { getKqPlantView, isKqPlantRequest, prepareKqPlantCommand, settleKqPlantCare, type KqPlantCommand, type KqPlantRequest } from "./kq-plant-care";
import { projectKqRoomCropAdjustment } from "./kq-room-life-crop";

const origin="2026-01-02T03:04:05.000Z";
const profile=getKqBuddieCultivationProfile("HH2026-022",2);
const cycle=createKqCultureCycle({profile,businessStartedAt:origin,plantedAt:Date.parse(origin)});
const warehouse=getKqWarehouseRunSnapshot(createKqWarehouseStarter(),1,"starter");
const start=startKqGame(901,{warehouse,cultivationProfile:profile,varietyCode:profile.buddieCode,cultureCycle:cycle,deckCodes:[]});
const growth=Date.parse(cycle.events[1].opensAt), bloom=Date.parse(cycle.events[2].opensAt), harvest=Date.parse(cycle.events[4].opensAt);
function until(state:KqGameState,now:number) {
  while (true) {
    const next=getKqCultureCycleBoundary(state,now);
    if (!next) return state;
    state=next.state;
  }
}
const open=until(start,growth);
const request: KqPlantRequest={expectedZoneId:"starter",expectedStageIndex:1,expectedRevision:0,expectedTick:0,expectedGeneration:"beta-tested",command:{kind:"section",key:"0",level:1}};
const care=prepareKqPlantCommand(open,growth,request)!.plantCare;
const restore=(state:unknown)=>parseKqGameSave(encodeKqSave(state));
const lateCut=harvest-Math.max(1,Math.floor((harvest-bloom)/24));
function withGestures(state:KqGameState,at:number,commands:KqPlantCommand[]) {
  state=until(state,at);
  for(const command of commands){
    const view=getKqPlantView(state.cultureCycle!,at,state.plantCare);
    const next=prepareKqPlantCommand(state,at,{...request,expectedStageIndex:state.stageIndex,
      expectedRevision:view.revision,expectedTick:view.tick,command});
    expect(next,"command "+JSON.stringify(command)).not.toBeNull();
    state={...state,plantCare:next!.plantCare};
  }
  return state;
}

it("contrôle l'étape, la fenêtre, la zone, la cible et la révision, sans créditer les répétitions",()=>{
  expect(restore({...open,plantCare:care})).toEqual({...open,plantCare:care});
  for (const invalid of [{...request,study:{}},{...request,command:{...request.command,quality:4}},
    {...request,command:{kind:"orient",key:"__proto__",angle:1}},{...request,command:{kind:"orient",key:"0",angle:2}}])
    expect(isKqPlantRequest(invalid)).toBe(false);
  for (const invalid of [{...request,expectedStageIndex:2},{...request,expectedZoneId:"other"},
    {...request,expectedRevision:1},{...request,command:{kind:"thin" as const,key:"0"}}])
    expect(prepareKqPlantCommand(open,growth,invalid)).toBeNull();
  for (const state of [{...open,cultureDead:true},{...open,rulesVersion:2 as const},{...open,cultureCycle:{...cycle,migratedAt:origin}}])
    expect(prepareKqPlantCommand(state,growth,request)).toBeNull();
  for (const now of [growth-1,harvest,NaN]) expect(prepareKqPlantCommand(open,now,request)).toBeNull();
  expect(prepareKqPlantCommand({...open,plantCare:care},bloom,request)).toEqual({plantCare:care,replayed:true});
  expect(prepareKqPlantCommand({...open,plantCare:care},growth,{...request,command:{kind:"defoliate",id:"base@0"}})).toBeNull();
  expect(restore({...open,plantCare:{...care,revision:0}})).toBeNull();
  expect(restore({...open,plantCare:{...care,last:{tick:30,command:request.command}}})).toBeNull();
  expect(restore({...open,plantCare:{...care,entries:[care.last]}})).toBeNull();
});

it("rattrape les rendez-vous expirés et fige le même bilan une fois avant le séchage",()=>{
  const growing={...open,plantCare:care};
  const late=Date.parse(cycle.events[4].closesAt)+86400000;
  const offline=until(growing,late), online=until(until(growing,bloom),late);
  expect(offline).toEqual(online);
  expect(getKqPlantView(cycle,late,care)).toEqual(getKqPlantView(cycle,harvest,care));
  expect(offline).toMatchObject({stageIndex:4,phase:"resolved"});
  const dry=recordKqCultureCycleAction(offline,advanceKqStage(offline),"advance",late);
  expect(dry.plantReceipt).toEqual(settleKqPlantCare(care,dry.cultureCycle));
  expect(restore(dry)).toEqual(dry);
  expect(restore({...dry,plantReceipt:{...dry.plantReceipt,yieldPercent:20}})).toBeNull();
  const ready=resolveKqStage({...dry,phase:"rolled",dice:[6,6,6]});
  const control=advanceKqStage({...ready,plantReceipt:undefined,plantCare:undefined});
  const result=advanceKqStage(ready);
  expect(result.quality).toBe(Math.max(0,control.quality+dry.plantReceipt!.qualityPoints));
  expect(result.care).toEqual(control.care);
  expect(createKqFlower(result).cannabinoidReport).toEqual(createKqFlower(control).cannabinoidReport);
  expect(createKqFlower(result).terpeneReport).toEqual(createKqFlower(control).terpeneReport);
  expect(result.harvestGrams).toBe(getKqRunProjection(ready).harvestGrams);
  expect(getKqHarvestBreakdown(result).reconciledRoom).toBe(true);
  expect(advanceKqStage(result)).toBe(result);
  expect(restore(result)).toEqual(result);
});

it("compare à la même lumière, sans prime d’adoption et avec coût des coupes tardives",()=>{
  const conduct=(at:number,commands:KqPlantCommand[])=>{
    const state=withGestures(open,at,commands);
    return settleKqPlantCare(state.plantCare!,state.cultureCycle);
  };
  const neutral=conduct(growth,[.2,0].map(angle=>({kind:"orient",key:"0",angle})));
  expect(neutral).toMatchObject({yieldPercent:0,qualityPoints:0});
  const severe=conduct(lateCut,["0","1","2","3"].map(key=>({kind:"section",key,level:0})));
  expect(severe).toMatchObject({yieldPercent:-100,qualityPoints:-2,mass:0});
  const partial=conduct(lateCut,[{kind:"section",key:"0",level:0}]);
  expect(partial.mass).toBeLessThan(partial.controlMass);
  expect(partial.yieldPercent).toBeCloseTo((partial.mass/partial.controlMass-1)*100,3);
  const tie=conduct(growth,[{kind:"orient",key:"3",angle:-.6},{kind:"orient",key:"2",angle:-.5}]);
  expect(tie.yieldPercent).toBeLessThanOrEqual(5);
  expect(tie.controlMass).toBe(neutral.controlMass);
});

it("conserve le potentiel après panne et sépare les grammes perdus au séchage",()=>{
  const cut=withGestures(open,lateCut,[{kind:"section",key:"0",level:0}]);
  const dry=advanceKqStage(until(cut,Date.parse(cycle.events[4].closesAt)));
  const ready=resolveKqStage({...dry,phase:"rolled",dice:[6,6,6]});
  const room=projectKqRoomCropAdjustment(warehouse,{lighting:{zoneId:"starter",plannedSeconds:120,missingSeconds:60}})!;
  const result=advanceKqStage(ready,undefined,room);
  expect(restore(result)).toEqual(result);
  expect(result.roomHarvestReceipt).toMatchObject({missingLightingPercent:50});
  expect(restore({...result,roomHarvestReceipt:{...result.roomHarvestReceipt,potentialGrams:1e6}})).toBeNull();
  const detail=getKqHarvestBreakdown(result);
  expect(detail).toMatchObject({energyAdjustmentGrams:0,reconciledRoom:true});
  expect(detail.grossHarvestGrams).toBeLessThanOrEqual(room.potentialGrams);
  const control=advanceKqStage({...ready,plantCare:undefined,plantReceipt:undefined},undefined,room);
  const expected=getKqHarvestBreakdown(control).grossHarvestGrams*result.plantReceipt!.mass/result.plantReceipt!.controlMass;
  expect(Math.abs(detail.grossHarvestGrams-expected)).toBeLessThanOrEqual(.1);
  expect(result.harvestGrams!).toBeLessThan(control.harvestGrams!);
  const spoiled=advanceKqStage({...ready,cultureCycle:{...cycle,dryingAir:{version:1,cells:4,stillCells:4,spoilagePermille:50}}},undefined,room);
  expect(spoiled.cultureCycle!.spoiledDryGrams).toBeGreaterThan(0);
  expect(spoiled.harvestGrams!+spoiled.cultureCycle!.spoiledDryGrams!).toBeCloseTo(result.harvestGrams!,1);
  expect(advanceKqStage(spoiled,undefined,room)).toBe(spoiled);
  expect(getKqHarvestBreakdown(spoiled)).toMatchObject({energyAdjustmentGrams:0,reconciledRoom:true,
    cultivationAdjustmentGrams:detail.cultivationAdjustmentGrams,dryingLossGrams:spoiled.cultureCycle!.spoiledDryGrams});
});

it("effeuiller entièrement avant la floraison ne crée ni gramme ni carte ni séchage",async()=>{
  const {study}=getKqPlantView(cycle,growth);
  const leaves=[...baseLeaves(study),...branches(study).flatMap(b=>b.leaves)];
  let state=open;
  for (const {id} of leaves) {
    const next=prepareKqPlantCommand(state,growth,{...request,expectedRevision:state.plantCare?.revision??0,command:{kind:"defoliate",id}});
    expect(next).not.toBeNull();
    state={...state,plantCare:next!.plantCare};
  }
  const at=Date.parse(cycle.events[4].closesAt);
  const expired=until(state,at);
  const result=recordKqCultureCycleAction(expired,advanceKqStage(expired),"advance",at);
  expect(result).toMatchObject({plantReceipt:{mass:0,yieldPercent:-100},phase:"complete",cultureDead:true,harvestGrams:0});
  expect(result.cultureCycle?.dryingReadyAt).toBeUndefined();
  expect(()=>createKqFlower(result)).toThrow();
  expect(restore(result)).toEqual(result);
  expect(getKqRunProjection(result).tier).toBe("Récolte perdue");

  // Real terminal SQL, including the campaign guard and cycle trigger. Only
  // the ancillary business settlement, identity and transport are fixtures.
  const owner=randomUUID(),run=randomUUID(),db=new PGlite();
  try {
    await db.exec(`CREATE TYPE kq_run_status AS ENUM ('active','completed','abandoned');
      CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid,campaign_id uuid,status kq_run_status,
        state jsonb,integrity_code text,completed_at timestamptz,updated_at timestamptz);
      CREATE TABLE kq_flowers(run_id uuid);
      CREATE FUNCTION kq_business_settle(uuid) RETURNS void LANGUAGE sql AS 'SELECT';`);
    const install=async(file:string,name:string)=>{
      const source=readFileSync("supabase/migrations/"+file+".sql","utf8");
      const sql=source.match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+name+"\\([\\s\\S]*?\\$\\$;","i"))![0];
      await db.exec(sql);
    };
    await install("20261010000100_kq_culture_care","kq_care_state_valid");
    await install("20261010000100_kq_culture_care","rpc_kq_update_run_state");
    await db.exec("ALTER FUNCTION rpc_kq_update_run_state(uuid,uuid,timestamptz,text,jsonb,jsonb) RENAME TO kq_update_run_before_campaign");
    await install("20261013000200_kq_shared_campaigns","rpc_kq_update_run_state");
    await install("20261205001600_kq_culture_play_windows","kq_culture_cycle_action_guard");
    await db.exec("CREATE TRIGGER cycle_guard BEFORE UPDATE OF state ON kq_runs FOR EACH ROW EXECUTE FUNCTION kq_culture_cycle_action_guard()");
    await db.query("INSERT INTO kq_runs VALUES($1,$2,NULL,'active',$3,NULL,NULL,now())",[run,owner,JSON.stringify(expired)]);
    const read=async()=> (await db.query("SELECT state,status,updated_at::text,'starter' warehouse_zone_id FROM kq_runs")).rows[0];
    const query={eq:vi.fn().mockReturnThis(),select:vi.fn().mockReturnThis(),maybeSingle:async()=>({data:await read()})};
    const rpc=vi.fn(async(name:string,args:Record<string,unknown>)=>{
      expect(name).toBe("rpc_kq_update_run_state");
      expect(args.p_flower).toBeNull();
      const {rows}=await db.query<{r:unknown}>("SELECT rpc_kq_update_run_state($1,$2,$3,$4,$5,$6) r",[
        args.p_user_id,args.p_run_id,args.p_expected_updated_at,args.p_action,JSON.stringify(args.p_next_state),args.p_flower]);
      return {data:rows[0].r};
    });
    service.mockReturnValue({from:()=>query,rpc});
    clock.mockResolvedValue({serverNow:new Date(at).toISOString()});
    const submit=()=>applyKqPlayerRunAction(owner,run,"advance",{expectedZoneId:"starter",expectedStageIndex:4,dryingMethod:"net-dry-trim"});
    expect(await submit()).toMatchObject({persistedFlower:null,state:{cultureDead:true,stageIndex:4,harvestGrams:0}});
    expect(await read()).toMatchObject({status:"abandoned"});
    expect((await db.query("SELECT * FROM kq_flowers")).rows).toHaveLength(0);
    expect(await submit()).toMatchObject({persistedFlower:null,replayed:true});
    expect(rpc).toHaveBeenCalledTimes(1);
  } finally {await db.close();}
},30000);

it("une ramification née après la taille peut être éclaircie une fois, sans réapparition",()=>{
  const growing=until({...open,plantCare:care},bloom);
  const thin={...request,expectedStageIndex:growing.stageIndex,expectedTick:18,expectedRevision:1,command:{kind:"thin" as const,key:"0:2"}};
  const removed=prepareKqPlantCommand(growing,bloom,thin)!.plantCare;
  const next={...growing,plantCare:removed};
  expect(restore(next)).toEqual(next);
  expect(prepareKqPlantCommand(next,bloom,{...thin,expectedRevision:2})).toBeNull();
  const after=getKqPlantView(cycle,harvest,removed);
  expect(branches(after.study).some(b=>b.key==="0:2")).toBe(false);
  expect(branches(after.study).some(b=>b.key==="0:3")).toBe(true);
  expect(restore({...growing,plantCare:{...removed,last:{...removed.last,tick:removed.last.tick-1}}})).toBeNull();
});

it("une coupe attend le nouvel aperçu si les fleurs ont évolué sans changement d’étape ni de révision",()=>{
  const at=(tick:number)=>bloom+Math.ceil((tick-18)*(harvest-bloom)/12);
  const a=until(open,at(20)),b=until(a,at(21));
  expect(a.stageIndex).toBe(2);
  expect(b.stageIndex).toBe(a.stageIndex);
  const cut:KqPlantRequest={...request,expectedStageIndex:a.stageIndex,expectedTick:20,command:{kind:"section",key:"0",level:0}};
  const atTwenty=getKqPlantView(cycle,at(20)).study,atTwentyOne=getKqPlantView(cycle,at(21)).study;
  expect(atTwentyOne).not.toEqual(atTwenty);
  expect(sectionImpact(atTwentyOne,"0",0).leaves).toBe(2);
  expect(prepareKqPlantCommand(b,at(21),cut)).toBeNull();
  const saved=prepareKqPlantCommand(a,at(20),cut)!.plantCare;
  expect(prepareKqPlantCommand({...b,plantCare:saved},at(21),cut)).toEqual({plantCare:saved,replayed:true});
  expect(prepareKqPlantCommand(b,at(21),{...cut,expectedTick:21})?.plantCare.last.tick).toBe(21);
});
