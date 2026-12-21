import {randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import type {PGlite} from "@electric-sql/pglite";
import {expect} from "vitest";
import type {KqBedResources} from "../kq-bed-resources";

type Reading={at:number;wanted:number;taken:number};
export async function exerciseMgGameTrial(db:PGlite,layout:object,anchor:string,
 day:(n:number)=>Promise<string>,clock:(t:string)=>Promise<void>,server=false,singleBedTrial=false){
 if(!server)await db.exec(readFileSync("specs/bac-magnesium-provenance/recette-rangement.sql","utf8"));
 const basil=randomUUID();
 const tidySql=server?"SELECT public.rpc_kq_medium($1,$2,$3)":"SELECT mg_game_trial.tidy($1,$2,$3)";
 const layoutWithDryer={...layout,postHarvestLayout:1,dryingClimate:{heat:false,dehumidify:false,airflow:true},
  serviceZones:[{id:"filet",kind:"drying",deviceCode:"SJ-DRYIT90",x:1,y:1,width:1,height:1}]};
 const setup=async(cover:boolean,tracked=true,enrol?:"new"|"already-planted")=>{
  await clock(anchor);
  const owner=randomUUID(),crop=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,server?layoutWithDryer:layout]);
  await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',1,1)",[owner]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,70,$4)`,[crop,owner,{stageIndex:1,phase:"prepare",
   warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}}},anchor]);
  await db.query(`UPDATE kq_living_beds SET resource_ledger=
   jsonb_set(jsonb_set(jsonb_set(resource_ledger,'{opening,mg}','8'),'{available,mg}','0'),'{plant,mg}','8')
   WHERE user_id=$1 AND zone_id='bac' AND active_run=$2`,[owner,crop]);
  if(enrol){
   const cutoff=new Date(Date.parse(anchor)+(enrol==="new"?-1:1)*3600000).toISOString();
   const expiry=new Date(Date.now()+86400000).toISOString();
   await db.query("DELETE FROM public.kq_mg_residue_trial_bed");
   await db.query("INSERT INTO public.kq_mg_residue_trial_bed(user_id,zone_id,starts_at,expires_at) VALUES($1,'bac',$2,$3)",[owner,cutoff,expiry]);
  }
  if(server){
   const initial={stageIndex:4,phase:"resolved",warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2,estimatedHarvestGrams:250},
    warehousePreparations:{bac:{used:{}}}};
   await db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",[crop,initial]);
   await db.query(`UPDATE kq_living_beds SET companion_state=$2,companion_mineral_at=$3
    WHERE user_id=$1 AND zone_id='bac'`,[owner,{at:anchor,plants:[]},anchor]);
   const book=async(grams:number)=>db.query(`UPDATE kq_runs SET state=$2
      || jsonb_build_object('cultureCycle',jsonb_build_object('harvestedAt',$3::text,'dryingReadyAt',$3::text,'dryingClimate',
       public.kq_drying_load_projection('{"heat":false,"dehumidify":false,"airflow":true}', $4::int,300,10)))
      WHERE id=$1`,[crop,{...initial,warehouse:{...initial.warehouse,estimatedHarvestGrams:grams},stageIndex:5,phase:"prepare",requestedDryingMethod:"net-dry-trim",
       ...(tracked?{mgResidueCandidate:{version:1,leaves:2,total:8}}:{})},anchor,grams]);
   await expect(book(4000)).rejects.toThrow("kq_drying_method_no_space");
   expect(await lot(crop)).toBeUndefined();
   await book(250);
   expect((await db.query("SELECT state FROM kq_runs WHERE id=$1",[crop])).rows[0])
    .toMatchObject({state:{bedReleasedForDrying:true}});
   expect((await db.query<{present:boolean}>("SELECT state ? 'mgResidueCandidate' present FROM kq_runs WHERE id=$1",[crop])).rows[0].present).toBe(false);
  }else await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[crop]);
  const {rows:[bed]}=await db.query<{revision:number;cycles:number;resource_ledger:KqBedResources}>(
   "SELECT revision,cycles,resource_ledger FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[owner]);
  expect(bed.resource_ledger.exports.mg).toBe(8);
  if(tracked&&!server)await db.query("INSERT INTO mg_game_trial.receipt(user_id,zone_id,run_id,bed_cycle,points) VALUES($1,'bac',$2,$3,2)",[owner,crop,bed.cycles]);
  if(!cover)await db.query("UPDATE public.kq_living_beds SET covered=true WHERE user_id=$1 AND zone_id='bac'",[owner]);
  const key=randomUUID();
  const command={action:"bed-tidy",zoneId:"bac",expectedRevision:bed.revision,cover};
  await db.query(tidySql,[owner,key,command]);
  await db.query(tidySql,[owner,key,command]);
  await expect(db.query(tidySql,[owner,key,{...command,cover:!cover}]))
   .rejects.toThrow("kq_medium_replay");
  await db.query(`UPDATE kq_bed_habitat_history SET closed_at=$2,rest_anchor_at=$2,rest_slot=0,
   rest_anchor_slot=0,water_last=70,air_last=58,pockets='{"water":[70,70,70]}'
   WHERE user_id=$1 AND zone_id='bac'`,[owner,anchor]);
  await db.query(`UPDATE kq_living_beds SET companion_state=$2,companion_mineral_at=$3,
   companion_mineral_started_at=$3,companion_mineral_carry=$4
   WHERE user_id=$1 AND zone_id='bac'`,[owner,{at:anchor,sharedWater:70,sharedAir:58,fresh:0,processed:0,fragments:0,plants:[
    {id:basil,species:"basil",position:0,container:"bed",plantedAt:anchor,age:1,biomass:17,water:null,
     stage:"seedling",flowers:0,cover:15,roots:14}]},anchor,{[basil]:{mg:999}}]);
  return {owner,crop};
 };
 const run=async(owner:string,at:string)=>{
  await clock(at);
  return db.query<{v:{status:string;ticks:number}}>(server?"SELECT public.kq_settle_rest_companion_minerals_v1($1,'bac',$2) v":"SELECT mg_game_trial.advance($1,'bac',$2) v",[owner,at]).then(r=>r.rows[0].v);
 };
 const lot=async(crop:string)=>db.query<{disposition:string;deadline:string|null}>(
  server?"SELECT disposition,deadline::text FROM public.kq_bed_magnesium_residue_receipts WHERE run_id=$1":"SELECT disposition,deadline::text FROM mg_game_trial.receipt WHERE run_id=$1",[crop]).then(r=>r.rows[0]);
 const ledger=async(owner:string)=>db.query<{j:KqBedResources}>(
  "SELECT resource_ledger j FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[owner]).then(r=>r.rows[0].j);
 const history=async(owner:string)=>(await db.query<{at:string;wanted:number;taken:number}>(`
  SELECT at_time::text at,coalesce((receipt#>>'{plants,0,demand,mg}')::int,0) wanted,
    coalesce((receipt#>>'{plants,0,taken,mg}')::int,0) taken
  FROM public.kq_bed_companion_mineral_receipts WHERE user_id=$1 ORDER BY at_time`,[owner])).rows
  .map<Reading>(r=>({...r,at:Date.parse(r.at)}));
 if(singleBedTrial){
  const disabled=await setup(true);
  expect(await lot(disabled.crop)).toBeUndefined();
  const old=await setup(true,true,"already-planted");
  expect(await lot(old.crop)).toBeUndefined();
  const selected=await setup(true,true,"new");
  const pending=await lot(selected.crop);
  expect(pending).toMatchObject({disposition:"kept"});
  const other=await setup(true);
  expect(await lot(other.crop)).toBeUndefined();
  const cutoff=async(owner:string,zone:string)=>(await db.query<{v:string|null}>(
   "SELECT public.rpc_kq_mg_residue_trial_cutoff($1,$2)::text v",[owner,zone])).rows[0].v;
  expect(await cutoff(selected.owner,"bac")).toBeTruthy();
  expect(await cutoff(selected.owner,"autre")).toBeNull();
  expect(await cutoff(other.owner,"bac")).toBeNull();
  await expect(db.query(`INSERT INTO public.kq_mg_residue_trial_bed(user_id,zone_id,starts_at,expires_at)
   VALUES($1,'bac',now(),now()+interval '1 day')`,[other.owner])).rejects.toThrow("kq_mg_residue_trial_bed_pkey");
  const last=await day(12);
  await run(selected.owner,last);
  expect(await lot(selected.crop)).toMatchObject({disposition:"released"});
  const cooked=await ledger(selected.owner);
  expect(cooked.exports.mg).toBe(6);
  expect(cooked.available.mg+(cooked.companionUptake?.mg??0)).toBe(2);
  expect((await history(selected.owner)).filter(r=>r.at<Date.parse(pending.deadline!)).every(r=>r.taken===0)).toBe(true);
  expect((await ledger(other.owner)).exports.mg).toBe(8);
  return;
 }
 const frequent=await setup(true), offline=await setup(true), packed=await setup(false), legacy=await setup(true,false);
 const removed=server?await setup(true):undefined;
 if(removed){
  await clock(await day(1));
  const {rows:[current]}=await db.query<{revision:number}>(
   "SELECT revision FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[removed.owner]);
  const key=randomUUID();
  await db.query("SELECT public.rpc_kq_medium($1,$2,$3)",[removed.owner,key,
   {action:"bed-mulch-remove",zoneId:"bac",expectedRevision:current.revision,expectedCents:0,expectedMinutes:30}]);
  expect(await lot(removed.crop)).toMatchObject({disposition:"outside"});
 }
 if(server){
  const recycled=await setup(true);
  await clock(await day(1));
  const before=await lot(recycled.crop);
  const {rows:[current]}=await db.query<{revision:number}>(`UPDATE kq_living_beds SET worms=true
   WHERE user_id=$1 AND zone_id='bac' RETURNING revision`,[recycled.owner]);
  const receiptKey=randomUUID(), command={action:"bed-recycle",zoneId:"bac",expectedRevision:current.revision};
  await db.query("SELECT public.rpc_kq_medium($1,$2,$3)",[recycled.owner,receiptKey,command]);
  const {rows:[bed]}=await db.query<{feed:string}>(
   "SELECT feed_ready_at::text feed FROM kq_living_beds WHERE user_id=$1 AND zone_id='bac'",[recycled.owner]);
  const after=await lot(recycled.crop);
  expect(Date.parse(after.deadline!)).toBe(Math.max(Date.parse(before.deadline!),Date.parse(bed.feed)));
  expect(Date.parse(after.deadline!)).toBeGreaterThan(Date.parse(before.deadline!));
  await db.query("SELECT public.rpc_kq_medium($1,$2,$3)",[recycled.owner,receiptKey,command]);
  expect(await lot(recycled.crop)).toEqual(after);
  expect(await run(recycled.owner,before.deadline!)).toMatchObject({status:"ok"});
  expect((await ledger(recycled.owner)).exports.mg).toBe(8);
  expect((await history(recycled.owner)).every(item=>item.taken===0)).toBe(true);

  const reseeded=await setup(true);
  const seedAt=await day(4), afterAt=await day(7), nextRun=randomUUID();
  await run(reseeded.owner,seedAt);
  await clock(seedAt);
  // This fixture isolates a Mg shortage, not an exhausted substrate. A bed
  // with zero agronomic reserve rightly refuses the next sowing.
  await db.query("UPDATE kq_living_beds SET reserve=1 WHERE user_id=$1 AND zone_id='bac'",[reseeded.owner]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,'bac',$3,$4,70,$4)`,[nextRun,reseeded.owner,{stageIndex:1,phase:"prepare",
    warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
    cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:seedAt,
     events:Array.from({length:5},()=>({status:"upcoming"}))}},seedAt]);
  const opening=async(i:number,at:string)=>{
   await clock(at);
   await db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
    UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid`,
    [nextRun,["cultureCycle","events",String(i)],{status:"available",openedAt:at,
     irrigation:{runId:nextRun,zoneId:"bac",waterPercent:70}}]);
   return db.query<{v:{availableBefore:number;taken:number}}>(
    "SELECT state#>ARRAY['cultureCycle','events',$2::text,'rootMg'] v FROM kq_runs WHERE id=$1",[nextRun,i]).then(r=>r.rows[0].v);
  };
  expect(await opening(0,seedAt)).toMatchObject({availableBefore:0,taken:0});
  expect(await lot(reseeded.crop)).toMatchObject({disposition:"kept"});
  const afterRoot=await opening(1,afterAt);
  expect(afterRoot.availableBefore).toBeGreaterThan(0);
  expect(afterRoot.taken).toBeGreaterThan(0);
  expect(await lot(reseeded.crop)).toMatchObject({disposition:"released"});
  const done=await ledger(reseeded.owner);
  expect(done.exports.mg).toBe(6);
  expect(done.available.mg+done.plant.mg+(done.companionUptake?.mg??0)).toBe(2);
  expect(await opening(1,afterAt)).toEqual(afterRoot);
  expect(await ledger(reseeded.owner)).toEqual(done);
 }
 const last=await day(12);
 const deadline=(await lot(offline.crop)).deadline!;
 expect(deadline).toBeTruthy();
 expect(await lot(packed.crop)).toMatchObject({disposition:"outside",deadline:null});
 expect(await lot(legacy.crop)).toBeUndefined();
 expect((await ledger(offline.owner)).available.mg).toBe(0);
 for(let d=1;d<=12;d++)expect(await run(frequent.owner,await day(d))).toMatchObject({status:"ok",ticks:1});
 expect(await run(offline.owner,last)).toMatchObject({status:"ok",ticks:12});
 const receipts=await history(offline.owner);
 expect(receipts).toEqual(await history(frequent.owner));
 const prior=receipts.filter(item=>item.at<Date.parse(deadline));
 expect(prior.some(item=>item.wanted>0)).toBe(true);
 expect(prior.every(item=>item.taken===0)).toBe(true);
 const cooked=await ledger(offline.owner);
 expect(cooked.exports.mg).toBe(6);
 expect(cooked.companionUptake!.mg).toBeGreaterThan(0);
 expect(cooked.available.mg+(cooked.companionUptake?.mg??0)).toBe(2);
 expect(receipts.filter(item=>item.at>=Date.parse(deadline)).reduce((sum,item)=>sum+item.taken,0))
  .toBe(cooked.companionUptake?.mg??0);
 expect(await lot(offline.crop)).toMatchObject({disposition:"released",deadline});
 expect(await run(offline.owner,last)).toMatchObject({status:"ok",ticks:0});
 expect(await ledger(offline.owner)).toEqual(cooked);
 for(const owner of [packed.owner,legacy.owner,...(removed?[removed.owner]:[])]){
  expect(await run(owner,last)).toMatchObject({status:"ok",ticks:12});
  expect((await ledger(owner)).exports.mg).toBe(8);
  expect((await history(owner)).every(item=>item.taken===0)).toBe(true);
 }
}
