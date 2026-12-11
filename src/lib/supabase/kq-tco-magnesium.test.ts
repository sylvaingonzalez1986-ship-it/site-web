import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll,beforeAll,expect,it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import {advanceKqIncidents,createKqIncidentState,isKqIncidentState,seedKqIncident,type KqIncidentState} from "../kanab-quest-incidents";
import {parseKqTcoRequest,type KqTcoSnapshot} from "../kq-tco-workbench";

const db=new PGlite(), u=randomUUID(), run=randomUUID(), second=randomUUID();
const read=(name:string)=>readFileSync("supabase/migrations/"+name+".sql","utf8");
async function tco(command?:object,key=command?randomUUID():null){
 return (await db.query<{s:KqTcoSnapshot}>("SELECT rpc_kq_tco($1,$2,$3) s",[u,key,command??null])).rows[0].s;
}
const base=seedKqIncident(seedKqIncident(createKqIncidentState(0),{id:"Mg",zoneId:"zone-a",cause:"MAGNESIUM",day:0}),
 {id:"Salts",zoneId:"zone-a",cause:"SALTS",day:0});
const sim=advanceKqIncidents(base,1,[]);
const healthy=createKqIncidentState(1);
const brew={action:"brew",recipe:"magnesium-v1",expectedCents:18,volumeMl:2000};
const apply=(id:string,volumeMl:number,zoneId="zone-a")=>({action:"apply",lotId:id,volumeMl,zoneId});
async function state(id:string){
 return (await db.query<{sim:KqIncidentState}>("SELECT state->'incidentSimulation' sim FROM kq_runs WHERE id=$1",[id])).rows[0].sim;
}
beforeAll(async()=>{
 await installWarehouseCareFixture(db,{cleaning:true,network:true});
 await db.exec("ALTER TABLE kq_warehouse_layouts ADD COLUMN revision int NOT NULL DEFAULT 1");
 const defs=[["20261205001600_kq_culture_play_windows","kq_retime_culture_deadline"],
 ["20261205001600_kq_culture_play_windows","kq_game_elapsed_deadline"],["20261204000100_kq_incident_persistence","kq_incident_simulation_valid"]];
 for(const [file,fn] of defs){
  const def=read(file).match(new RegExp("CREATE FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error(fn);
  await db.exec(def);
 }
 await db.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$");
 for(const name of ["20261208000400_kq_tco_workbench","20261208000500_kq_tco_floor_placement","20261208001000_kq_tco_magnesium_recipe","20261208002000_kq_tco_service_parts"])await db.exec(read(name));
 await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[u]);
 const zones=[{id:"zone-a",x:4,y:4,width:1,height:1,active:true},{id:"zone-b",x:6,y:4,width:1,height:1,active:true}];
 await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[u,{version:1,floor:{columns:10,rows:10},zones,stationPlacements:[]}]);
 for(const [r,zone,simulation] of [[run,"zone-a",sim],[second,"zone-b",healthy]] as const)
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,now(),35,now())",
   [r,u,zone,{warehouse:{activeAreaM2:1,preparationVersion:1},stageIndex:1,phase:"prepare",incidentVersion:1,incidentSimulation:simulation}]);
 await tco({action:"purchase",expectedCents:10900});
 await tco({action:"install",x:1,y:1,expectedLayoutRevision:1,expectedPositionVersion:0});
},30000);
afterAll(async()=>await db.close());

it("locks mineral inputs once and runs the existing magnesium and salt effects only after application",async()=>{
 const batch=randomUUID(), act=randomUUID();
 expect(parseKqTcoRequest({...brew,requestKey:batch})?.command).toEqual(brew);
 expect(parseKqTcoRequest({...brew,volumeMl:4000,requestKey:batch})).toBeNull();
 await expect(tco({...brew,volumeMl:4000,expectedCents:36},batch)).rejects.toThrow("kq_tco_recipe");
 await expect(tco(brew,batch)).rejects.toThrow("kq_tco_mineral_stock");
 expect(await tco()).toMatchObject({cashCents:189100,batches:[],machine:{dirty:false,compostG:2000,molassesMl:100}});
 await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,'CARE-TERRALBA-EPSOM',4,4,'{[0,4)}')",[u]);
 expect((await tco(brew,batch)).batches[0]).toMatchObject({recipe:"magnesium-v1",remainingMl:2000});
 expect((await tco(brew,batch)).freeEpsomPortions).toBe(2);
 expect((await tco()).cashCents).toBe(189082);
 await db.query("UPDATE kq_tco_batches SET started_at=now()-interval '81 min',ready_at=now()-interval '1 min',use_by=now()+interval '159 min' WHERE user_id=$1",[u]);
 await tco({action:"collect",lotId:batch});
 await expect(tco(apply(batch,500),act)).rejects.toThrow("kq_tco_mineral_volume");
 expect((await tco()).batches[0].remainingMl).toEqual(2000);
 expect((await tco()).zones.find(z=>z.id==="zone-a")?.water).toBe(35);
 expect((await tco(apply(batch,1000),act)).history[0]).toMatchObject({appliedMl:1000,waterAfter:75,recipe:"magnesium-v1"});
 expect((await tco(apply(batch,1000),act)).batches[0].remainingMl).toBe(1000);
 const enriched=await state(run);
 expect(isKqIncidentState(enriched)).toBe(true);
 expect(enriched.interventions).toHaveLength(2);
 expect(enriched.interventions.every(i=>i.action==="CARE-TERRALBA-EPSOM"&&i.dueDay===2)).toBe(true);
 const untreated=advanceKqIncidents(sim,2,[]);
 const treated=advanceKqIncidents(enriched,2,[]);
 expect(treated.incidents[0].pressure).toBeLessThan(untreated.incidents[0].pressure);
 expect(treated.incidents[1].pressure-untreated.incidents[1].pressure).toBe(14);
 expect((await tco(apply(batch,1000,"zone-b"))).batches[0].remainingMl).toBe(0);
 expect(await state(second)).toEqual(healthy);
 expect((await tco()).freeEpsomPortions).toBe(2);
 process.stderr.write(JSON.stringify({reference:untreated.incidents.map(i=>i.pressure),withMagnesium:treated.incidents.map(i=>i.pressure)})+"\n");
},30000);

it("uses the three exact spare parts to repair capacity without changing old batches or replaying charges",async()=>{
 const parts=[["aco-9602",2290,840,30],["hailea-100x10",790,835,12],["filter-400-10x23",990,853,8]] as const;
 const initial=await tco();
 expect(initial.serviceParts).toHaveLength(3);
 // The preceding magnesium cycle is one launched cycle, regardless of retries.
 expect(initial.serviceParts?.every(part=>part.cyclesLeft===part.cycleLimit-1)).toBe(true);
 const buy=(code:string,expectedCents:number)=>({action:"buy-part",code,expectedCents});
 const replace=(code:string)=>({action:"replace-part",code});
 await expect(tco(buy("other",1))).rejects.toThrow("kq_tco_part_unknown");
 await expect(tco(buy(parts[0][0],1))).rejects.toThrow("kq_tco_quote");
 await expect(tco(replace(parts[0][0]))).rejects.toThrow("kq_tco_part_stock");
 for(const [code,price,source,limit] of parts){
  const key=randomUUID();
  expect(parseKqTcoRequest({...buy(code,price),requestKey:key})?.command).toEqual(buy(code,price));
  await tco(buy(code,price),key);
  expect((await tco(buy(code,price),key)).serviceParts?.find(p=>p.code===code)).toMatchObject({priceCents:price,sourceId:source,spares:1,cycleLimit:limit});
  await expect(tco(replace(code),key)).rejects.toThrow("kq_tco_replay");
  await expect(tco(replace(code))).rejects.toThrow("kq_tco_part_not_due");
 }
 expect((await tco()).cashCents).toBe(initial.cashCents-4070);
 expect((await tco()).batches).toEqual(initial.batches);
 // Move counters to one cycle before the limits; one real brew wears them exactly once.
 await db.query("UPDATE kq_tco_machines SET part_cycles=$2 WHERE user_id=$1",[u,{pump:29,diffuser:11,filter:7}]);
 await tco({action:"clean",expectedCents:12});
 const classic={action:"brew",volumeMl:2000,expectedCents:18}, cycle=randomUUID();
 await tco(classic,cycle);
 expect((await tco(classic,cycle)).serviceParts?.every(p=>p.cyclesLeft===0)).toBe(true);
 await expect(tco(replace(parts[0][0]))).rejects.toThrow("kq_tco_busy");
 await db.query("UPDATE kq_tco_batches SET started_at=now()-interval '81 min',ready_at=now()-interval '1 min',use_by=now()+interval '159 min' WHERE user_id=$1 AND id=$2",[u,cycle]);
 await tco({action:"collect",lotId:cycle}); await tco({action:"clean",expectedCents:12});
 const blocked=await tco();
 await expect(tco(classic)).rejects.toThrow("kq_tco_part_worn");
 expect(await tco()).toMatchObject({cashCents:blocked.cashCents,machine:blocked.machine,batches:blocked.batches});
 for(const [code,price,source,limit] of parts){
  const key=randomUUID();
  await tco(replace(code),key);
  expect((await tco(replace(code),key)).serviceParts?.find(p=>p.code===code)).toMatchObject({priceCents:price,sourceId:source,spares:0,cyclesLeft:limit});
 }
 const rebuilt=await tco();
 expect(rebuilt.cashCents).toBe(blocked.cashCents);
 expect(rebuilt.machine).toEqual(blocked.machine);
 expect(rebuilt.batches).toEqual(blocked.batches);
 const resumed=await tco(classic);
 expect(resumed.cashCents).toBe(rebuilt.cashCents-18);
 expect(resumed.serviceParts?.every(p=>p.cyclesLeft===p.cycleLimit-1)).toBe(true);
 expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_tco(uuid,uuid,jsonb)','execute') AS permits")).rows[0]).toEqual({permits:false});
},30000);
