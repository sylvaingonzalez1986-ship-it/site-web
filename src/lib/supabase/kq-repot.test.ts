import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import {getKqPotSelection} from "../kq-pot-selection";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import {catalogPurchasePlan,standaloneUseCost} from "../kq-catalog-economy";
import {formatKqMediumIngredientQuantity,getKqMediumPackQuantity,type KqMediumSnapshot} from "../kq-medium-recipes";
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
 for(const name of ["20261208000700_kq_medium_recipes","20261208000800_kq_seed_kit_recipes","20261208000900_kq_passive_olla","20261208001100_kq_terralba_containers","20261208001200_kq_terralba_repot","20261208001700_kq_terralba_biochar"])await db.exec(read(name));
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[u]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[u,layout]);
},30000);
afterAll(async()=>await db.close());


it("checks offers, repots using only the gap, returns pots and avoids a second charge",async()=>{
 const catalog=(await call()).pots!;
 expect(catalog.offers["34-227"]).toMatchObject({model:"trans-black-3",quantity:1,priceCents:420});
 expect(catalog.offers["82-444"]).toMatchObject({model:"trans-grey-8",quantity:1,priceCents:590});
 expect(catalog.offers["1046-3712"]).toMatchObject({model:"trans-black-5",quantity:5,priceCents:2090});
 expect(catalog.offers["1091-3976"]).toMatchObject({model:"trans-black-5",quantity:10,priceCents:4680});
 expect(catalog.offers["1090-3953"]).toMatchObject({model:"trans-grey-8",quantity:10,priceCents:4680});
 await call(buy("34-227",420)); await call(buy("771-4722",340)); await call(buy("32-180",360));
 await call(buy("1046-3712",2090)); await call(buy("1091-3976",4680));
 expect((await call()).pots?.stock["trans-black-5"]).toEqual({total:15,free:15});
 await call(buy("82-444",590)); await call(buy("1090-3953",4680));
 expect((await call()).pots?.stock["trans-grey-8"]).toEqual({total:11,free:11});
 await call(reserve("trans-black-3","small")); await call(reserve("gron-black-4","large"));
 await call({action:"buy",code:"TERREAUH10",expectedCents:1290});
 const batch=randomUUID(), key=randomUUID();
 await call({action:"blend",recipe:"terreau",batches:2,expectedRecipeRevision:3},batch);
 for(const id of ["small","large"])await call({action:"reserve",zoneId:id,lotId:batch,expectedArea:1});
 for(const [index,z] of ["small","large"].entries()){
  const state={warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[z]:{used:{}}},stageIndex:1,phase:"prepare"};
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),70,now())",[runIds[index],u,z,state]);
 }
 const b=await call();
 expect(b.lots[0].remainingMl).toBe(13000);
 expect(b.repot?.zones.map(z=>[z.id,z.workHours]).sort()).toEqual([["large",1.5],["small",.5]]);
 const request={action:"repot",zoneId:"small",expectedSource:"trans-black-3",expectedArea:1,model:"root-blue-8",lotId:batch};
 await expect(call({...request,expectedSource:"wrong"},key)).rejects.toThrow("kq_repot_zone");
 await expect(call({...request,model:"trans-black-3"},key)).rejects.toThrow("kq_repot_volume");
 const next=await call(request,key);
 expect(next.lots[0].remainingMl).toBe(8000);
 expect(next.pots?.stock["trans-black-3"]).toEqual({total:1,free:1});
 expect(next.pots?.stock["root-blue-8"]).toEqual({total:1,free:0});
 expect(next.cashCents).toBe(b.cashCents);
 expect(next.repot?.history[0]).toMatchObject({zoneId:"small",addedMl:5000,workHours:.5});
 expect((await call(request,key)).lots[0].remainingMl).toBe(8000);
 await expect(call({...request,model:"trans-grey-8"},key)).rejects.toThrow("kq_medium_replay");
 await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','3') WHERE id=$1",[runIds[1]]);
 await expect(call({...request,zoneId:"large",expectedSource:"gron-black-4",model:"trans-grey-8"})).rejects.toThrow("kq_repot_zone");
 expect((await call()).repot?.history).toHaveLength(1);
},30000);

it("uses the verified mass pack once, fixes the two blend rates at sowing, and carries moisture forward",async()=>{
 const account=randomUUID();
 const cmd=(x?:object,key=x?randomUUID():null)=>call(x,key,account);
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[account]);
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[account,layout]);
 const purchase={action:"buy",code:"BIOCHAR1",expectedCents:890};
 const purchased=randomUUID();
 await expect(cmd({...purchase,expectedCents:712})).rejects.toThrow("kq_medium_price");
 const stocked=await cmd(purchase,purchased);
 expect(stocked.cashCents).toBe(199110);
 expect(stocked.inventory.BIOCHAR1).toBe(1000);
 expect(stocked.rules.ingredients.BIOCHAR1).toMatchObject({sourceId:7,sourceVariant:38,packGrams:1000,priceCents:890});
 expect(formatKqMediumIngredientQuantity(getKqMediumPackQuantity(stocked.rules.ingredients.BIOCHAR1),stocked.rules.ingredients.BIOCHAR1)).toBe("1 kg");
 expect(formatKqMediumIngredientQuantity(250,stocked.rules.ingredients.BIOCHAR1)).toBe("250 g");
 expect((await cmd(purchase,purchased)).inventory.BIOCHAR1).toBe(1000);
 const singles=Object.fromEntries(Object.entries(stocked.rules.ingredients).map(([code,pack])=>[code,
  {key:pack.name,cents:pack.priceCents,contents:{[code]:getKqMediumPackQuantity(pack)}}]));
 const light=stocked.rules.recipes["biochar-leger"].inputs,strong=stocked.rules.recipes["biochar-renforce"].inputs;
 expect(standaloneUseCost(light,singles)).toBe(605);
 expect(standaloneUseCost(strong,singles)).toBe(739);
 expect(catalogPurchasePlan(strong,{},singles)?.cashCents).toBe(2180);

 const blend={action:"blend",recipe:"biochar-renforce",batches:1,expectedRecipeRevision:3};
 await expect(cmd(blend)).rejects.toThrow("kq_medium_stock");
 expect((await cmd()).inventory.BIOCHAR1).toBe(1000);
 await cmd({action:"buy",code:"TERREAUH10",expectedCents:1290});
 await cmd({action:"buy",code:"TERREAUH10",expectedCents:1290});
 const cases=[["plain","terreau",100],["small","biochar-leger",85],["large","biochar-renforce",75]] as const;
 for(const [zone,recipe,rate] of cases){
  const lot=randomUUID();
  await expect(cmd({...blend,recipe,expectedRecipeRevision:2})).rejects.toThrow("kq_medium_recipe");
  const mixed=await cmd({...blend,recipe},lot);
  expect(mixed.lots.find(x=>x.id===lot)).toMatchObject({remainingMl:10000,dryRatePercent:rate});
  expect((await cmd({...blend,recipe},lot)).inventory).toEqual(mixed.inventory);
  await cmd({action:"reserve",zoneId:zone,lotId:lot,expectedArea:1});
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),75,now())",
   [randomUUID(),account,zone,{warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[zone]:{used:{}}},stageIndex:1,phase:"prepare"}]);
 }
 const s=await cmd();
 expect(s.inventory).toMatchObject({BIOCHAR1:650,TERREAUH10:20000});
 expect(s.lots.map(x=>x.remainingMl)).toEqual([5000,5000,5000]);
 const result=async(start:number)=>(await db.query("SELECT warehouse_medium_rate_percent AS rate,round(kq_medium_water_percent($2,now(),1,now()+interval '4 hours','{}'::jsonb,warehouse_zone_id,warehouse_medium_rate_percent))::int water FROM kq_runs WHERE user_id=$1 ORDER BY rate DESC",[account,start])).rows;
 expect(await result(75)).toEqual([{rate:100,water:47},{rate:85,water:51},{rate:75,water:54}]);
 expect(await result(98)).toEqual([{rate:100,water:70},{rate:85,water:74},{rate:75,water:77}]);
},30000);


it("does not list a fabric pot as an offer and keeps purchased or reserved models", async()=>{
 const initial=(await call()).pots!;
 expect(getKqPotSelection(initial).some(x=>x.code==="root-forest-8")).toBe(false);
 const legacy={...initial,stock:{...initial.stock,"root-forest-8":{total:1,free:1}}};
 expect(getKqPotSelection(legacy)).toContainEqual(expect.objectContaining({code:"root-forest-8"}));
},30000);
