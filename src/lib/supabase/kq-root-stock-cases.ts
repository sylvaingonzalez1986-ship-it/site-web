import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { isKqRootNitrogen,isKqRootPK,isKqRootMg } from "../kq-root-nitrogen";
import type { KqCultureEvent } from "../kanab-quest-culture-cycle";
import type { KqBedResources } from "../kq-bed-resources";

// These cases run on the real trigger chain after the historical migrations.
function rootFixtures(db:PGlite) {
 const base=Date.parse("2026-07-01T00:00:00Z");
 const iso=(offset:number)=>new Date(base+offset*1000).toISOString();
 const clock=(offset:number)=>db.query("UPDATE fixture_storage_clock SET at_time=$1",[iso(offset)]);
 const start=async(offset:number,due:number|null,water=65,depth=0,credit=2,planned=false)=>{
  await clock(offset);
  const owner=randomUUID(),run=randomUUID(),startAt=iso(offset);
  const state={warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
   warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",
   cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:startAt,
    events:Array.from({length:5},(_,i)=>({status:"upcoming",...(planned?{opensAt:iso((i+1)*28_800)}:{})}))}};
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[owner,{version:1,floor:{columns:10,rows:10},zones:[{id:"bac",name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]}],stationPlacements:[]}]);
  await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area,feed_ready_at,feed_credit) VALUES($1,'bac',1,1,$2,$3)",
   [owner,due===null?null:iso(due),credit]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,$5,$4)`,[run,owner,state,startAt,water]);
  if(depth) await db.query(`UPDATE kq_bed_habitat_history SET gallery_tracked=true,
   gallery_top=$2,gallery_mid=$2,gallery_deep=$2 WHERE run_id=$1`,[run,depth]);
  const stock=async()=>{
   const r=(await db.query<{j:KqBedResources;ok:boolean;revision:number}>(`SELECT resource_ledger j,
    kq_resource_valid(resource_ledger) ok,revision FROM kq_living_beds WHERE active_run=$1`,[run])).rows[0];
   assert.ok(r.ok);
   return r;
  };
  const submit=async(i:number,when:number,waterPercent=water,session=db)=>{
   const reading=(await session.query<{e:KqCultureEvent}>(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
    UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid RETURNING state #> $2 AS e`,
    [run,["cultureCycle","events",String(i)],{status:"available",openedAt:iso(when),irrigation:{runId:run,zoneId:"bac",waterPercent}}])).rows[0].e;
   assert.ok(isKqRootNitrogen(reading.rootNitrogen));
   assert.ok(isKqRootPK(reading.rootPK,reading.rootNitrogen.at));
   assert.ok(isKqRootMg(reading.rootMg,reading.rootNitrogen.at));
   return reading;
  };
  const open=async(i:number,when:number,now=when,waterPercent=water)=>{
   await clock(now);
   return submit(i,when,waterPercent);
  };
  return {stock,open,submit,run,owner};
 };
 return {start,clock,iso};
}

export async function checkRootStock(db:PGlite,periods=false) {
 const {start,clock,iso}=rootFixtures(db);
 await db.exec("BEGIN");
 try {
  await db.exec("UPDATE fixture_cutover SET at_time='2026-06-01T00:00:00Z'");
  for(const delta of [-1,0,1]){
   const {open,stock}=await start(delta,0);
   const t=delta+7*4800;
   const first=await open(0,t);
   assert.equal(first.rootNitrogen!.availableBefore,18);
   const once=await stock();
   assert.deepEqual(once.j.inputs,{n:12,p:6,k:10,mg:4});
   assert.deepEqual(await open(0,t,t+3600),first);
   assert.deepEqual(await stock(),once);
   for(const [index,day] of [21,44,73].entries())await open(index+1,delta+day*4800);
   const {j}=await stock();
   assert.deepEqual(j.plant,{n:18,p:9,k:15,mg:6});
   assert.equal(j.compostSteps,2);
  }
  // Online and catch-up must settle by event time, even when the real clock
  // is already beyond the pending compost date.
  for(const late of [false,true]){
   const {open,stock}=await start(0,200);
   const old=await open(0,199,late?600:199);
   assert.equal(old.rootNitrogen!.availableBefore,6);
   assert.equal((await stock()).j.compostSteps,0);
   const next=await open(1,200,late?600:200);
   assert.deepEqual([next.rootNitrogen,next.rootPK!.p,next.rootPK!.k,next.rootMg].map(x=>x!.availableBefore),[16,8,14,5]);
   assert.equal((await stock()).j.compostSteps,2);
  }
  const residues=await start(0,20,65,0,1);
  await residues.open(0,30);
  assert.equal((await residues.stock()).j.compostSteps,0);
  for(const [water,depth,air,allowed] of [[79,0,29,false],[79,12,32,true],[80,12,30,true],
    [81,12,29,false],[41,12,50,false],[90,12,12,false]] as const){
   const {open,run}=await start(0,null,water,depth);
   const dial=(await db.query<{air:number}>(`SELECT (kq_bed_habitat_summary(b,fixture_storage_now())->>'airIndex')::int air
    FROM kq_living_beds b WHERE active_run=$1`,[run])).rows[0].air;
   const e=await open(0,0);
   assert.equal(e.rootNitrogen!.access!.air,air);
   assert.equal(dial,air);
   assert.deepEqual([e.rootNitrogen,e.rootPK!.p,e.rootPK!.k,e.rootMg].map(x=>x!.taken),allowed?[2,1,1,1]:[0,0,0,0]);
  }
  const future=await start(0,null,79,12);
  await db.query("UPDATE kq_bed_habitat_history SET slot=1 WHERE run_id=$1",[future.run]);
  assert.equal((await future.open(0,0)).rootNitrogen!.access!.galleryBonus,0);
  if(periods){
   // Identical calendar, with/without an intermediate persisted habitat sample.
   // In eight real hours the four observed levels are 57, 43, 29 and 28.
   const scenario=async(persist:boolean)=>{
    const {open,stock,run}=await start(0,null,71,0,2,true);
    if(persist){
     await clock(14400);
     await db.query("UPDATE kq_runs SET warehouse_water_percent=43,warehouse_water_at=$2 WHERE id=$1",[run,iso(14400)]);
    }
    const first=await open(0,28800,28800,28);
    assert.deepEqual(first.rootNitrogen!.access!.period,{samples:4,open:2,dry:2,wet:0,lowAir:0,slot:4,totals:[2,0,0]});
    assert.equal(first.rootNitrogen!.status,"access-limited");
    assert.deepEqual([first.rootNitrogen,first.rootPK!.p,first.rootPK!.k,first.rootMg].map(x=>x!.taken),[1,1,1,1]);
    const once=await stock();
    assert.deepEqual((await open(0,28800,28800,28)).rootNitrogen,first.rootNitrogen);
    assert.deepEqual(await stock(),once);
    const second=await open(1,57600,57600,28);
    assert.deepEqual(second.rootNitrogen!.access!.period,{samples:4,open:0,dry:4,wet:0,lowAir:0,slot:8,totals:[6,0,0]});
    assert.equal(second.rootNitrogen!.shortStreak,0);
    assert.deepEqual((await stock()).j.plant,once.j.plant);
    // Refill every two hours; the following period is entirely open.
    for(const t of [57600,64800,72000,79200]){
     await clock(t);
     await db.query("UPDATE kq_runs SET warehouse_water_percent=71,warehouse_water_at=$2 WHERE id=$1",[run,iso(t)]);
    }
    const third=await open(2,86400,86400,57);
    assert.equal(third.rootNitrogen!.access!.period!.open,4);
    assert.equal(third.rootNitrogen!.access!.period!.samples,4);
    assert.equal(third.rootNitrogen!.status,"short");
    assert.equal(third.rootNitrogen!.shortStreak,1);
    return (await stock()).j;
   };
   assert.deepEqual(await scenario(true),await scenario(false));
   // With mixed access, an empty stock still produces a real mineral shortage.
   const mixed=await start(0,null,71,0,2,true);
   const one=await mixed.open(0,28800,28800,28);
   for(const at of [28800,57600]){
    await clock(at);
    await db.query("UPDATE kq_runs SET warehouse_water_percent=71,warehouse_water_at=$2 WHERE id=$1",[mixed.run,iso(at)]);
    const e=await mixed.open(at/28800,at+28800,at+28800,28);
    assert.equal(e.rootNitrogen!.access!.period!.open,2);
    if(at===57600){
     assert.equal(e.rootNitrogen!.accessLimit,4);
     assert.equal(e.rootNitrogen!.taken,2);
     assert.equal(e.rootNitrogen!.status,"short");
     assert.equal(e.rootPK!.p.status,"short");
     assert.equal(e.rootMg!.status,"short");
    }
   }
   assert.equal(one.rootNitrogen!.taken,1);
  }
 }finally{await db.exec("ROLLBACK");}
}

// Keep the first transaction open until the second backend is actually waiting.
// In both the commit and rollback cases the persisted debit must be identical.
export async function checkRootConcurrency(db:PGlite,second:PGlite) {
 const {start,clock,iso}=rootFixtures(db);
 const pid=(await second.query<{id:number}>("SELECT pg_backend_pid() AS id")).rows[0].id;
 await db.exec("UPDATE fixture_cutover SET at_time='2026-06-01T00:00:00Z'");
 for(const finish of ["COMMIT","ROLLBACK"]){
  const {submit,stock,run}=await start(0,28800,71,0,2,true);
  for(const t of [7200,14400,21600]){
   await clock(t);
   await db.query("UPDATE kq_runs SET warehouse_water_percent=71, warehouse_water_at=$2 WHERE id=$1",[run,iso(t)]);
  }
  await clock(28800);
  const initial=await stock();
  assert.equal(initial.j.compostSteps,0);
  await db.exec("BEGIN");
  let pending:Promise<KqCultureEvent>|undefined;
  let closed=false;
  try {
   const first=await submit(0,28800,57);
   assert.equal(first.rootNitrogen!.access!.period!.open,4);
   const debit=await stock();
   pending=submit(0,28800,57,second);
   // Observe any early rejection without abandoning the pending query on failure.
   void pending.catch(()=>{});
   const deadline=Date.now()+5000;
   while(!(await db.query<{waiting:boolean}>(
    "SELECT pg_backend_pid()=ANY(pg_blocking_pids($1::int)) AS waiting",[pid])).rows[0].waiting){
    assert.ok(Date.now()<deadline,"The competing session did not wait for the root settlement");
    await new Promise(resolve=>setTimeout(resolve,10));
   }
   await db.exec(finish);
   closed=true;
   assert.deepEqual(await pending,first);
   assert.deepEqual(await stock(),debit);
   assert.deepEqual(debit.j.inputs,{n:12,p:6,k:10,mg:4});
   assert.deepEqual(debit.j.plant,{n:2,p:1,k:1,mg:1});
   assert.deepEqual(debit.j.available,{n:16,p:8,k:14,mg:5});
   assert.equal(debit.j.compostSteps,2);
  }finally{
   if(!closed)await db.exec("ROLLBACK");
   await pending?.catch(()=>{});
  }
 }
}
