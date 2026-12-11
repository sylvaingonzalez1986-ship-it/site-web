import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { parseKqMediumRequest,type KqMediumSnapshot } from "../kq-medium-recipes";

const db=new PGlite(), user=randomUUID(), reader=randomUUID();
const buy=(code:string,expectedCents:number)=>({action:"buy",code,expectedCents});
const mulch={action:"blend",recipe:"retenteur",batches:1,expectedRecipeRevision:1};
const baseBlend={...mulch,recipe:"terreau"};
const zones=["x","y","z"].map((id,i)=>({id,name:"Zone "+id.toUpperCase(),active:true,x:2+i*2,y:4,width:1,height:1}));
const layout={version:1,floor:{columns:10,rows:10},zones,stationPlacements:[]};
async function call(command?:object,key=command?randomUUID():null,id=user){
 return (await db.query<{s:KqMediumSnapshot}>("SELECT rpc_kq_medium($1,$2,$3) s",[id,key,command??null])).rows[0].s;
}
const hold=(zoneId:string,lotId:string,expectedArea=1)=>({action:"reserve",zoneId,lotId,expectedArea});
beforeAll(async()=>{
 await installWarehouseCareFixture(db,{cleaning:true,network:true});
 await db.exec(readFileSync("supabase/migrations/20261208000700_kq_medium_recipes.sql","utf8"));
 for(const account of [user,reader]){
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[account]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[account,layout]);
 }
},30000);
afterAll(async()=>{await db.close();});

it("validates the action shape and does not accept a client-supplied medium coefficient",()=>{
 const id=randomUUID(), key=randomUUID();
 expect(parseKqMediumRequest({...hold("x",id),requestKey:key,dryRatePercent:70})?.command).toEqual(hold("x",id));
 expect(parseKqMediumRequest({...mulch,requestKey:key,batches:0})).toBeNull();
 expect(parseKqMediumRequest({...mulch,requestKey:key,batches:21})).toBeNull();
});

it("mixes finite ingredients, reserves without premature debit and modifies the actual moisture clock after planting",async()=>{
 const payment=randomUUID(), dryLot=randomUUID(), standardLot=randomUUID(), firstHold=randomUUID();
 await expect(call(buy("TERREAUH10",10),payment)).rejects.toThrow("kq_medium_price");
 expect((await call(buy("TERREAUH10",1290),payment)).cashCents).toBe(198710);
 expect((await call(buy("TERREAUH10",1290),payment)).inventory).toEqual({TERREAUH10:25000});
 await expect(call(buy("VERMICULITE5",790),payment)).rejects.toThrow("kq_medium_replay");
 await expect(call(mulch,dryLot)).rejects.toThrow("kq_medium_stock");
 expect((await call()).inventory.TERREAUH10).toBe(25000);
 await call(buy("VERMICULITE5",790));
 await expect(call({...mulch,expectedRecipeRevision:2},dryLot)).rejects.toThrow("kq_medium_recipe");
 const blend=await call(mulch,dryLot);
 expect(blend.inventory).toEqual({TERREAUH10:16000,VERMICULITE5:4000});
 expect(blend.lots[0]).toMatchObject({id:dryLot,freeMl:10000,remainingMl:10000,dryRatePercent:80});
 expect((await call(mulch,dryLot)).inventory).toEqual(blend.inventory);
 expect((await call(baseBlend,standardLot)).inventory).toEqual({TERREAUH10:6000,VERMICULITE5:4000});
 await expect(call(hold("x",dryLot,2))).rejects.toThrow("kq_medium_zone_changed");
 await expect(call(hold("x",dryLot),undefined,reader)).rejects.toThrow("kq_medium_stock");
 expect((await call(hold("x",dryLot),firstHold)).lots.find(x=>x.id===dryLot)).toMatchObject({freeMl:5000,remainingMl:10000});
 await call(hold("y",dryLot));
 await expect(call(hold("z",dryLot))).rejects.toThrow("kq_medium_stock");
 await db.query("UPDATE kq_warehouse_layouts SET state=$1 WHERE user_id=$2",[{...layout,zones:[zones[0],{...zones[1],width:2},zones[2]]},user]);
 expect((await call()).lots.find(x=>x.id===dryLot)?.freeMl).toEqual(5000);
 await call(hold("z",standardLot));
 const now=new Date(), at=new Date(now.getTime()+4*3600000);
 for(const id of ["x","z"]){
  const state={warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[id]:{used:{}}},stageIndex:1,phase:"prepare"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,$5,75,$5)",
   [randomUUID(),user,id,state,now.toISOString()]);
 }
 expect((await call()).lots.find(x=>x.id===dryLot)?.remainingMl).toBe(5000);
 expect((await call(hold("x",dryLot),firstHold)).lots.find(x=>x.id===dryLot)?.remainingMl).toBe(5000);
 const need=()=>db.query("SELECT zone_id,water FROM kq_warehouse_care_needs($1,$2) ORDER BY zone_id",[user,at.toISOString()]);
 expect((await need()).rows).toEqual([{zone_id:"x",water:53},{zone_id:"z",water:47}]);
 await db.query("UPDATE kq_runs SET warehouse_water_percent=98,warehouse_water_at=$1 WHERE user_id=$2",[now.toISOString(),user]);
 expect((await need()).rows).toEqual([{zone_id:"x",water:76},{zone_id:"z",water:70}]);
 await db.query("UPDATE kq_runs SET warehouse_water_percent=75,warehouse_water_at=clock_timestamp()-interval '4 hours' WHERE user_id=$1",[user]);
 await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE user_id=$1",[user]);
 expect((await db.query("SELECT warehouse_zone_id AS zone,round(warehouse_water_percent)::int water FROM kq_runs WHERE user_id=$1 ORDER BY warehouse_zone_id",[user])).rows)
  .toEqual([{zone:"x",water:53},{zone:"z",water:47}]);
 const seeded=(await db.query("SELECT warehouse_medium_rate_percent AS rate,warehouse_medium_lot_id AS lot FROM kq_runs WHERE user_id=$1 ORDER BY warehouse_zone_id",[user])).rows;
 expect(seeded).toEqual([{rate:80,lot:dryLot},{rate:100,lot:standardLot}]);
 await expect(call(hold("x",dryLot))).rejects.toThrow("kq_medium_zone");
},30000);

it("does not grant a player direct access to the stock and confirmation RPC",async()=>{
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') AS fn,has_table_privilege('authenticated','public.kq_medium_lots','select') AS stock")).rows)
   .toEqual([{fn:false,stock:false}]);
});

it("splits the real seed kit exactly once, makes a three-part batch, and routes spare ingredients to the TCO",async()=>{
 const calendar=readFileSync("supabase/migrations/20261205001600_kq_culture_play_windows.sql","utf8");
 for(const fn of ["kq_retime_culture_deadline","kq_game_elapsed_deadline"]){
  const def=calendar.match(new RegExp("CREATE FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  await db.exec(def);
 }
 await db.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$");
 await db.exec(readFileSync("supabase/migrations/20261208000400_kq_tco_workbench.sql","utf8"));
 await db.exec(readFileSync("supabase/migrations/20261208000800_kq_seed_kit_recipes.sql","utf8"));
 const kit={action:"buy-seed-kit",expectedCents:1990};
 const pay=randomUUID(), batch=randomUUID();
 const toTco={action:"transfer-kit",code:"KIT-MOLASSES"}, t=randomUUID();
 await expect(call({...kit,expectedCents:1},pay,reader)).rejects.toThrow("kq_medium_price");
 const stocked=await call(kit,pay,reader);
 expect(stocked.cashCents).toBe(198010);
 expect(stocked.inventory).toEqual({TERREAUH10:10000,"KIT-COMPOST":2000,"KIT-STRUCTURE":2000,"KIT-MOLASSES":100});
 expect((await call(kit,pay,reader)).inventory).toEqual(stocked.inventory);
 await expect(call(toTco,t,reader)).rejects.toThrow("kq_medium_tco_missing");
 expect((await call(undefined,null,reader)).inventory["KIT-MOLASSES"]).toBe(100);
 const tco=(command:object)=>db.query("SELECT rpc_kq_tco($1,$2,$3) state",[reader,randomUUID(),command]);
 await tco({action:"purchase",expectedCents:10900});
 await tco({action:"install"});
 await db.query("UPDATE kq_tco_machines SET molasses_ml=0 WHERE user_id=$1",[reader]);
 const blend={action:"blend",recipe:"semis-kit",expectedRecipeRevision:2,batches:1};
 await expect(call({...blend,expectedRecipeRevision:1},batch,reader)).rejects.toThrow("kq_medium_recipe");
 const mixed=await call(blend,batch,reader);
 expect(mixed.lots[0]).toMatchObject({id:batch,freeMl:14000,dryRatePercent:90});
 expect(mixed.inventory).toEqual({TERREAUH10:0,"KIT-COMPOST":0,"KIT-STRUCTURE":0,"KIT-MOLASSES":100});
 expect((await call(blend,batch,reader)).inventory).toEqual(mixed.inventory);
 await expect(call({action:"transfer-kit",code:"KIT-COMPOST"},undefined,reader)).rejects.toThrow("kq_medium_stock");
 expect((await call(toTco,t,reader)).inventory["KIT-MOLASSES"]).toBe(0);
 await call(toTco,t,reader);
 expect((await db.query("SELECT compost_g,molasses_ml FROM kq_tco_machines WHERE user_id=$1",[reader])).rows).toEqual([{compost_g:2000,molasses_ml:100}]);
 await tco({action:"brew",volumeMl:2000,expectedCents:18});
 expect((await db.query("SELECT compost_g,molasses_ml FROM kq_tco_batches WHERE user_id=$1",[reader])).rows).toEqual([{compost_g:200,molasses_ml:10}]);
 expect((await db.query("SELECT molasses_ml FROM kq_tco_machines WHERE user_id=$1",[reader])).rows).toEqual([{molasses_ml:90}]);
 const caseRows=await db.query("SELECT factor,round(kq_medium_water_percent(75,now(),1,now()+interval '4 hours','{}'::jsonb,'x',factor)) AS water FROM unnest(ARRAY[80,90,100]) AS factor");
 expect(caseRows.rows).toEqual([{factor:80,water:"53"},{factor:90,water:"50"},{factor:100,water:"47"}]);
},30000);
