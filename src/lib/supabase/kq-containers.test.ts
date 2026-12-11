import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import {parseKqMediumRequest,type KqMediumSnapshot} from "../kq-medium-recipes";
const db=new PGlite(), u=randomUUID(), runIds=[randomUUID(),randomUUID(),randomUUID()];
const read=(name:string)=>readFileSync("supabase/migrations/"+name+".sql","utf8");
const zones=["small","large","plain","free"].map((id,i)=>({id,x:2+i*2,y:4,width:1,height:1,active:true}));
const layout={version:1,floor:{columns:12,rows:10},zones,stationPlacements:[]};
async function call(command?:object,key=command?randomUUID():null,account=u){
 return (await db.query<{s:KqMediumSnapshot}>("SELECT rpc_kq_medium($1,$2,$3) s",[account,key,command??null])).rows[0].s;
}
const buy=(offer:string,expectedCents:number)=>({action:"buy-pots",offer,expectedCents});
const reserve=(model:string,zoneId:string,expectedArea=1)=>({action:"reserve-pots",model,zoneId,expectedArea});
beforeAll(async()=>{
 await installWarehouseCareFixture(db,{cleaning:true,network:true});
 for(const name of ["20261208000700_kq_medium_recipes","20261208000800_kq_seed_kit_recipes","20261208000900_kq_passive_olla","20261208001100_kq_terralba_containers"])await db.exec(read(name));
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[u]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[u,layout]);
},30000);
afterAll(async()=>await db.close());

it("connects 11 verified offers, merges matching packs, reserves stock and changes substrate and moisture at sowing",async()=>{
 const initial=await call();
 expect(Object.keys(initial.pots?.offers??{})).toHaveLength(11);
 await expect(call(buy("992-3827",360))).rejects.toThrow("kq_medium_price");
 const pack=randomUUID();
 expect(parseKqMediumRequest({...buy("992-3827",3240),requestKey:pack,quantity:999})?.command).toEqual(buy("992-3827",3240));
 expect((await call(buy("992-3827",3240),pack)).pots?.stock["gron-black-4"]).toEqual({total:10,free:10});
 expect((await call(buy("992-3827",3240),pack)).cashCents).toBe(196760);
 expect((await call(buy("32-180",360))).pots?.stock["gron-black-4"]).toEqual({total:11,free:11});
 await call(buy("771-4722",340));
 await call(reserve("gron-black-4","small"));
 await call(reserve("root-blue-8","large"));
 await expect(call(reserve("root-blue-8","free"))).rejects.toThrow("kq_pot_stock");
 expect((await call()).pots?.zones).toMatchObject({small:{requiredMl:4000},large:{requiredMl:8000},plain:{requiredMl:5000}});
 await call(reserve("gron-black-4","free"));
 await db.query("UPDATE kq_warehouse_layouts SET state=$1 WHERE user_id=$2",[{...layout,zones:zones.map(z=>z.id==="free"?{...z,active:false}:z)},u]);
 expect((await call()).pots?.stock["gron-black-4"]).toEqual({total:11,free:10});
 await call({action:"buy",code:"TERREAUH10",expectedCents:1290});
 const batch=randomUUID();
 await call({action:"blend",recipe:"terreau",batches:2,expectedRecipeRevision:2},batch);
 for(const id of ["small","large","plain"])await call({action:"reserve",zoneId:id,lotId:batch,expectedArea:1});
 expect((await call()).lots[0]).toMatchObject({freeMl:3000,remainingMl:20000});
 await expect(call({action:"cancel-pots",zoneId:"small",model:"gron-black-4"})).rejects.toThrow("kq_pot_substrate_reserved");
 const now=new Date(), at=new Date(now.getTime()+4*3600000);
 for(const [i,z] of ["small","large","plain"].entries()){
  const state={warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[z]:{used:{}}},stageIndex:1,phase:"prepare"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,$5,75,$5)",[runIds[i],u,z,state,now.toISOString()]);
 }
 expect((await call()).lots[0].remainingMl).toBe(3000);
 expect((await call()).pots?.zones.large).toMatchObject({nextModel:null,runningModel:"root-blue-8"});
 const water=await db.query("SELECT zone_id,water FROM kq_warehouse_care_needs($1,$2) ORDER BY zone_id",[u,at.toISOString()]);
 expect(water.rows).toEqual([{zone_id:"large",water:50},{zone_id:"plain",water:47},{zone_id:"small",water:44}]);
 await db.query("UPDATE kq_runs SET warehouse_water_at=clock_timestamp()-interval '4 hours' WHERE user_id=$1",[u]);
 await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE user_id=$1",[u]);
 expect((await db.query("SELECT warehouse_zone_id AS id,round(warehouse_water_percent)::int water FROM kq_runs WHERE user_id=$1 ORDER BY warehouse_zone_id",[u])).rows)
  .toEqual([{id:"large",water:50},{id:"plain",water:47},{id:"small",water:44}]);
 await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[runIds[1]]);
 expect((await call()).pots?.stock["root-blue-8"]).toEqual({total:1,free:1});
},30000);

it("does not grant access to reserves or the business RPC to browser roles",async()=>{
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_medium(uuid,uuid,jsonb)','execute') fn, has_table_privilege('authenticated','public.kq_pot_stock','select') tbl")).rows).toEqual([{fn:false,tbl:false}]);
});


it("makes every listed variant buyable, plantable and reusable",async()=>{
 const catalog=(await call()).pots!;
 const commercial={
  "31-2323":[3800,1,280],"39-2317":[3800,1,280],"771-4722":[8000,1,340],
  "78-2116":[8000,1,340],"769-2647":[8000,1,340],"32-180":[4000,1,360],
  "81-421":[4000,1,360],"992-3827":[4000,10,3240],"1086-3848":[4000,10,3240],
  "776-2843":[16000,1,640],"772-4453":[16000,1,640],
 };
 for(const [offer,[volume,count,cents]] of Object.entries(commercial)){
  const account=randomUUID(),run=randomUUID(), {model}=catalog.offers[offer];
  expect(catalog.models[model].mlPerPot).toBe(volume);
  expect(catalog.offers[offer]).toMatchObject({quantity:count,priceCents:cents});
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,20000)",[account]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[account,layout]);
  await call(buy(offer,cents),undefined,account);
  const reserved=await call(reserve(model,"small"),undefined,account);
  expect(reserved.pots?.zones.small).toMatchObject({nextModel:model,requiredMl:volume});
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,'small',$3,now())",
    [run,account,{warehouse:{activeAreaM2:1,preparationVersion:2},stageIndex:1,phase:"prepare"}]);
  expect((await call(undefined,null,account)).pots?.stock[model]).toMatchObject({total:count,free:count-1});
  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1",[run]);
  expect((await call(undefined,null,account)).pots?.stock[model]).toMatchObject({total:count,free:count});
 }
},30000);
