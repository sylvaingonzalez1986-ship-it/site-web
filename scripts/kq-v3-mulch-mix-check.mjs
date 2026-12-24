/* Local PGlite fixture only. Invoke with the seed exported by Bac-Leon's V2 harness. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {randomUUID} from "node:crypto";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
const __dirname=path.dirname(fileURLToPath(import.meta.url));

(async()=>{
 const file=process.argv[2];if(!file)throw Error("Supply isolated fixture seed .tar");
 const db=new PGlite({loadDataDir:new Blob([fs.readFileSync(file)])});
 const one=async(s,args=[])=>(await db.query(s,args)).rows[0];
 const migration=async(name)=>db.exec(fs.readFileSync(path.join(__dirname,"../supabase/migrations/",name+".sql"),"utf8"));
 try{
  assert((await one("SELECT to_regclass('public.fixture_storage_clock') IS NOT NULL AND to_regclass('public.fixture_cutover') IS NOT NULL AS ok")).ok);
  for(const name of ["20261223160500_kq_companion_rest_projection","20261223170500_kq_bed_fungi_floor"]){await migration(name);}
  const old=await one("SELECT user_id,zone_id,public.kq_bed_mulch_release(b,public.fixture_storage_now()) release FROM public.kq_living_beds b WHERE mulch_code IS NOT NULL LIMIT 1");
  await migration("20261223220000_kq_bed_mulch_mix_v3");
  const grants=await one(`SELECT has_function_privilege('authenticated','public.kq_bed_mulch_mix_stock(uuid,jsonb)','execute') stock,
   has_function_privilege('authenticated','public.kq_bed_mulch_mix_quote(int,jsonb)','execute') quote,
   has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') rpc,
   has_function_privilege('service_role','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') service`);
  assert.deepEqual(grants,{stock:false,quote:false,rpc:false,service:true});
  if(old){assert.deepEqual((await one("SELECT mulch_mix,public.kq_bed_mulch_release(b,public.fixture_storage_now()) release FROM public.kq_living_beds b WHERE user_id=$1 AND zone_id=$2",[old.user_id,old.zone_id])),{mulch_mix:null,release:old.release});}
  const owner=randomUUID(),other=randomUUID(),z="bac";
  const call=async(cmd,key=randomUUID(),u=owner)=>(await one("SELECT public.rpc_kq_medium($1,$2,$3) snapshot",[u,key,cmd])).snapshot;
  const layout={version:1,floor:{columns:10,rows:10},zones:[{id:z,name:"Bac",active:true,x:3,y:4,width:1,height:1,optionCodes:["SIM-SUBSTRATE-01"]}],stationPlacements:[]};
  for(const u of [owner,other]){
   await one("INSERT INTO public.kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000) RETURNING user_id",[u]);
   await one("INSERT INTO public.kq_warehouse_layouts(user_id,state) VALUES($1,$2) RETURNING user_id",[u,layout]);
   await call({action:"bed-fill",zoneId:z,expectedArea:1,expectedCents:12900},randomUUID(),u);
  }
  const state=async(u=owner)=>one(`SELECT revision,mulch_mix,mulch_code,
    (SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1)::int cash,
    (SELECT coalesce(jsonb_object_agg(code,units+loose/100::numeric),'{}') FROM public.kq_bed_mulch_stock WHERE user_id=$1) stock,
    (SELECT count(*)::int FROM public.kq_medium_receipts WHERE user_id=$1) receipts,
    (SELECT state FROM public.kq_staff_accounts WHERE user_id=$1) staff
    FROM public.kq_living_beds WHERE user_id=$1 AND zone_id=$2`,[u,z]);
  const before=await state(),unrelated=await state(other);
  const parts=[{material:"leaves",percent:50,origin:"buy"},{material:"straw",percent:50,origin:"buy"}];
  const q=(await one("SELECT public.kq_bed_mulch_mix_quote(1,$1) q",[parts])).q;
  assert.equal(q.cents,950);assert.equal(q.minutes,60);
  const cmd={action:"bed-mulch-mix",zoneId:z,expectedRevision:before.revision,parts,expectedCents:q.cents,expectedMinutes:q.minutes};
  const key=randomUUID();
  await assert.rejects(call({...cmd,expectedCents:949}),/kq_medium_price/);
  await assert.rejects(call({...cmd,parts:[parts[0],{...parts[1],percent:75}]}),/kq_bed_mulch_mix_invalid/);
  assert.deepEqual(await state(),before);
  await call(cmd,key);
  const after=await state();
  assert.equal(after.cash,before.cash-950); assert.equal(after.revision,before.revision+1);
  assert.equal(after.receipts,before.receipts+1); assert.deepEqual(after.stock,{leaves:0.5,straw:0.5});
  assert.equal(after.mulch_mix.pct,50);
  await call(cmd,key);assert.deepEqual(await state(),after);
  await assert.rejects(call(cmd),/kq_bed_plan_changed/);
  await assert.rejects(call({...cmd,expectedCents:500},key),/kq_medium_replay/);
  assert.deepEqual(await state(),after); assert.deepEqual(await state(other),unrelated);
  await call({action:"bed-mulch-remove",zoneId:z,expectedRevision:after.revision,expectedCents:0,expectedMinutes:30});
  const removed=await state();assert.equal(removed.mulch_mix,null);assert.deepEqual(removed.stock,{leaves:0.5,straw:0.5});
  const stock=parts.map(p=>({...p,origin:"stock"}));await call({...cmd,expectedRevision:removed.revision,parts:stock,expectedCents:0,expectedMinutes:30});
  const reused=await state();assert.equal(reused.cash,removed.cash);assert.deepEqual(reused.stock,{leaves:0,straw:0});
  assert.equal(reused.mulch_mix.pct,50);
  // Server-side stock refusal must roll back even when the first part can be paid.
  const unstocked=await state(other);
  await assert.rejects(call({...cmd,expectedRevision:unstocked.revision,
   parts:[parts[0],{...parts[1],origin:"stock"}],expectedCents:500,expectedMinutes:30},randomUUID(),other),/kq_medium_stock/);
  assert.deepEqual(await state(other),unstocked);
  // Start a manual active crop using the ordinary fixture entry.
  const run=randomUUID();
  await one(`INSERT INTO public.kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
    VALUES($1,$2,$3,$4,public.fixture_storage_now(),75,public.fixture_storage_now()) RETURNING id`,
    [run,other,z,{warehouse:{version:2,zoneId:z,activeAreaM2:1,preparationVersion:2},warehousePreparations:{[z]:{used:{}}},stageIndex:1,phase:"prepare"}]);
  const active=await state(other);
  const akey=randomUUID();
  await call({...cmd,expectedRevision:active.revision},akey,other);
  const aafter=await state(other);
  const cover=(await one("SELECT state->'livingBedMulch' AS cover FROM public.kq_runs WHERE id=$1",[run])).cover;
  assert.equal(cover.slow,aafter.mulch_mix.slow);assert.equal(aafter.cash,active.cash-950);
  await call({...cmd,expectedRevision:active.revision},akey,other);assert.deepEqual(await state(other),aafter);
  console.log("V3 mixed mulch: old bed, invalid quote, exact purchase, unique debit, replay, independent player, removal, fractional stock reuse, stock rejection, active culture and grants passed");
 }finally{await db.close();}
})().catch(err=>{console.error(err.message,err.where);process.exit(1);});
