import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { getKqWarehouseSpatialLayout } from "../kanab-quest-warehouse-spatial";
import { parseKqTcoRequest, type KqTcoSnapshot } from "../kq-tco-workbench";

const db = new PGlite();
const sql = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
const id = randomUUID(), runId = randomUUID();
const zone = { id:"zone-01",x:4,y:5,width:1,height:1,active:true };
const plan = { version:1 as const,floor:{columns:10,rows:10},zones:[zone],stationPlacements:[{id:"old-station",code:"SIM-WATER-03",x:8,y:7}],serviceZones:[],partitions:[{id:"wall-a",axis:"x",x:3,y:7,length:1}], handlingPlacements:[] };
const buy = {action:"purchase",expectedCents:10900};
const choose = (x:number,y:number,expectedPositionVersion=0,expectedLayoutRevision=1)=>({action:"install",x,y,expectedPositionVersion,expectedLayoutRevision});
async function tco(command?:object,key=command?randomUUID():null) {
  return (await db.query<{ state:KqTcoSnapshot }>("SELECT rpc_kq_tco($1,$2,$3) state",[id,key,command??null])).rows[0].state;
}
beforeAll(async()=>{
  await installWarehouseCareFixture(db,{cleaning:true,network:true});
  await db.exec("ALTER TABLE kq_warehouse_layouts ADD COLUMN revision int NOT NULL DEFAULT 1");
  const calendar=sql("20261205001600_kq_culture_play_windows");
  for(const name of ["kq_retime_culture_deadline","kq_game_elapsed_deadline"]){
    const definition=calendar.match(new RegExp("CREATE FUNCTION public\\."+name+"\\([\\s\\S]*?\\$\\$;"))?.[0];
    if(!definition) throw new Error(name);
    await db.exec(definition);
  }
  await db.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT now()-interval ''1 day''';");
  await db.exec(sql("20261208000400_kq_tco_workbench"));
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[id]);
  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[id,plan]);
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'zone-01',$3,now(),35,now())",
    [runId,id,{warehouse:{activeAreaM2:1,preparationVersion:1},stageIndex:1,phase:"prepare"}]);
  // Simulate a previously installed workbench without coordinates, not a new account.
  await tco(buy);
  await tco({action:"install"});
  await db.exec(sql("20261208000500_kq_tco_floor_placement"));
},30000);
afterAll(async()=>{ await db.close(); });

it("preserves old money, machine and cultures but requires a real position for the next operation",async()=>{
  const snap=await tco();
  expect(snap).toMatchObject({cashCents:189100,position:null,machine:{installed:true,compostG:2000,molassesMl:100},floor:{positionVersion:0,revision:1}});
  expect(snap.zones).toHaveLength(1);
  expect(snap.floor?.openCells).not.toContain(54);
  expect(snap.floor?.openCells).not.toContain(95);
  expect(parseKqTcoRequest({action:"install",requestKey:randomUUID()})).toBeNull();
  await expect(tco({action:"brew",volumeMl:2000,expectedCents:18})).rejects.toThrow("kq_tco_floor_required");
});

it("rejects zones, fittings, partitions, the entrance and stale moves; keeps the saved layout and applies the brew to its culture",async()=>{
  const key=randomUUID();
  await expect(tco(choose(4,5))).rejects.toThrow("kq_tco_floor_blocked");
  await expect(tco(choose(8,7))).rejects.toThrow("kq_tco_floor_blocked");
  await expect(tco(choose(3,7))).rejects.toThrow("kq_tco_floor_blocked");
  await expect(tco(choose(5,9))).rejects.toThrow("kq_tco_floor_blocked");
  await expect(tco(choose(1,1,0,2))).rejects.toThrow("kq_tco_floor_changed");
  expect((await tco(choose(1,1),key)).position).toEqual({x:1,y:1,version:1});
  await expect(db.query("UPDATE kq_warehouse_layouts SET state=$1,revision=revision+1 WHERE user_id=$2",
    [{...plan,zones:[zone,{...zone,id:"zone-no",x:1,y:1}]},id])).rejects.toThrow("warehouse_tco_position");
  expect((await tco(choose(2,1,1))).position).toEqual({x:2,y:1,version:2});
  expect((await tco(choose(1,1),key)).position).toEqual({x:2,y:1,version:2});
  await expect(tco(choose(1,2,1))).rejects.toThrow("kq_tco_floor_changed");
  const batch=randomUUID();
  await tco({action:"brew",volumeMl:2000,expectedCents:18},batch);
  await expect(tco(choose(1,2,2))).rejects.toThrow("kq_tco_busy");
  await db.query("UPDATE kq_tco_batches SET started_at=now()-interval '81 min',ready_at=now()-interval '1 min',use_by=now()+interval '159 min' WHERE user_id=$1",[id]);
  await tco({action:"collect",lotId:batch});
  expect((await tco({action:"apply",lotId:batch,zoneId:"zone-01",volumeMl:500})).history[0]).toMatchObject({appliedMl:500,waterAfter:55});
  expect((await tco()).batches[0].remainingMl).toEqual(1500);
  expect((await db.query("SELECT revision,state FROM kq_warehouse_layouts WHERE user_id=$1",[id])).rows[0]).toEqual({revision:1,state:plan});
  expect(getKqWarehouseSpatialLayout(plan as unknown as Parameters<typeof getKqWarehouseSpatialLayout>[0],{x:2,y:1}).obstacles)
    .toContainEqual({id:"terr-tco",x:-2.5,z:-3.5,width:1,depth:1});
},30000);

it("rejects a free cell if the cuve would block the only passage", async () => {
  const hallway={...plan,serviceZones:[{id:"left",x:3,y:4,width:1,height:3},{id:"right",x:5,y:4,width:1,height:3},{id:"top",x:4,y:4,width:1,height:1}]};
  const geometry=await db.query("SELECT kq_tco_position_free($1,4,6) AS free,kq_warehouse_zone_work_access($1,'zone-01') AS before,kq_tco_position_accessible($1,4,6) AS valid",[hallway]);
  expect(geometry.rows[0]).toEqual({free:true,before:true,valid:false});
});

it("prevents direct calls to the obsolete unplaced-install RPC",async()=>{
  expect((await db.query("SELECT has_function_privilege('service_role','public.kq_tco_workbench_before_floor(uuid,uuid,jsonb)','execute') AS old, has_function_privilege('service_role','public.rpc_kq_tco(uuid,uuid,jsonb)','execute') AS current")).rows[0])
    .toEqual({old:false,current:true});
});
