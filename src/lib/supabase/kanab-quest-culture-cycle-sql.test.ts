import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { getKqBuddieCultivationProfile } from "../kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "../kanab-quest-culture-cycle";
import { getKqCultureCycleBoundary } from "../kanab-quest-culture-cycle-engine";
import { startKqGame, type KqGameState } from "../kanab-quest-game";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot } from "../kanab-quest-warehouse";

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await installWarehouseCareFixture(db, { network: true });
  await db.exec(readFileSync("supabase/migrations/20261201001100_kq_culture_calendar.sql", "utf8"));
}, 30_000);
afterAll(async () => { await db?.close(); });

it("settles one occurrence under owner and row revision checks", async () => {
  const owner = randomUUID();
  const id = randomUUID();
  const plantedAt = Date.parse("2026-01-02T03:04:05.000Z");
  const profile = getKqBuddieCultivationProfile("HH2026-022", 2);
  const plan = createKqWarehouseStarter();
  const zoneId = plan.zones[0].id;
  const warehouse = getKqWarehouseRunSnapshot(plan, 1, zoneId, 2, 2, 2, undefined, 1);
  const game = startKqGame(901, { warehouse, varietyCode: profile.buddieCode, cultivationProfile: profile,
    cultureCycle: createKqCultureCycle({ profile, plantedAt, businessStartedAt: new Date(plantedAt).toISOString() }) });
  const state: KqGameState = { ...game, warehousePreparations: {
    [zoneId]: { used: {}, vacuum: false, mop: false, hygieneM2: 0, irrigatedM2: 0 },
  } };
  const revised = "2026-01-02T07:04:05.000Z";
  await db.query("INSERT INTO kq_equipment_wallets(user_id,created_at) VALUES($1,$2)", [owner, new Date(plantedAt).toISOString()]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [owner, plan]);
  await db.query("INSERT INTO kq_runs(id,user_id,state,started_at,updated_at,warehouse_zone_id,warehouse_water_percent,warehouse_water_at) VALUES($1,$2,$3,$4,$4,$5,62,$6)",
    [id, owner, state, revised, zoneId, state.cultureCycle!.events[0].opensAt]);
  const before = await db.query<{ value: { pending: { id: string }[] } }>("SELECT rpc_kq_culture_cycle_clock($1) value", [owner]);
  expect(before.rows[0].value.pending.map(run => run.id)).toEqual([id]);
  const open = getKqCultureCycleBoundary(state, Date.now())!;
  const previous = revised;
  const statement = "SELECT rpc_kq_settle_culture_cycle($1,$2,$3,$4,$5,$6,$7) value";
  const options = [id, previous, open.kind, open.index, open.at, open.state];
  const foreign = await db.query<{ value: null }>(statement, [randomUUID(), ...options]);
  expect(foreign.rows[0].value).toBeNull();
  const result = await db.query<{ value: { state: KqGameState; updatedAt: string } }>(statement, [owner, ...options]);
  expect(result.rows[0].value.state.cultureCycle?.events[0].status).toBe("available");
  expect(result.rows[0].value.state.cultureCycle?.events[0].irrigation).toMatchObject({ zoneId, waterPercent: 62 });
  const duplicate = await db.query<{ value: null }>(statement, [owner, ...options]);
  expect(duplicate.rows[0].value).toBeNull();
  await expect(db.query("UPDATE kq_runs SET state=jsonb_set(state,'{phase}','\"rolled\"') WHERE id=$1", [id])).rejects.toThrow("kq_cycle_waiting");
  const expire = getKqCultureCycleBoundary(result.rows[0].value.state, Date.now())!;
  const expired = await db.query<{ value: { state: KqGameState } }>(statement,
    [owner, id, result.rows[0].value.updatedAt, expire.kind, expire.index, expire.at, expire.state]);
  expect(expired.rows[0].value.state.history).toHaveLength(1);
  expect(expired.rows[0].value.state.cultureCycle?.events[0].status).toBe("expired");
});
