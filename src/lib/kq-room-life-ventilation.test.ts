import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { makeRoomLifeDb } from "../../scripts/fixtures/warehouse-room-life-db.mjs";
import { isolateKqVentilationAssets, type KqWarehouseCondition } from "./kanab-quest-warehouse-condition";
import { createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { projectKqRoomCropAdjustment } from "./kq-room-life-crop";
const code="SJ-DF16E350";

it("lie deux extracteurs identiques à deux actifs réels et conserve l’identité au déplacement",()=>{
  const units:KqWarehouseCondition={version:1,assets:[{id:"supply",kind:"device",code,quantity:3,zoneId:null,wearPercent:30,purchaseUnitCents:14900}]};
  const items=[{id:"a",code,x:2,y:0,assetId:"client-invented"},{id:"b",code,x:2,y:1}];
  let ids=0;
  const first=isolateKqVentilationAssets(items,[],units,()=>String(++ids));
  expect(first.placements.map(f=>f.assetId)).toEqual(["supply","1"]);
  expect(first.condition.assets.map(a=>[a.quantity,a.purchaseUnitCents,a.wearPercent])).toEqual([[1,14900,30],[1,14900,30],[1,14900,30]]);
  const moved=isolateKqVentilationAssets([items[1],{...items[0],x:4}],first.placements,first.condition,()=>String(++ids));
  expect(moved.placements.map(f=>f.assetId)).toEqual(["1","supply"]);
  expect(ids).toBe(2);
});

it("l’extracteur ne vieillit ni sans culture ni en coupure électrique ; sa panne retire sa ventilation",async()=>{
  const db=await makeRoomLifeDb();
  const who="64bb0f14-8fa5-4765-a271-845655e42eba", run="eb32714f-1cc2-4c80-aabf-7ddd2640cf28";
  try{
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL);");
    await db.exec(readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8"));
    await db.exec("CREATE TABLE public.room_air_test_time(t timestamptz NOT NULL);CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT t FROM public.room_air_test_time $$;");
    const initial="2026-01-01T00:00:00.000Z";
    const clock=(secs:number)=>db.query("UPDATE public.room_air_test_time SET t=$1",[new Date(Date.parse(initial)+secs*1000).toISOString()]);
    await db.query("INSERT INTO public.room_air_test_time VALUES($1)",[initial]);
    const starter=createKqWarehouseStarter(true);
    const fans=[{id:"east",assetId:"air-a",code,x:1,y:0},{id:"far",assetId:"air-b",code,x:9,y:8}];
    const layout=getKqWarehouseQuote({...starter,airPlacements:fans},starter).nextState;
    const warehouse=getKqWarehouseRunSnapshot(layout,1,"starter");
    const plan=JSON.stringify(layout);
    const expected=await db.query("SELECT public.kq_warehouse_air_service($1) r",[plan]);
    const derived=await db.query("SELECT public.kq_room_life_air_allocation($1)->'service' r",[plan]);
    expect(derived.rows).toEqual(expected.rows);
    await db.query("INSERT INTO auth.users VALUES($1)",[who]);
    await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[who]);
    await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey','handyperson')",[who]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[who]);
    await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)",[who,plan,JSON.stringify(fans.map(f=>
      ({id:f.assetId,code,kind:"device",zoneId:null,quantity:1,wearPercent:0})))]);
    const seed={warehouse,stageIndex:0,cultureCycle:{}};
    await clock(30);
    await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'starter','active',$3)",[run,who,JSON.stringify(seed)]);
    const read=async(id:string)=>(await db.query<{r:unknown}>("SELECT public.rpc_kq_room_life_read($1,$2) r",[who,id])).rows[0].r;
    expect(await read("air-a")).toMatchObject({usedSeconds:0,usableSeconds:10512000});
    await db.query("UPDATE public.kq_room_life SET usable_seconds=100 WHERE user_id=$1",[who]); // accelerated witness
    const update=(patch:object)=>db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[run,JSON.stringify({...seed,...patch})]);
    await clock(70); await update({powerOutage:true}); // 40s of service already received
    await clock(120); expect(await read("air-a")).toMatchObject({usedSeconds:40,operational:true}); // 50s skipped
    await update({powerOutage:false});
    await clock(180); expect(await read("air-a")).toMatchObject({usedSeconds:100,operational:false});
    expect(await read("air-b")).toMatchObject({usedSeconds:0,operational:true});
    await clock(210); await update({stageIndex:5}); // ends growth, freezes effects
    const delivered=(await db.query<{r:unknown}>("SELECT public.rpc_kq_room_life_crop_service($1,$2) r",[who,run])).rows[0].r;
    expect(projectKqRoomCropAdjustment(warehouse,delivered)?.potentialGrams).toBeLessThan(warehouse.estimatedHarvestGrams);
    const state=(await db.query<{r:{revision:number}}>("SELECT public.rpc_kq_room_life_read($1,'air-a') r",[who])).rows[0].r;
    const receipt=await db.query<{r:unknown}>("SELECT public.rpc_kq_room_life_repair($1,'air-a',$2,0,'9f5062cb-330c-4959-b419-c8eebc19bc46') r",[who,state.revision]);
    expect(receipt.rows[0].r).toMatchObject({operational:true,paidCents:0,usedSeconds:0});
    await clock(260); expect(await read("air-a")).toMatchObject({usedSeconds:0,operational:true});
    expect((await db.query<{state:unknown}>("SELECT state FROM public.kq_warehouse_layouts WHERE user_id=$1",[who])).rows[0].state).toEqual(layout);
  } finally {await db.close();}
},30_000);
