import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { parseKqMediumRequest,type KqMediumSnapshot } from "../kq-medium-recipes";
const db=new PGlite(), user=randomUUID(), small=randomUUID(), large=randomUUID(), control=randomUUID(), wet=randomUUID();
const setup=(name:string)=>db.exec(readFileSync("supabase/migrations/"+name+".sql","utf8"));
const buy=(model:string,expectedCents:number)=>({action:"buy-olla",model,expectedCents});
const fill=(model:string,zoneId:string)=>({action:"fill-olla",model,zoneId});
async function open(command?:object,key=command?randomUUID():null){
 return (await db.query<{s:KqMediumSnapshot}>("SELECT rpc_kq_medium($1,$2,$3) s",[user,key,command??null])).rows[0].s;
}
beforeAll(async()=>{
 await installWarehouseCareFixture(db,{cleaning:true,network:true});
 const calendar=readFileSync("supabase/migrations/20261205001600_kq_culture_play_windows.sql","utf8");
 for(const fn of ["kq_retime_culture_deadline","kq_game_elapsed_deadline"]){
  const def=calendar.match(new RegExp("CREATE FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  await db.exec(def);
 }
 await db.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$");
 await setup("20261208000700_kq_medium_recipes");
 await setup("20261208000900_kq_passive_olla");
 await setup("20261208001100_kq_terralba_containers");
 await setup("20261208001900_kq_terralba_ollas_catalog");
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,20000)",[user]);
 const zones=[{id:"small",x:2,y:4,width:1,height:1,active:true},{id:"control",x:4,y:4,width:1,height:1,active:true},
 {id:"large",x:6,y:4,width:2,height:2,active:true},{id:"wet",x:8,y:4,width:1,height:1,active:true}];
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[user,{version:1,floor:{columns:12,rows:10},zones,stationPlacements:[]}]);
 for(const [run,z,area,water] of [[small,"small",1,35],[control,"control",1,35],[large,"large",4,35],[wet,"wet",1,75]]){
  const state={warehouse:{activeAreaM2:area,preparationVersion:2},warehousePreparations:{[z]:{used:{}}},stageIndex:1,phase:"prepare"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),$5,now())",
  [run,user,z,state,water]);
 }
},30000);
afterAll(async()=>{await db.close();});

it("real purchases and gradual fill use finite reserves; no replay, access bypass or overlapping reservoirs",async()=>{
 const purchase=randomUUID(), fillKey=randomUUID(), litre="terr-bottle-1", four="lutton-4";
 expect(parseKqMediumRequest({...fill(litre,"small"),requestKey:fillKey,capacityMl:9999})?.command).toEqual(fill(litre,"small"));
 await expect(open(buy(litre,945),purchase)).rejects.toThrow("kq_medium_price");
 expect((await open(buy(litre,1890),purchase)).cashCents).toBe(18110);
 expect((await open(buy(litre,1890),purchase)).cashCents).toBe(18110);
 await expect(open(buy(litre,1890))).rejects.toThrow("kq_olla_owned");
 await expect(open(fill(litre,"large"))).rejects.toThrow("kq_olla_zone");
 await expect(open(fill(litre,"wet"))).rejects.toThrow("kq_olla_water");
 const started=await open(fill(litre,"small"),fillKey);
 expect(started.olla?.zones.find(z=>z.id==="small")).toMatchObject({water:35,waterMl:1000});
 expect((await open(fill(litre,"small"),fillKey)).olla?.owned[litre]).toEqual(started.olla?.owned[litre]);
 await expect(open(fill(litre,"control"))).rejects.toThrow("kq_olla_busy");
 expect((await open(buy(four,3600))).cashCents).toBe(14510);
 await expect(open(fill(four,"small"))).rejects.toThrow("kq_olla_water");
 expect((await open(fill(four,"large"))).olla?.zones.find(z=>z.id==="large")?.waterMl).toBe(4000);
 const stamps=(await db.query<{start:string;finish:string}>("SELECT warehouse_olla_start::text start,warehouse_olla_end::text finish FROM kq_runs WHERE id=$1",[small])).rows[0];
 const mid=(await db.query<{ id:string; water:number }>("SELECT zone_id id,water FROM kq_warehouse_care_needs($1,$2::timestamptz+($3::timestamptz-$2::timestamptz)/2) WHERE zone_id IN ('small','control') ORDER BY zone_id",[user,stamps.start,stamps.finish])).rows;
 expect(mid[1].water-mid[0].water).toBe(14);
 const fraction=(await db.query<{left:string}>("SELECT (1-kq_olla_fraction($2::timestamptz+interval '1 minute',$1,$2))::int::text AS left",[stamps.start,stamps.finish])).rows[0];
 expect(fraction.left).toBe("0");
 const longDry=await db.query("SELECT water FROM kq_warehouse_care_needs($1,$2::timestamptz+interval '20 days') WHERE zone_id IN ('small','control') ORDER BY zone_id",[user,stamps.finish]);
 expect(longDry.rows).toEqual([{water:28},{water:28}]);
 console.log(JSON.stringify({mid,capacity1:1000,capacity4:4000}));
 await db.query("UPDATE kq_runs SET warehouse_water_at=clock_timestamp()-interval '10 minutes',warehouse_olla_start=clock_timestamp()-interval '10 minutes',warehouse_olla_end=clock_timestamp()+interval '10 minutes' WHERE id=$1",[small]);
 await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE id=$1",[small]);
 expect(Number((await db.query<{warehouse_water_percent:number}>("SELECT warehouse_water_percent FROM kq_runs WHERE id=$1",[small])).rows[0].warehouse_water_percent)).toBeGreaterThan(45);
},30000);

it("adds both verified 1.5 L variants with identical finite service and no artificial brand advantage",async()=>{
 const wepot="wepot-15", triangle="terr-triangle-15";
 const catalog=(await open()).olla?.models;
 for(const [code,id,variant] of [[wepot,29,169],[triangle,1222,4335]] as const){
  expect(catalog?.[code]).toMatchObject({sourceId:id,sourceVariant:variant,priceCents:1990,capacityMl:1500,zoneMaxM2:1,gameSeconds:259200});
 }
 const start=(await open()).cashCents, request=randomUUID();
 await expect(open(buy(triangle,995))).rejects.toThrow("kq_medium_price");
 expect((await open(buy(triangle,1990),request)).cashCents).toBe(start-1990);
 expect((await open(buy(triangle,1990),request)).cashCents).toBe(start-1990);
 expect((await open(buy(wepot,1990))).cashCents).toBe(start-3980);
 await expect(open(fill(wepot,"large"))).rejects.toThrow("kq_olla_zone");
 await expect(open(fill(wepot,"wet"))).rejects.toThrow("kq_olla_water");
 const clear=async()=>db.query("UPDATE kq_runs SET warehouse_water_percent=35,warehouse_water_at=clock_timestamp(),warehouse_olla_start=NULL,warehouse_olla_end=NULL,warehouse_olla_ml=NULL,warehouse_olla_area=NULL WHERE id IN ($1,$2)",[small,control]);
 await clear();
 const buyAndCheck=async(model:string,zone:string,id:string)=>{
  const fillKey=randomUUID(), started=await open(fill(model,zone),fillKey);
  expect(started.olla?.zones.find(z=>z.id===zone)?.waterMl).toBe(1500);
  expect((await open(fill(model,zone),fillKey)).olla?.owned[model]).toEqual(started.olla?.owned[model]);
  const {rows:[at]}=await db.query<{start:string;finish:string}>("SELECT warehouse_olla_start::text start,warehouse_olla_end::text finish FROM kq_runs WHERE id=$1",[id]);
  return (await db.query("SELECT extract(epoch from $2::timestamptz-$1::timestamptz)::int seconds, (1-kq_olla_fraction($2,$1,$2))::int remaining",[at.start,at.finish])).rows[0];
 };
 expect(await buyAndCheck(triangle,"small",small)).toEqual({seconds:86400,remaining:0});
 expect(await buyAndCheck(wepot,"control",control)).toEqual({seconds:86400,remaining:0});
 await expect(open(fill(wepot,"small"))).rejects.toThrow("kq_olla_busy");
});

it("prevents a client role from touching private reserves or calling service endpoints directly",async()=>{
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') fn, has_table_privilege('authenticated','public.kq_olla_equipment','select') tbl")).rows).toEqual([{fn:false,tbl:false}]);
});
