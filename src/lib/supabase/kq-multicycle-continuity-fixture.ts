import {randomUUID} from "node:crypto";
import {writeFileSync} from "node:fs";
import type {PGlite} from "@electric-sql/pglite";
import {expect} from "vitest";
import {privateBedCycle,type CycleAction} from "../kq-private-bed-cycle";
import {createKqWarehouseStarter,getKqWarehouseQuote} from "../kanab-quest-warehouse";
import {isKqBedResources} from "../kq-bed-resources";
import type {KqMediumSnapshot} from "../kq-medium-recipes";

/** Synthetic continuity witness on the installed migration chain; no live data. */
export type ContinuityOptions={start?:string; cycles?:number; recycling?:"off"|"kept"|"outside"};
export async function checkMulticycleContinuity(db:PGlite,options:ContinuityOptions={}) {
 const [owner,card]=[randomUUID(),randomUUID()];
 const start=options.start??(await db.query<{x:string}>("SELECT date_trunc('milliseconds',clock_timestamp())::text x")).rows[0].x;
 const starter=createKqWarehouseStarter();
 const plan=getKqWarehouseQuote({...starter,preparedAreaM2:5,postHarvestLayout:1 as const,
  dryingClimate:{heat:false,dehumidify:false,airflow:true},
  zones:[{...starter.zones[0],optionCodes:["SIM-SUBSTRATE-01"],id:"bac",name:"Bac",buddieCode:"HH2026-022",x:3,y:4,width:1,height:1}],
  serviceZones:[{id:"filet",name:"Filet",kind:"drying" as const,deviceCode:"SJ-DRYIT90",x:1,y:4,width:1,height:1}]},starter).nextState;
 await db.query("UPDATE fixture_storage_clock SET at_time=$1",[start]);
 await db.query("INSERT INTO lottery_card_definitions VALUES($1,'HH2026-022')",[card]);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,plan]);
 const medium=async(command:object|null=null,key:string|null=null)=>(await db.query<{x:KqMediumSnapshot}>(
  "SELECT rpc_kq_medium($1,$2,$3) x",[owner,key,command])).rows[0].x;
 const lots=async()=>(await db.query<{flower_id:string;original_units:number;receipt:{units:number;transferredAt:string}}>(
  "SELECT flower_id,original_units,state->'dryingTransfer' receipt FROM kq_storage_lots WHERE user_id=$1 ORDER BY flower_id",[owner])).rows;
 const row=async()=>(await db.query<{active_run:string|null;cycles:number;reserve:number;care_due:boolean;valid:boolean}>(
  "SELECT active_run,cycles,reserve,care_due,kq_resource_valid(resource_ledger) valid FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[owner])).rows[0];
 const snapshots=[];
 const rounds=options.cycles??3;
 const recyclingRows=async()=>(await db.query<{bed_cycle:number;points:Record<string,number>;released:Record<string,number>;disposition:string;next_at:string|null;work:number}>(
  "SELECT bed_cycle,points,released,disposition,next_at::text,work FROM kq_bed_recycling_v3_receipts WHERE user_id=$1 AND zone_id='bac' ORDER BY bed_cycle",[owner])).rows;
 const runIds:string[]=[];
 const observe=async(label:string)=>{
  const s=await medium(),b=s.livingSoil!.beds.bac,r=await row();
  expect(r.valid).toBe(true);
  expect(isKqBedResources(b.resources)).toBe(true);
  expect(b.cycles).toBe(r.cycles);
  return {label,at:(await db.query<{at:string}>("SELECT at_time::text at FROM fixture_storage_clock")).rows[0].at,
   cashCents:s.cashCents,workMinutes:s.livingSoil!.mulchWorkMinutes??null,reserve:r.reserve,revision:b.revision,
   cycles:r.cycles,activeRun:r.active_run,careDue:r.care_due,resources:b.resources,
   markers:b.cycleMemory??[],recycling:b.recyclingV3??null,lots:await lots(),receipts:await recyclingRows()};
 };
 // A fixed seed and one forward-only fixture clock. No bed replacement.
 for(let cycle=1;cycle<=rounds;cycle++){
  const run=randomUUID();runIds.push(run);
  const c=privateBedCycle(db,{owner,run,card,start,plan,rootCheckpoints:true,...(options.recycling?{recyclingV3:true as const}:{})});
  const act=async(kind:CycleAction)=>{try{return await c.action(kind,randomUUID());}catch(e){throw new Error(`${options.recycling??"continuity"} cycle ${cycle} action ${kind}: ${(e as Error).message}`,{cause:e});}};
  if(cycle===1){
   await act("fill");await act("worms");
   const before=await medium(),bed=before.livingSoil!.beds.bac,key=randomUUID();
   const command={action:"bed-mulch",zoneId:"bac",material:"leaves",origin:"buy",expectedRevision:bed.revision,expectedCents:500,expectedMinutes:30};
   const after=await medium(command,key);
   expect(after.cashCents).toBe(before.cashCents-500);
   expect(after.livingSoil!.mulchWorkMinutes).toBe(before.livingSoil!.mulchWorkMinutes!-30);
   expect(after.livingSoil!.beds.bac.timeline?.events.at(-1)).toMatchObject({kind:"mulch",cost:{cents:500,minutes:30}});
   expect(await medium(command,key)).toEqual(after);
   expect((await db.query<{n:number}>("SELECT count(*)::int n FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2",[owner,key])).rows[0].n).toBe(1);
   if(options.recycling){
    expect((await db.query<{ok:boolean}>("SELECT kq_bed_recycling_v3_enroll($1,'bac') ok",[owner])).rows[0].ok).toBe(true);
    // Same initialization and root witness in all three fictitious scenarios.
    if(options.recycling==="off")await db.query("DELETE FROM kq_bed_recycling_v3_policy WHERE user_id=$1 AND zone_id='bac'",[owner]);
   }
  }
  const before=await observe("before-sow");
  expect(before.cycles).toBe(cycle-1);expect(before.activeRun).toBeNull();
  await act("sow");
  const sow=await observe("sow");
  expect(sow.activeRun).toBe(run);expect(sow.cycles).toBe(cycle-1);
  expect(sow.markers.filter(m=>m.kind==="sow"&&m.runId===run)).toHaveLength(1);
  expect(sow.resources?.opening).toEqual(before.resources?.opening);
  expect(sow.lots).toEqual(before.lots);
  for(const old of runIds.slice(0,-1)){
   expect(sow.markers.filter(m=>m.runId===old).map(m=>m.kind)).toEqual(["sow","close"]);
  }
  for(let stage=0;stage<5;stage++){
   await act("water-next");expect((await c.status()).state?.stageIndex).toBe(stage);
   await act("roll");await act("resolve");
  }
  const picked=await observe("close");
  expect(picked.markers.filter(m=>m.kind==="close"&&m.runId===run)).toHaveLength(1);
  await act("net");await act("dry");await act("roll");await act("resolve");await act("finish");
  if(cycle===1)await act("shelf"); // existing fixture installs test jars, not a purchase
  const complete=await observe("before-store");
  expect(complete.cycles).toBe(cycle);expect(complete.activeRun).toBeNull();
  expect(complete.lots).toHaveLength(cycle-1);
  const receipt=await act("store");
  expect(receipt?.units).toBeGreaterThan(0);expect(receipt?.replayed).toBe(false);
  const stored=await observe("stored");
  expect(stored.cashCents).toBe(complete.cashCents);
  expect(stored.lots).toHaveLength(cycle);
  expect(stored.lots.find(l=>l.flower_id===receipt!.flowerId)).toMatchObject({original_units:receipt!.units,receipt:{units:receipt!.units}});
  expect(stored.lots.filter(l=>l.flower_id!==receipt!.flowerId)).toEqual(complete.lots);
  expect(await act("store")).toEqual({...receipt,replayed:true});
  expect(await observe("stored")).toEqual(stored);
  const tidyKey=randomUUID(),tidy={action:"bed-tidy",zoneId:"bac",expectedRevision:stored.revision,cover:options.recycling==="kept"||options.recycling==="off"};
  await medium(tidy,tidyKey);const ready=await observe("ready");
  expect(ready.careDue).toBe(false);expect(ready.cycles).toBe(cycle);
  expect(ready.cashCents).toBe(stored.cashCents);expect(ready.lots).toEqual(stored.lots);
  await medium(tidy,tidyKey);expect(await observe("ready")).toEqual(ready);
  const tidyReceipts=(await db.query<{n:number}>("SELECT count(*)::int n FROM kq_medium_receipts WHERE user_id=$1 AND request_key=$2",[owner,tidyKey])).rows[0].n;
  expect(tidyReceipts).toBe(1);
  snapshots.push({cycle,run,before,sow,picked,complete,stored,ready,receipt,tidyReceipts});
  if(options.recycling&&process.env.KQ_RECYCLING_COMPARISON_REPORT)writeFileSync(process.env.KQ_RECYCLING_COMPARISON_REPORT+"."+options.recycling+".partial",JSON.stringify({snapshots},null,2));
 }
 const final=await observe("final");
 expect(final.markers.map(m=>[m.runId,m.kind])).toEqual(runIds.flatMap(id=>[[id,"sow"],[id,"close"]]));
 expect(final.lots).toHaveLength(rounds);
 if(!options.recycling&&process.env.KQ_CONTINUITY_REPORT)writeFileSync(process.env.KQ_CONTINUITY_REPORT,JSON.stringify({
  scope:"isolated fictitious three-cycle fixture; no external or production data",clock:"forward fixture clock",snapshots,final,
  missing:["public sow endpoint (seed row inserted by fixture; database triggers executed)","public acquisition and price of drying/storage infrastructure (fixture equipment)","V4 experimental mineral trail and senescence activation, recycling not enrolled", "physical observations or gram-equivalent interpretation of resource points"],
 },null,2));
 return {snapshots,final};
}
