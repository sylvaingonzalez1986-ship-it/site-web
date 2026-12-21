import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { isKqBedResources, type KqBedResources } from "../kq-bed-resources";
import {exerciseMgResidueTrial} from "./kq-mg-residue-trial-fixture";

export async function exerciseResourceLedger(db: PGlite, layout: object, otherSession?:()=>PGlite) {
 const owner=randomUUID();
 const read=async()=> {
  const {rows:[{ledger}]}=await db.query<{ledger:KqBedResources}>(
   "select resource_ledger ledger from kq_living_beds where user_id=$1",[owner]);
  expect(isKqBedResources(ledger)).toBe(true);
  return ledger;
 };
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,layout]);
 await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',4,1)",[owner]);
 const initial=await read();
 const zero={n:0,p:0,k:0,mg:0};
 expect(initial.opening).toEqual({n:60,p:30,k:50,mg:20});
 expect(isKqBedResources({...initial,available:zero})).toBe(false);
 expect(isKqBedResources({...initial,version:2})).toBe(false);
 for(let c=0;c<4;c++){
  const run=randomUUID();
  const now=(await db.query<{at:string}>("select fixture_storage_now()::text at")).rows[0].at;
  const day=(i:number)=>new Date(Date.parse(now)+(i-4)*1000).toISOString();
  const cycle={rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:day(0),
   events:Array.from({length:5},()=>({status:"upcoming"}))};
  await db.query("UPDATE kq_living_beds SET care_due=false,residue_pending=false WHERE user_id=$1",[owner]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,65,$4)`,[run,owner,{
    warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},stageIndex:1,
    phase:"prepare",cultureCycle:cycle},day(0)]);
  const open=(i:number)=>db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
   UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid`,
   [run,["cultureCycle","events",String(i)],{status:"available",openedAt:day(i),irrigation:{runId:run,zoneId:"bac",waterPercent:65}}]);
  if(c===1)expect((await read()).available).toEqual({n:19,p:9,k:18,mg:6});
  for(let i=0;i<4;i++){
   await open(i);
   const sealed=await read();
   await open(i);
   expect(await read()).toEqual(sealed);
  }
  if(c===0) await exerciseMgResidueTrial(db,await read(),otherSession);
  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
 }
 expect(await read()).toMatchObject({available:zero,slow:zero,plant:zero,inputs:zero,exports:initial.opening});
 const projected=async()=>(await db.query<{j:KqBedResources}>(
  "select kq_living_bed_snapshot($1)#>'{beds,bac,resources}' j",[owner])).rows[0].j;
 await db.query("update kq_living_beds set feed_ready_at=now()-interval '1 hour', feed_credit=1 where user_id=$1",[owner]);
 const residueBefore=await read();
 expect(await projected()).toMatchObject({available:zero,inputs:zero});
 expect(await projected()).toMatchObject({available:zero,inputs:zero});
 expect(await read()).toEqual(residueBefore);
 await db.query("update kq_living_beds set feed_ready_at=null where user_id=$1",[owner]);
 expect(await read()).toEqual(residueBefore);
 await db.query("update kq_living_beds set feed_ready_at=now()-interval '1 hour', feed_credit=2 where user_id=$1",[owner]);
 const settled=await read();
 const compost={n:12,p:6,k:10,mg:4};
 expect(await projected()).toMatchObject({available:compost,inputs:compost,projected:true});
 expect(await read()).toEqual(settled);
 await db.query("update kq_living_beds set reserve=2,feed_ready_at=null where user_id=$1",[owner]);
 expect(await read()).toMatchObject({available:compost,inputs:compost,compostSteps:2});
 // A physical deletion cascades to both receipt tables. Even the doses
 // delivered after the last sample remain in the bed, exactly once.
 const run=randomUUID();
 const clock=(await db.query<{at:string}>("select least(clock_timestamp(),fixture_storage_now())::text at")).rows[0].at;
 const at=(hours:number)=>new Date(Date.parse(clock)-hours*3600000).toISOString();
 const plantedAt=at(36);
 await db.query("update kq_living_beds set care_due=false,residue_pending=false where user_id=$1",[owner]);
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,65,$4)`,[run,owner,{
   warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
   stageIndex:1,phase:"prepare",cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt,
    events:Array.from({length:5},()=>({status:"upcoming"}))}},plantedAt]);
 const deliver=(hours:number,product:string)=>db.query(`UPDATE kq_runs SET warehouse_nutrition_product=$2,
  warehouse_nutrition_at=$3,warehouse_nutrition_extra_minutes=0 WHERE id=$1`,[run,"WAREHOUSE-NUTRITION-"+product,at(hours)]);
 await deliver(30,"BASE");
 await deliver(24,"SUPPLEMENT");
 await db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
  UPDATE kq_runs SET state=jsonb_set(state,'{cultureCycle,events,0}',$2) FROM guard WHERE id=$1::uuid`,
  [run,{status:"available",openedAt:at(20),irrigation:{runId:run,zoneId:"bac",waterPercent:65}}]);
 expect((await read()).available).toEqual({n:18,p:5,k:9,mg:6});
 await deliver(16,"BASE");
 await deliver(10,"SUPPLEMENT");
 const beforeDelete=await projected();
 expect(beforeDelete.available).toEqual({n:26,p:5,k:9,mg:9});
 const remove=()=>db.query("delete from kq_runs where id=$1 returning id",[run]);
 expect((await remove()).rows).toHaveLength(1);
 expect((await db.query(`select run_id from kq_root_n_deliveries where run_id=$1
  union all select run_id from kq_root_mg_deliveries where run_id=$1`,[run])).rows).toHaveLength(0);
 expect((await read()).available).toEqual(beforeDelete.available);
 expect((await remove()).rows).toHaveLength(0);
 expect((await read()).available).toEqual(beforeDelete.available);
}

export async function exerciseReactiveTopdress(db:PGlite,layout:object) {
 const owner=randomUUID(),run=randomUUID();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,layout]);
 await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',1,1)",[owner]);
 const deposit=async()=>db.query("select rpc_kq_medium($1,$2,$3)",[owner,randomUUID(),{action:"bed-topdress",
  zoneId:"bac",expectedRevision:(await db.query<{revision:number}>("select revision from kq_living_beds where user_id=$1",[owner])).rows[0].revision,
  material:"terralba-comfrey",origin:"buy",expectedCents:790,expectedMinutes:30}]);
 await deposit();
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,fixture_storage_now(),30,fixture_storage_now())`,[run,owner,{
   warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare"}]);
 const {rows:[result]}=await db.query<{dry:number;wet:number;split:number;mixed:number}>(`
  WITH seed AS (
   SELECT jsonb_populate_record(h,'{"pockets":{"water":[55,55,55]}}') h,
   jsonb_populate_record(r,jsonb_build_object('warehouse_water_percent',55,'warehouse_water_at',b.topdress_until)) r,
   kq_game_elapsed_deadline(h.since,21600*4,rpc_kq_game_clock_cutover()) mid,
   kq_game_elapsed_deadline(h.since,21600*8,rpc_kq_game_clock_cutover()) finish FROM kq_bed_habitat_history h
   JOIN kq_runs r ON r.id=h.run_id JOIN kq_living_beds b ON b.active_run=r.id WHERE h.run_id=$1
  ), stage AS MATERIALIZED (
   SELECT *,kq_bed_habitat_project(h,r,65,mid) moistened,
    kq_bed_habitat_project(jsonb_populate_record(h,'{"pockets":{"water":[30,30,30]}}'),
     jsonb_populate_record(r,'{"warehouse_water_percent":30}'),65,mid) drought FROM seed
  )
  SELECT coalesce(((drought).topdress_work->>'wet')::int,0) dry,
   ((kq_bed_habitat_project(h,r,65,finish)).topdress_work->>'wet')::int wet,
   ((kq_bed_habitat_project(moistened,r,65,finish)).topdress_work->>'wet')::int split,
   ((kq_bed_habitat_project(jsonb_populate_record(drought,'{"pockets":{"water":[55,55,55]}}'),r,65,finish)).topdress_work->>'wet')::int mixed FROM stage`,[run]);
 expect(result.wet).toBe(result.split);
 expect(result.dry).toBe(0);
 expect(result.mixed).toBeGreaterThan(result.dry);
 expect(result.mixed).toBeLessThan(result.wet);
 await db.query("update fixture_storage_clock set at_time=(select topdress_until from kq_living_beds where user_id=$1)",[owner]);
 const layer=async()=>(await db.query<{pct:number}>(`select (kq_bed_topdress_layer(b,fixture_storage_now())->>'decomposedPercent')::int pct
   from kq_living_beds b where user_id=$1`,[owner])).rows[0].pct;
 expect(await layer()).toBeLessThan(100);
 await expect(deposit()).rejects.toThrow("kq_bed_topdress_present");
 await db.query(`update fixture_storage_clock set at_time=(select kq_game_elapsed_deadline(topdress_since,
  4*kq_game_elapsed_seconds(topdress_since,topdress_until,rpc_kq_game_clock_cutover())+1,rpc_kq_game_clock_cutover())
  from kq_living_beds where user_id=$1)`,[owner]);
 expect(await layer()).toBe(100);
 await deposit();
 expect((await db.query("select topdress_returned_n::int n,topdress_returned_p::int p,topdress_returned_k::int k from kq_living_beds where user_id=$1",[owner])).rows[0])
  .toEqual({n:5,p:4,k:8});
 // Seven previously sealed points and the five from the old deposit.
 await db.query("update kq_living_beds set nitrogen_sealed=nitrogen_sealed+7 where user_id=$1",[owner]);
 await db.query(`update kq_bed_habitat_history set closed_at=fixture_storage_now(),nitrogen_cut_run=run_id,
  nitrogen_cut_total=12 where run_id=$1`,[run]);
 await db.query("update kq_runs set status='completed' where id=$1",[run]);
 const saved=async()=>(await db.query<{reserve:number;ledger:KqBedResources}>(
  "select reserve,resource_ledger ledger from kq_living_beds where user_id=$1",[owner])).rows[0];
 const after=await saved();
 expect(isKqBedResources(after.ledger)).toBe(true);
 expect(after).toMatchObject({reserve:1,ledger:{savedN:12,inputs:{n:12},available:{n:6}}});
 await db.query("update kq_runs set status='completed' where id=$1",[run]);
 expect(await saved()).toEqual(after);
}

// The biology fixture proves how access is paid. Here a paid unit meets a
// one-point shortfall at the last stage of a four-reading catch-up.
export async function exerciseMycoLedger(db:PGlite,layout:object) {
 const owner=randomUUID(),run=randomUUID();
 const at=(await db.query<{at:string}>("select fixture_storage_now()::text at")).rows[0].at;
 const openedAt=new Date(Date.parse(at)+1000).toISOString();
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
 await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,layout]);
 await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',4,1)",[owner]);
 const events=Array.from({length:5},()=>({status:"upcoming"}));
 await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
  VALUES($1,$2,'bac',$3,$4,65,$4)`,[run,owner,{
   warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},warehousePreparations:{bac:{used:{}}},
   stageIndex:1,phase:"prepare",cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:at,events}},at]);
 await db.query(`update kq_bed_habitat_history set mycorrhiza=jsonb_build_object('runId',run_id,
  'appliedAt',since,'state','established','progress',6,'sampledP',0,'eligibleP',0,'mobilizedP',0),
  food_web=jsonb_build_object('run',run_id,'accessP',1,'version',1,'inputs',128,'host',3,'soil',120,
   'organic',0,'dormant',1,'fungi',ARRAY[0,0,0],'fauna',0,'residues',0,'respired',0,'symbiosis',4,
   'exports',0,'deaths',0,'droppings',0,'grazed',0,'paid',4) where run_id=$1`,[run]);
 await db.query(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
  UPDATE kq_runs SET state=jsonb_set(state,'{cultureCycle,events}',$2) FROM guard WHERE id=$1::uuid`,
  [run,JSON.stringify(events.map((e,i)=>i===4?e:{status:"available",openedAt,irrigation:{runId:run,zoneId:"bac",waterPercent:65}}))]);
 const {rows:[{ledger}]}=await db.query<{ledger:KqBedResources}>(
  "select resource_ledger ledger from kq_living_beds where user_id=$1",[owner]);
 expect(isKqBedResources(ledger)).toBe(true);
 expect(ledger).toMatchObject({mycoTakenP:1,slow:{p:17},available:{p:0},plant:{p:13},inputs:{p:0}});
}
