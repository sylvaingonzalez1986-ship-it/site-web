import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { parseKqTcoRequest, quoteKqTcoBrew, type KqTcoSnapshot } from "../kq-tco-workbench";

const db = new PGlite();
const sql = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
const id = randomUUID();
const other = randomUUID();
const run = randomUUID();
const ledger = "kq_tco_fixture_ledger";
async function get(user: string, command: object | null = null, key: string | null = command ? randomUUID() : null) {
  return (await db.query<{ state: KqTcoSnapshot }>("SELECT rpc_kq_tco($1,$2,$3) state", [user,key,command])).rows[0].state;
}
beforeAll(async () => {
  await installWarehouseCareFixture(db, { cleaning: true, network: true });
  const calendar = sql("20261205001600_kq_culture_play_windows");
  for (const fn of ["kq_retime_culture_deadline", "kq_game_elapsed_deadline"]) {
    const def = calendar.match(new RegExp("CREATE FUNCTION public\\." + fn + "\\([\\s\\S]*?\\$\\$;"))?.[0];
    if (!def) throw new Error("Missing " + fn);
    await db.exec(def);
  }
  await db.exec(`CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT now()-interval ''1 day''';
    CREATE TABLE ${ledger}(owner uuid, ref text, cents bigint, PRIMARY KEY(owner,ref));
    CREATE OR REPLACE FUNCTION kq_treasury_pair(uuid,text,text,timestamptz,text,text,bigint,text DEFAULT NULL) RETURNS void
    LANGUAGE sql AS 'INSERT INTO public.${ledger} VALUES ($1,$3,$7)';`);
  await db.exec(sql("20261208000400_kq_tco_workbench"));
  for (const user of [id,other]) await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[user]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[id,{ version:1,floor:{columns:10,rows:10},
    zones:[{id:"zone-01",x:4,y:5,width:1,height:1,active:true}],stationPlacements:[] }]);
  await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,'zone-01',$3,now(),35,now())",
    [run,id,{warehouse:{activeAreaM2:1,preparationVersion:1},stageIndex:1,phase:"prepare"}]);
},30000);
afterAll(async () => { await db.close(); });

it("validates payloads and computes quote from server-exposed rules only",async () => {
  expect(parseKqTcoRequest({requestKey:randomUUID(),action:"apply",zoneId:"zone-01",lotId:randomUUID(),volumeMl:251})).toBeNull();
  expect(parseKqTcoRequest({requestKey:randomUUID(),action:"apply",zoneId:"zone-01",lotId:randomUUID(),volumeMl:500,userId:other})?.command).not.toHaveProperty("userId");
  expect(quoteKqTcoBrew((await get(id)).rules,2000)).toEqual({cents:18,compostG:200,molassesMl:10});
});

it("persists one installation, exact inputs, an expiring lot and a partial application through the real irrigation state",async () => {
  const purchase = randomUUID(), brew = randomUUID(), apply = randomUUID();
  await expect(get(id,{action:"purchase",expectedCents:10000},purchase)).rejects.toThrow("kq_tco_quote");
  const paid = await get(id,{action:"purchase",expectedCents:10900},purchase);
  expect(paid).toMatchObject({cashCents:189100,machine:{installed:false,compostG:2000,molassesMl:100}});
  expect((await get(id,{action:"purchase",expectedCents:10900},purchase)).cashCents).toBe(189100);
  await expect(get(id,{action:"install"},purchase)).rejects.toThrow("kq_tco_replay");
  expect((await get(id,{action:"install"})).machine?.installed).toBe(true);
  await expect(get(other,{action:"install"})).rejects.toThrow("kq_tco_missing");
  const prepared = await get(id,{action:"brew",volumeMl:2000,expectedCents:18},brew);
  expect(prepared).toMatchObject({cashCents:189082,machine:{dirty:true,compostG:1800,molassesMl:90}});
  expect(prepared.batches[0]).toMatchObject({status:"brewing",remainingMl:2000});
  expect((Date.parse(prepared.batches[0].readyAt)-Date.parse(prepared.serverNow))/60000).toBeCloseTo(80,2);
  await expect(get(id,{action:"collect",lotId:brew})).rejects.toThrow("kq_tco_lot");
  await db.query("UPDATE kq_tco_batches SET started_at=now()-interval '81 min',ready_at=now()-interval '1 min',use_by=now()+interval '159 min' WHERE user_id=$1 AND id=$2",[id,brew]);
  const ready = await get(id);
  expect(ready.batches[0].status).toBe("ready");
  expect((await get(id,{action:"collect",lotId:brew})).batches[0].status).toBe("stored");
  await expect(get(id,{action:"apply",lotId:brew,zoneId:"wrong",volumeMl:500})).rejects.toThrow("kq_tco_zone");
  const hydrated = await get(id,{action:"apply",lotId:brew,zoneId:"zone-01",volumeMl:500},apply);
  expect(hydrated.history[0]).toMatchObject({lotId:brew,zoneId:"zone-01",appliedMl:500,waterBefore:35,waterAfter:55});
  expect(hydrated.batches[0].remainingMl).toBe(1500);
  expect(Number((await db.query<{ warehouse_water_percent: string }>("SELECT warehouse_water_percent FROM kq_runs WHERE id=$1",[run])).rows[0].warehouse_water_percent)).toBe(55);
  expect((await get(id,{action:"apply",lotId:brew,zoneId:"zone-01",volumeMl:500},apply)).batches[0].remainingMl).toBe(1500);
  expect((await get(id)).history).toHaveLength(1);
  await db.query("UPDATE kq_runs SET warehouse_water_percent=75,warehouse_water_at=now() WHERE id=$1",[run]);
  await expect(get(id,{action:"apply",lotId:brew,zoneId:"zone-01",volumeMl:500})).rejects.toThrow("kq_tco_water");
  await db.query("UPDATE kq_tco_batches SET use_by=now()-interval '1 second' WHERE user_id=$1 AND id=$2",[id,brew]);
  expect((await get(id)).batches[0].status).toBe("expired");
  await expect(get(id,{action:"apply",lotId:brew,zoneId:"zone-01",volumeMl:500})).rejects.toThrow("kq_tco_lot");
  expect((await get(id,{action:"clean",expectedCents:12})).machine?.dirty).toBe(false);
  await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,'CARE-TERRALBA-LC1',4,4,'{[0,4)}')",[id]);
  expect((await get(id,{action:"load-compost",portions:2})).machine?.compostG).toBe(2000);
  expect((await get(id)).freeCompostPortions).toBe(2);
  expect((await get(id,{action:"buy-molasses",expectedCents:490})).machine?.molassesMl).toBe(190);
  expect((await db.query(`SELECT cents FROM ${ledger} WHERE owner=$1 ORDER BY cents`,[id])).rows).toEqual([{cents:12},{cents:18},{cents:490},{cents:10900}]);
},30000);

it("does not grant direct data access to authenticated players", async () => {
  expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_tco(uuid,uuid,jsonb)','execute') AS fn, has_table_privilege('authenticated','public.kq_tco_batches','select') AS tbl")).rows)
    .toEqual([{fn:false,tbl:false}]);
});
