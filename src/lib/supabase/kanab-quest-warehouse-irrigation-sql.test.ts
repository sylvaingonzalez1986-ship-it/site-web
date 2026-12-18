import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { installWarehouseCareFixture, installWarehouseIrrigationFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "../kanab-quest-warehouse-care";
import { getKqIrrigationNextPasses, getKqIrrigationRinseImpact } from "../kq-irrigation-next-passes";

import { kqWaterProgramBlock, lastKqWaterReceipt } from "../kq-warehouse-care-presentation";
import {createKqCultureCycle,isKqCultureCycle,type KqCultureCycle} from "../kanab-quest-culture-cycle";
import {getKqBuddieCultivationProfile} from "../kanab-quest-buddie-cultivation";

const base = "WAREHOUSE-NUTRITION-BASE";
const supplement = "WAREHOUSE-NUTRITION-SUPPLEMENT";
const live = "CARE-PHYTOSEIULUS";
const station = { id: "station", code: "SIM-WATER-03", x: 2, y: 1, zoneIds: [] };
let db: PGlite;
let legacyUser: string;

async function value<T>(query: string, params: unknown[]) {
  return (await db.query<{ value: T }>(query, params)).rows[0].value;
}
async function care(user: string, command: KqWarehouseCareCommand | null = null) {
  const snapshot = await value<KqWarehouseCareSnapshot>("SELECT rpc_kq_warehouse_care_orders($1,$2) value", [user, command]);
  return { ...snapshot, network: snapshot.network! };
}
async function setup({ withStation = true, width = 2, stock = 5 } = {}) {
  const user = randomUUID();
  const zoneIds = ["a", "b", "c"];
  const plan = {
    floor: { columns: 40, rows: 25 },
    zones: zoneIds.map((id, i) => ({ id, x: 3, y: 3 + i * 6, width, height: 1, active: true })),
    stationPlacements: withStation ? [station] : [],
  };
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)", [user]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [user, plan]);
  for (const zoneId of zoneIds) {
    await db.query(
      "INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '4 hours')",
      [randomUUID(), user, zoneId, { warehouse: { activeAreaM2: width, preparationVersion: 1 }, warehousePreparations: { [zoneId]: { used: {} } }, stageIndex: 1, phase: "prepare" }],
    );
  }
  for (const code of [base, supplement]) {
    await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,$2,$3,$3,$4)", [user, code, stock, "{[0," + stock + ")}"]);
  }
  return { user, plan, zoneIds };
}
async function lay(user: string, zoneId: string) {
  return care(user, { action: "lay-lines", zoneId, stationId: station.id, requestKey: randomUUID() });
}
async function connect(user: string, zoneId: string) {
  return care(user, { action: "connect", zoneId, stationId: station.id, requestKey: randomUUID() });
}
async function finishManual(user: string) {
  await db.query("UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '21 seconds',works_at=now()-interval '14 seconds',ends_at=now()-interval '1 second' WHERE user_id=$1 AND care_status='active'", [user]);
}
async function finishNetwork(user: string, zoneId: string) {
  await db.query("UPDATE kq_warehouse_irrigation_cycles SET starts_at=now()-interval '15 seconds',ends_at=now()-interval '1 second' WHERE user_id=$1 AND zone_id=$2 AND NOT finished", [user, zoneId]);
}
const stationCommand = { stationId: station.id };

beforeAll(async () => {
  db = new PGlite();
  await installWarehouseCareFixture(db);
  const legacy = await setup();
  legacyUser = legacy.user;
  await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [legacyUser,
    { ...legacy.plan, optionInventory: [{ code: "SIM-WATER-02", quantity: 3 }],
      zones: legacy.plan.zones.map(z => z.id === "a" ? { ...z, optionCodes: ["SIM-WATER-02"] } : z) },
  ]);
  await db.query("INSERT INTO kq_warehouse_irrigation_programs(user_id,station_id,zone_id,placement,quantities,starts_at,expires_at) VALUES($1,$2,'a',$3,$4,now()-interval '1 minute',now()+interval '1 hour')",
    [legacyUser, station.id, station, { [base]: 2 }]);
  await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,held_units) SELECT id,$2,1,1,'{[3,4)}' FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'",
    [legacyUser, supplement]);
  await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,held_units) SELECT id,$2,2,0,'{[3,5)}' FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='c'",
    [legacyUser, base]);
  await db.query(`INSERT INTO kq_warehouse_cleaning_work(user_id,request_key,step,actor,run_id,zone_id,order_id,position,queued_at,care_status)
    SELECT user_id,gen_random_uuid(),'nutrition','player',id,warehouse_zone_id,gen_random_uuid(),1,now()+interval '10 minutes','queued'
    FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='c'`, [legacyUser]);
  await db.query("UPDATE kq_warehouse_input_stock SET quantity=4,remaining_units='{[0,4)}' WHERE user_id=$1 AND code=$2", [legacyUser, supplement]);
  await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,$2,2,2,'{[0,2)}')", [legacyUser, live]);
  await installWarehouseIrrigationFixture(db);
  for (const name of ["rpc_kq_update_run_state", "rpc_kq_update_campaign_state"]) {
    await db.exec(`CREATE FUNCTION ${name}(p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,p_action text,p_next_state jsonb,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE no_work boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
  no_work:=(false);
  UPDATE kq_runs SET state=p_next_state WHERE id=p_run_id AND user_id=p_user_id AND updated_at=p_expected_updated_at;
  RETURN p_next_state;
END $$;`);
  }
  await db.exec(readFileSync("supabase/migrations/20261201000700_kq_irrigation_stage_timeline.sql", "utf8"));
}, 30_000);
afterAll(async () => { await db?.close(); });

describe("irrigation network and physical stock", () => {
  it("reports an empty tank only in the affected bed until a confirmed refill", async () => {
    const { user } = await setup({ width: 6 });
    await care(user, { action: "buy-lines", quantity: 6, expectedCents: 1626, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    await lay(user, "a"); await connect(user, "a");
    await db.query("UPDATE kq_warehouse_irrigation_links SET program_kind='water',next_at=now()-interval '65 seconds' WHERE user_id=$1 AND zone_id='a'", [user]);
    const readBlock = (snapshot: Awaited<ReturnType<typeof care>>, zoneId: string) => kqWaterProgramBlock(
      snapshot.programs.find(p => p.zoneId === zoneId), snapshot.network.zones.find(z => z.zoneId === zoneId), snapshot.network.stations[0],
    );
    const blocked = await care(user);
    expect(readBlock(blocked, "a")).toEqual({ reason: "Cuve vide", action: "tank" });
    expect(readBlock(blocked, "b")).toBeUndefined();
    expect(blocked.network.history.filter(item => item.kind === "blocked")).toHaveLength(1);
    expect(lastKqWaterReceipt(blocked.network.history, "a", "2024-01-01T00:00:00Z", blocked.serverNow)).toBeUndefined();
    const reload = await care(user);
    expect(readBlock(reload, "a")).toEqual(readBlock(blocked, "a"));
    expect(reload.network.history).toEqual(blocked.network.history);

    const refilled = await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    expect(refilled.programs).toContainEqual({ stationId: station.id, zoneId: "a", status: "scheduled", reason: null });
    expect(readBlock(refilled, "a")).toBeUndefined();
    expect(refilled.network.cashCents).toBe(blocked.network.cashCents);
    expect(refilled.network.history.some(item => item.kind === "distributed")).toBe(false);
  });

  it("announces scheduled and pending beds before rinsing without changing anything until the flush", async () => {
    const { user } = await setup({ width: 2 });
    await care(user, { action: "buy-lines", quantity: 4, expectedCents: 1084, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    for (const zoneId of ["a", "b"]) { await lay(user, zoneId); await connect(user, zoneId); }
    await db.query("UPDATE kq_runs SET warehouse_water_percent=48,warehouse_water_at=now() WHERE user_id=$1", [user]);
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    for (const zoneId of ["a", "b"]) await care(user, { ...stationCommand, action: "program", enabled: true, kind:"water", zoneId, requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "cycle", zoneIds: ["b"], requestKey: randomUUID() });
    const before = await care(user);
    expect(getKqIrrigationRinseImpact(before.network, station.id)).toEqual([
      { zoneId: "b", phase: "running" }, { zoneId: "a", phase: "scheduled" },
    ]);
    const noConfirmation = await care(user);
    expect(noConfirmation.network).toEqual(before.network);
    const flush = { ...stationCommand, action: "flush", requestKey: randomUUID() } as const;
    const rinsed = await care(user, flush);
    expect(rinsed.network.stations[0].remainingLitres).toBe(0);
    expect(rinsed.network.zones.filter(z => z.programEnabled).map(z => [z.zoneId, z.nextAt])).toEqual([["a", null], ["b", null]]);
    expect(rinsed.network.cycles).toEqual([expect.objectContaining({ zoneId: "b", status: "blocked" })]);
    expect(rinsed.network.history.filter(x => x.kind === "discarded")).toEqual([expect.objectContaining({ waterLitres: 60 })]);
    expect(rinsed.network.history.filter(x => x.kind === "distributed")).toHaveLength(0);
    expect((await care(user, flush)).network.history).toEqual(rinsed.network.history);
  });

  it.each(["water", "nutrition"] as const)("only schedules compatible programs immediately after filling with %s", async kind => {
    const { user } = await setup({ width: 2 });
    await care(user, { action: "buy-lines", quantity: 6, expectedCents: 1626, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    for (const zoneId of ["a", "b", "c"]) { await lay(user, zoneId); await connect(user, zoneId); }
    await db.query("UPDATE kq_runs SET warehouse_water_percent=48,warehouse_water_at=now() WHERE user_id=$1", [user]);
    await care(user, { ...stationCommand, action: "program", enabled: true, kind: "water", zoneId: "a", requestKey: randomUUID() });
    for (const zoneId of ["b", "c"]) {
      await care(user, { ...stationCommand, action: "program", enabled: true, kind: "nutrition", zoneId, requestKey: randomUUID() });
    }
    const ready = kind === "water" ? "a" : "b";
    const wrongKind = kind === "water" ? "b" : "a";
    const fill = { ...stationCommand, action: "fill", kind, zoneIds: [ready], requestKey: randomUUID() } as const;
    const stocked = await care(user, fill);
    expect(stocked.programs.find(p => p.zoneId === ready)).toMatchObject({ status: "scheduled", reason: null });
    expect(stocked.programs.find(p => p.zoneId === wrongKind)).toMatchObject({ status: "blocked", reason: "Recette différente dans la cuve." });
    expect(stocked.programs.find(p => p.zoneId === "c")).toMatchObject({ status: "blocked",
      reason: kind === "nutrition" ? "Aucun apport préparé pour cette zone." : "Recette différente dans la cuve." });
    expect(stocked.network.zones.find(z => z.zoneId === wrongKind)).toMatchObject({ nextAt: null, programEnabled: true });
    const forecast = getKqIrrigationNextPasses(stocked.network, stocked.network.stations[0], stocked.needs);
    expect(forecast.wantedLitres).toBe(2);
    expect(forecast.passes.filter(p => p.phase === "scheduled").map(p => p.zoneId)).toEqual([ready]);
    expect(stocked.network.history.filter(x => x.kind === "distributed")).toHaveLength(0);
    expect((await care(user, fill)).network.history).toEqual(stocked.network.history);
    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=now()-interval '16 seconds' WHERE user_id=$1 AND next_at IS NOT NULL", [user]);
    const settled = await care(user);
    expect(settled.network.history.filter(x => x.kind === "distributed")).toEqual([
      expect.objectContaining({ zoneId: ready, waterLitres: 2, inputDoses: Number(kind === "nutrition") }),
    ]);
    expect(settled.network.history.filter(x => x.kind === "blocked")).toHaveLength(0);
    expect((await care(user)).network.history).toEqual(settled.network.history);
  });

  it("resumes the same water program after the other bed uses the nutrition, then rinse and refill", async () => {
    const { user } = await setup({ width: 2 });
    await care(user, { action: "buy-lines", quantity: 4, expectedCents: 1084, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    for (const zoneId of ["a", "b"]) { await lay(user, zoneId); await connect(user, zoneId); }
    await db.query("UPDATE kq_runs SET warehouse_water_percent=48,warehouse_water_at=now() WHERE user_id=$1", [user]);
    await care(user, { ...stationCommand, action: "fill", kind: "nutrition", zoneIds: ["b"], requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "program", enabled: true, kind: "water", zoneId: "a", requestKey: randomUUID() });
    const refill = { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() } as const;
    const passage = (state: Awaited<ReturnType<typeof care>>) => kqWaterProgramBlock(
      state.programs.find(p => p.zoneId === "a"), state.network.zones.find(z => z.zoneId === "a"), state.network.stations[0]);
    const receipt = (state: Awaited<ReturnType<typeof care>>, zone: string) =>
      lastKqWaterReceipt(state.network.history, zone, "2024-01-01T00:00:00Z", state.serverNow);

    const blocked = await care(user);
    expect(passage(blocked)?.action).toBe("tank-conflict");
    expect(receipt(blocked, "a")).toBeUndefined();
    await care(user, { ...stationCommand, action: "cycle", zoneIds: ["b"], requestKey: randomUUID() });
    await finishNetwork(user, "b");
    const drained = await care(user);
    expect(drained.network.stations[0]).toMatchObject({ recipe: "nutrition", status: "cleaning", remainingLitres: 0 });
    expect(passage(drained)).toEqual({ reason: "Cuve à rincer avant remplissage", action: "tank" });
    expect(getKqIrrigationNextPasses(drained.network, drained.network.stations[0], drained.needs).passes)
      .toContainEqual(expect.objectContaining({ zoneId: "a", phase: "blocked", reason: "Cuve à rincer avant remplissage" }));
    expect(drained.network.history.filter(x => x.kind === "distributed")).toEqual([expect.objectContaining({ zoneId: "b", inputDoses: 1, waterLitres: 2 })]);
    expect(receipt(drained, "b")).toBeUndefined();
    await expect(care(user, refill)).rejects.toThrow("kq_irrigation_flush");
    const rinsed = await care(user, { ...stationCommand, action: "flush", requestKey: randomUUID() });
    expect(rinsed.network.stations[0]).toMatchObject({ status: "empty", remainingLitres: 0, recipe: null });
    expect(passage(rinsed)).toEqual({ reason: "Cuve vide", action: "tank" });
    expect(receipt(rinsed, "a")).toBeUndefined();
    const refilled = await care(user, refill);
    expect(refilled.programs).toEqual([{ zoneId: "a", stationId: station.id, status: "scheduled", reason: null }]);
    expect(refilled.network.stations[0].remainingLitres).toBe(60);
    expect(receipt(refilled, "a")).toBeUndefined();
    const repeated = await care(user, refill);
    expect(repeated.network.history).toEqual(refilled.network.history);
    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=now()-interval '16 seconds' WHERE user_id=$1 AND zone_id='a'", [user]);
    const settled = await care(user);
    expect(receipt(settled, "a")).toMatchObject({ waterLitres: 2, inputDoses: 0, stationId: station.id });
    expect(settled.network.stations[0].remainingLitres).toBe(58);
    expect(receipt(settled, "b")).toBeUndefined();
    expect((await care(user)).network.history).toEqual(settled.network.history);

    // Reopen a copy of the exact PostgreSQL data directory, not browser state or a mocked response.
    const reopened = await PGlite.create({ loadDataDir: await db.dumpDataDir("gzip") });
    try {
      const row = await reopened.query<{ value: KqWarehouseCareSnapshot }>("SELECT rpc_kq_warehouse_care_orders($1,NULL) value", [user]);
      expect(row.rows[0].value.network!.history).toEqual(settled.network.history);
      expect(row.rows[0].value.network!.stations[0].remainingLitres).toBe(58);
    } finally { await reopened.close(); }
  });

  it("keeps a moved connection stopped until the player revalidates it and activates the program again", async () => {
    const { user, plan } = await setup({ width: 6 });
    await care(user, { action: "buy-lines", quantity: 6, expectedCents: 1626, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    await lay(user, "a"); await connect(user, "a");
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "program", enabled: true, kind: "water", zoneId: "a", requestKey: randomUUID() });
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",
      [user, { ...plan, stationPlacements: [{ ...station, x: station.x + 1 }] }]);
    const invalid = await care(user);
    const link = invalid.network.zones.find(z => z.zoneId === "a");
    expect(link?.status).toBe("invalid");
    expect(kqWaterProgramBlock(invalid.programs.find(p => p.zoneId === "a"), link, invalid.network.stations[0]))
      .toEqual({ action: "link", reason: "Raccordement à vérifier" });
    expect(invalid.network.stations[0].remainingLitres).toBe(60);
    expect(invalid.network.history.some(item => item.kind === "distributed")).toBe(false);

    await lay(user, "a");
    const reconnected = await connect(user, "a");
    expect(reconnected.network.zones.find(z => z.zoneId === "a")).toMatchObject({ status: "connected", programEnabled: false });
    expect(reconnected.network.cashCents).toBe(invalid.network.cashCents);
    const resumed = await care(user, { ...stationCommand, action: "program", enabled: true, kind: "water", zoneId: "a", requestKey: randomUUID() });
    expect(resumed.programs).toContainEqual({ stationId: station.id, zoneId: "a", status: "scheduled", reason: null });
    expect(resumed.programs.some(p => p.zoneId === "b")).toBe(false);
  });

  it("does not infer a reconnected bed’s program from the preparation reserved for its neighbour", async () => {
    const { user } = await setup({ width: 2 });
    await care(user, { action: "buy-lines", quantity: 4, expectedCents: 1084, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    await lay(user, "a"); await connect(user, "a");
    await lay(user, "b"); await connect(user, "b");
    const program = (zoneId: string, kind: "water" | "nutrition") =>
      care(user, { ...stationCommand, action: "program", enabled: true, kind, zoneId, requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    await program("a", "water");
    await care(user, { ...stationCommand, action: "disconnect", zoneId: "a", requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "flush", requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "fill", kind: "nutrition", zoneIds: ["b"], requestKey: randomUUID() });
    await program("b", "nutrition");
    await connect(user, "a");
    const reloaded = await care(user);
    expect(reloaded.programs.map(p => p.zoneId)).toEqual(["b"]);
    expect(reloaded.network.zones.find(z => z.zoneId === "a")).toMatchObject({ status: "connected", programKind: null });
    const attempted = await program("a", "water");
    expect(attempted.programs.find(p => p.zoneId === "a")).toMatchObject({ status: "blocked", reason: "Recette différente dans la cuve." });
    expect(attempted.network.zones.find(z => z.zoneId === "a")?.programKind).toBe("water");
    expect(attempted.network.zones.find(z => z.zoneId === "b")).toEqual(reloaded.network.zones.find(z => z.zoneId === "b"));
    expect(attempted.network.stations).toEqual(reloaded.network.stations);
    expect(attempted.network.history).toEqual(reloaded.network.history);
  });

  it("forecasts the shortage and leaves positive insufficient tank stock untouched", async () => {
    const { user } = await setup({ width: 6 });
    await care(user, { action:"buy-lines",quantity:6,expectedCents:1626,expectedLineUnitsOwned:0,requestKey:randomUUID() });
    await lay(user,"a"); await connect(user,"a");
    await care(user,{...stationCommand,action:"fill",kind:"water",zoneIds:["a"],requestKey:randomUUID()});
    await db.query("UPDATE kq_warehouse_irrigation_tanks SET litres=4 WHERE user_id=$1", [user]);
    await db.query("UPDATE kq_warehouse_irrigation_links SET program_kind='water',next_at=now()+interval '1 hour' WHERE user_id=$1 AND zone_id='a'",[user]);

    const before = await care(user);
    const forecast = getKqIrrigationNextPasses(before.network, before.network.stations[0], before.needs);
    expect(forecast).toMatchObject({wantedLitres:6,missingLitres:2,passes:[{zoneId:"a",phase:"scheduled",litres:6}]});

    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=now()-interval '1 second' WHERE user_id=$1 AND zone_id='a'",[user]);
    const after = await care(user);
    const paused = getKqIrrigationNextPasses(after.network, after.network.stations[0], after.needs);
    expect(paused).toMatchObject({wantedLitres:null,missingLitres:null,passes:[{zoneId:"a",phase:"blocked",reason:"Volume insuffisant pour irriguer toute la zone."}]});
    expect(after.network.stations[0].remainingLitres).toBe(4);
    expect(after.network.history.filter(item=>item.kind==="blocked")).toHaveLength(1);
    expect(after.network.history.some(item=>item.kind==="distributed")).toBe(false);
    expect(after.network.cycles).toHaveLength(0);
    const reread = await care(user);
    expect(reread.network.history.filter(item=>item.kind==="blocked")).toHaveLength(1);
  });


  it("reads the real area and queued recipe without consuming or duplicating a cycle", async () => {
    const { user, plan } = await setup({ width: 2 });
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [user,
      {...plan, zones:plan.zones.map(z=>z.id==="a"?{...z,width:3}:z)}]);
    await care(user, { action:"buy-lines",quantity:3,expectedCents:813,expectedLineUnitsOwned:0,requestKey:randomUUID() });
    await lay(user,"a"); await connect(user,"a");
    await care(user,{...stationCommand,action:"fill",kind:"water",zoneIds:["a"],requestKey:randomUUID()});
    const planned=await care(user,{...stationCommand,action:"cycle",zoneIds:["a"],requestKey:randomUUID()});
    expect(planned.needs.find(n=>n.zoneId==="a")?.activeAreaM2).toBe(2);
    expect(planned.network.cycles).toEqual([expect.objectContaining({zoneId:"a",kind:"water",status:"running"})]);
    const initial=planned.network.stations[0].remainingLitres;
    const reread=await care(user);
    expect(reread.network.stations[0].remainingLitres).toBe(initial);
    await finishNetwork(user,"a");
    const result=await care(user);
    expect(result.network.history.filter(x=>x.kind==="distributed")).toEqual([expect.objectContaining({zoneId:"a",waterLitres:2})]);
    expect(result.network.stations[0].remainingLitres).toBe(initial-2);
  });

  it("expires each live batch independently and keeps historical units in the same stock", async () => {
    const snapshotItem = () => value<{ availableQuantity: number; liveUseBy?: string }>(
      "SELECT item value FROM jsonb_array_elements(rpc_kq_warehouse_preparations($1)->'items') item WHERE item->>'code'=$2",
      [legacyUser, live],
    );
    expect(await snapshotItem()).toMatchObject({ availableQuantity: 2 });
    const addBatch = () => db.query(
      "UPDATE kq_warehouse_input_stock SET issued=issued+2,quantity=quantity+2,remaining_units=remaining_units+int8multirange(int8range(issued,issued+2)) WHERE user_id=$1 AND code=$2",
      [legacyUser, live],
    );
    await addBatch();
    const first = await snapshotItem();
    expect(first.availableQuantity).toBe(4);
    expect(Date.parse(first.liveUseBy!) - Date.now()).toBeGreaterThan(47 * 3_600_000);
    await db.query("UPDATE kq_warehouse_live_batches SET use_by=clock_timestamp()+interval '1 hour' WHERE user_id=$1 AND code=$2 AND first_unit=2", [legacyUser, live]);
    await addBatch();
    expect((await snapshotItem()).availableQuantity).toBe(6);
    expect(Date.parse((await snapshotItem()).liveUseBy!) - Date.now()).toBeLessThan(3_600_001);
    await db.query("UPDATE kq_warehouse_live_batches SET use_by=clock_timestamp()-interval '1 minute' WHERE user_id=$1 AND code=$2 AND first_unit=2", [legacyUser, live]);
    const current = await snapshotItem();
    expect(current.availableQuantity).toBe(4);
    expect(Date.parse(current.liveUseBy!) - Date.now()).toBeGreaterThan(47 * 3_600_000);
    await db.query(
      "INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,held_units,seed_units) SELECT id,$2,1,0,'{[2,3)}','{[0,6)}' FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'",
      [legacyUser, live],
    );
    expect(await value<number>("SELECT available::int value FROM kq_supply_run_stock($1) WHERE zone_id='a' AND code=$2", [legacyUser, live])).toBe(4);
    await expect(db.query(
      "UPDATE kq_warehouse_input_stock SET quantity=quantity-1,remaining_units=remaining_units-'{[2,3)}'::int8multirange WHERE user_id=$1 AND code=$2",
      [legacyUser, live],
    )).rejects.toThrow("kq_preparation_reserved");
    const run = await value<string>("SELECT id value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [legacyUser]);
    await db.query("SELECT kq_warehouse_consume_inputs($1,$2,$3)", [legacyUser, run, { [live]: 1 }]);
    expect(await value<string>("SELECT remaining_units::text value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2", [legacyUser, live])).toBe("{[1,6)}");
    await db.query("UPDATE kq_warehouse_live_batches SET use_by=clock_timestamp()-interval '1 second' WHERE user_id=$1 AND code=$2", [legacyUser, live]);
    const older = await snapshotItem();
    expect(older.availableQuantity).toBe(1);
    expect(older.liveUseBy).toBeUndefined();
  });

  it("reconciles an old line resale with the converted inventory and protects lines still laid elsewhere", async () => {
    const { user, plan } = await setup();
    const withOldLines = { ...plan, optionInventory: [{ code: "SIM-WATER-02", quantity: 3 }] };
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [user, withOldLines]);
    await db.query("INSERT INTO kq_warehouse_irrigation_lines VALUES($1,3,3)", [user]);
    await lay(user, "b");
    const sale = () => db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",
      [user, { ...withOldLines, optionInventory: [], zones: plan.zones.filter(z => z.id !== "a") }]);
    await expect(sale()).rejects.toThrow("irrigation_resale_lines_in_use");
    await care(user, { action: "release-lines", zoneId: "b", stationId: station.id, requestKey: randomUUID() });
    await sale();
    await sale();
    expect(await value<number>("SELECT owned+legacy_units value FROM kq_warehouse_irrigation_lines WHERE user_id=$1", [user])).toBe(0);
  });
  it("migrates only identifiable purchased lines and releases historic holds once", async () => {
    const snapshot = await care(legacyUser);
    expect(snapshot.network.lineUnitsOwned).toBe(3);
    expect(snapshot.network.lineUnitsAvailable).toBe(3);
    expect(snapshot.network.zones.every(z => z.status === "manual" && !z.programEnabled)).toBe(true);
    expect(snapshot.network.nutritionReserved).toEqual({ [base]: 1, [supplement]: 0 });
    expect(snapshot.network.nutritionStock).toEqual({ [base]: 4, [supplement]: 4 });
    expect(await value<number>("SELECT i.consumed value FROM kq_warehouse_run_inputs i JOIN kq_runs r ON r.id=i.run_id WHERE r.user_id=$1 AND i.code=$2",
      [legacyUser, supplement])).toBe(1);
    expect((await care(legacyUser)).network.history).toEqual(snapshot.network.history);
    const pending = snapshot.missions.find(m => m.zoneId === "c")!;
    const cancelled = await care(legacyUser, { action: "cancel", missionId: pending.id, requestKey: randomUUID() });
    expect(cancelled.network.nutritionReserved).toEqual({ [base]: 0, [supplement]: 0 });
    expect(cancelled.network.nutritionStock).toEqual({ [base]: 5, [supplement]: 4 });
  });

  it("uses the real manual queue without a station and accepts recently bought inputs", async () => {
    const { user } = await setup({ withStation: false });
    const offer = (await care(user, { action: "quote", kind: "water", zoneIds: ["a"] })).quote!;
    const visit = await care(user, { action: "enqueue", kind: "water", zoneIds: ["a"], expectedQuoteKey: offer.quoteKey, requestKey: randomUUID() });
    expect(visit.missions[0]).toMatchObject({ zoneId: "a", status: "travel", actorId: "player" });
    await finishManual(user);
    expect((await care(user)).needs.map(n => n.status)).toEqual(["good", "care", "care"]);
    const nutrition = { kind: "nutrition", zoneIds: ["a", "b"], productCode: supplement } as const;
    const quote = (await care(user, { ...nutrition, zoneIds: [...nutrition.zoneIds], action: "quote" })).quote!;
    const queued = await care(user, { ...nutrition, zoneIds: [...nutrition.zoneIds], action: "enqueue", expectedQuoteKey: quote.quoteKey, requestKey: randomUUID() });
    expect(queued.network.nutritionReserved[supplement]).toBe(2);
    const second = queued.missions.find(m => m.kind === "nutrition" && m.zoneId === "b")!;
    expect((await care(user, { action: "cancel", missionId: second.id, requestKey: randomUUID() })).network.nutritionReserved[supplement]).toBe(1);
    await finishManual(user);
    const completed = await care(user);
    expect(completed.network.nutritionStock[supplement]).toBe(4);
    expect(completed.network.nutritionReserved[supplement]).toBe(0);
    expect(completed.network.zones[0]).toMatchObject({ lastNutritionProduct: supplement });
    expect(completed.needs[0].nutritionStatus).toBe("recent");
    expect(await value<object>("SELECT state#>'{warehousePreparations,a,used}' value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user])).toEqual({});
    expect((await care(user)).network.nutritionStock[supplement]).toBe(4);
  });

  it("quotes, reserves and consumes the exact manual dose once without a second purchase", async () => {
    const { user } = await setup({ withStation: false, width: 2, stock: 2 });
    const choice = { kind: "nutrition", zoneIds: ["a"], productCode: supplement, inputDoses: 2 } as const;
    const offer = (await care(user, { ...choice, action: "quote" })).quote!;
    expect(offer.inputDoses).toBe(2);
    expect(offer.targets[0]).toMatchObject({ accepted: true, waterLitres: 2, inputDoses: 2, maxInputDoses: 2 });
    expect((await care(user, { ...choice, inputDoses: 3, action: "quote" })).quote!.targets[0])
      .toMatchObject({ accepted: false, reason: "Quantité trop élevée pour cette surface.", maxInputDoses: 2 });
    await expect(care(user, { ...choice, inputDoses: 1.5, action: "quote" })).rejects.toThrow("kq_care_order_invalid");
    const command = { ...choice, action: "enqueue", expectedQuoteKey: offer.quoteKey, requestKey: randomUUID() } as const;
    await expect(care(user, { ...command, inputDoses: 1 })).rejects.toThrow("kq_care_order_quote_changed");
    const reserved = await care(user, command);
    expect(reserved.network.nutritionReserved[supplement]).toBe(2);
    expect(reserved.network.nutritionStock[supplement]).toBe(0);
    expect(await value<number>("SELECT quantity value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2", [user, supplement])).toBe(2);
    expect(reserved.network.cashCents).toBe(250000);
    await finishManual(user);
    const applied = await care(user, command);
    expect(applied.network.nutritionReserved[supplement]).toBe(0);
    expect(applied.network.nutritionStock[supplement]).toBe(0);
    expect(applied.network.cashCents).toBe(250000);
    expect(applied.network.history.filter(entry => entry.kind === "distributed"))
      .toEqual([expect.objectContaining({ zoneId: "a", waterLitres: 2, inputDoses: 2 })]);
    expect(await value<boolean>("SELECT kq_irrigation_nutrition_recent(id,warehouse_nutrition_at+interval '4 hours 15 minutes') value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]))
      .toBe(true);
    expect(await value<number>("SELECT count(*)::int value FROM kq_runs WHERE user_id=$1 AND warehouse_nutrition_at IS NOT NULL", [user])).toBe(1);
  });

  it("keeps a shelf intervention local, using a compatible preparation only once", async () => {
    const { user } = await setup();
    const choice = { ...stationCommand, kind: "nutrition", zoneIds: ["a"], productCode: base, inputDoses: 1 } as const;
    const quote = () => care(user, { ...choice, action: "quote" }).then(snapshot => snapshot.quote!);
    expect((await quote()).targets[0]).toMatchObject({ accepted: false, reason: "Pose des lignes requise." });
    await care(user, { action: "buy-lines", quantity: 4, expectedCents: 4 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    for (const zoneId of ["a", "b"]) {
      await lay(user, zoneId);
      await connect(user, zoneId);
    }

    const offer = await quote();
    expect(offer).toMatchObject({ inputDoses: 1, preparedInputDoses: 1, workHours: .5, durationSeconds: 14 });
    expect(offer.targets[0]).toMatchObject({ accepted: true, waterLitres: 2 });
    const program = { ...stationCommand, action: "program", zoneId: "b" } as const;
    await care(user, { ...program, enabled: true, requestKey: randomUUID() });
    expect((await quote()).targets[0]).toMatchObject({ accepted: false, reason: expect.stringContaining("programmes") });
    const command = { ...choice, action: "enqueue", expectedQuoteKey: offer.quoteKey, requestKey: randomUUID() } as const;
    await expect(care(user, command)).rejects.toThrow("kq_care_order_quote_changed");
    const protectedProgram = await care(user);
    expect(protectedProgram.network.nutritionStock[base]).toBe(5);
    expect(protectedProgram.network.zones[1].programEnabled).toBe(true);

    await care(user, { ...program, enabled: false, requestKey: randomUUID() });
    const started = await care(user, command);
    expect(started.network.nutritionStock[base]).toBe(4);
    expect(started.network.stations[0]).toMatchObject({ remainingLitres: 2, inputDoses: 1, productCode: base });
    expect(started.network.cycles).toEqual([expect.objectContaining({ zoneId: "a" })]);
    expect((await care(user, { ...choice, stationId: undefined, action: "quote" })).quote!.targets[0])
      .toMatchObject({ accepted: false, reason: "Un apport par le réseau est déjà prévu." });
    await finishNetwork(user, "a");
    const replay = await care(user, command);
    expect(replay.network.cashCents).toBe(250000 - 4 * 271);
    expect(replay.network.nutritionStock[base]).toBe(4);
    expect(replay.network.history.filter(entry => entry.kind === "distributed"))
      .toEqual([expect.objectContaining({ zoneId: "a", waterLitres: 2, inputDoses: 1 })]);

    await care(user, { ...stationCommand, action: "flush", requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "fill", kind: "nutrition", productCode: supplement, zoneIds: ["b"], requestKey: randomUUID() });
    const preparedChoice = { ...choice, zoneIds: ["b"], productCode: supplement } as const;
    const wrongProduct = (await care(user, { ...preparedChoice, productCode: base, action: "quote" })).quote!;
    expect(wrongProduct.targets[0]).toMatchObject({ accepted: false, reason: expect.stringContaining("autre recette") });
    const ready = (await care(user, { ...preparedChoice, action: "quote" })).quote!;
    expect(ready).toMatchObject({ inputDoses: 0, preparedInputDoses: 1, workHours: 0 });
    const usingReady = await care(user, { ...preparedChoice, action: "enqueue", expectedQuoteKey: ready.quoteKey, requestKey: randomUUID() });
    expect(usingReady.network.nutritionStock[supplement]).toBe(4);
    expect(usingReady.network.history.filter(entry => entry.kind === "prepared")).toHaveLength(2);
  });

  it("requires paid, allocated and connected lines and serializes capacity over explicit targets", async () => {
    const { user } = await setup({ width: 35 });
    const program = { ...stationCommand, action: "program", zoneId: "a", enabled: true, requestKey: randomUUID() } as const;
    await expect(care(user, program)).rejects.toThrow("kq_irrigation_connection");
    const buy = { action: "buy-lines", quantity: 70, expectedCents: 70 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() } as const;
    expect((await care(user, buy)).network.lineUnitsAvailable).toBe(70);
    expect((await care(user, buy)).network.cashCents).toBe(250000 - 70 * 271);
    await expect(care(user, { ...buy, quantity: 71 })).rejects.toThrow("kq_care_order_conflict");
    await expect(care(user, { ...buy, requestKey: randomUUID() })).rejects.toThrow("kq_irrigation_line_stock_changed");
    await expect(care(user, program)).rejects.toThrow("kq_irrigation_connection");
    expect((await lay(user, "a")).network.zones[0].status).toBe("laid");
    await expect(care(user, program)).rejects.toThrow("kq_irrigation_connection");
    await connect(user, "a");
    await lay(user, "b");
    await connect(user, "b");
    await expect(lay(user, "c")).rejects.toThrow("kq_irrigation_lines");
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a", "b"], requestKey: randomUUID() });
    const cycle = { ...stationCommand, action: "cycle", zoneIds: ["a", "b", "c"], requestKey: randomUUID() } as const;
    const queued = await care(user, cycle);
    expect(queued.network.cycles.map(event => event.status)).toEqual(["running", "queued"]);
    expect(queued.network.history).toContainEqual(expect.objectContaining({ zoneId: "c", kind: "blocked", waterLitres: 0 }));
    expect((await care(user, cycle)).network.cycles).toHaveLength(2);
    await finishNetwork(user, "a");
    await finishNetwork(user, "b");
    // Make the first pass due first, independent of UUID sorting for tied events.
    await db.query("UPDATE kq_warehouse_irrigation_cycles SET ends_at=ends_at-interval '2 seconds' WHERE user_id=$1 AND zone_id='a'", [user]);
    const settled = await care(user);
    expect(settled.needs.map(n => n.status)).toEqual(["good", "care", "care"]);
    expect(settled.network.stations[0].remainingLitres).toBe(25);
    expect(settled.network.cycles).toContainEqual(expect.objectContaining({ zoneId: "b", status: "blocked", reason: expect.stringContaining("Volume insuffisant") }));
  });

  it("debites the raw recipe once, preserves the remainder on interruption, and discards it on flush", async () => {
    const { user, plan } = await setup();
    await care(user, { action: "buy-lines", quantity: 4, expectedCents: 4 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    for (const zoneId of ["a", "b"]) {
      await lay(user, zoneId);
      await connect(user, zoneId);
    }
    const fill = { ...stationCommand, action: "fill", kind: "nutrition", zoneIds: ["a", "b"], requestKey: randomUUID() } as const;
    await expect(care(user, { ...fill, productCode: "CARE-SEAWEED" as typeof base })).rejects.toThrow("kq_irrigation_input");
    expect((await care(user, fill)).network.nutritionStock[base]).toBe(3);
    const prepared = await care(user, fill);
    expect(prepared.network.nutritionStock[base]).toBe(3);
    expect(prepared.network.stations[0]).toMatchObject({ remainingLitres: 4, inputDoses: 2, injectorInstalled: false, preparationWorkHours: .5 });
    await expect(care(user, { ...fill, productCode: supplement, requestKey: randomUUID() })).rejects.toThrow("kq_irrigation_flush");
    await care(user, { ...stationCommand, action: "cycle", zoneIds: ["a", "b"], requestKey: randomUUID() });
    await finishNetwork(user, "a");
    const afterFirst = await care(user);
    expect(afterFirst.network.stations[0]).toMatchObject({ remainingLitres: 2, inputDoses: 1 });
    expect(afterFirst.network.zones[0].lastNutritionProduct).toBe(base);
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [user, { ...plan, zones: plan.zones.map(z => z.id === "b" ? { ...z, x: z.x + 1 } : z) }]);
    await finishNetwork(user, "b");
    const moved = await care(user);
    expect(moved.network.zones[1].status).toBe("invalid");
    expect(moved.network.cycles).toContainEqual(expect.objectContaining({ zoneId: "b", status: "blocked" }));
    expect(moved.network.stations[0]).toMatchObject({ remainingLitres: 2, inputDoses: 1 });
    const flushed = await care(user, { ...stationCommand, action: "flush", requestKey: randomUUID() });
    expect(flushed.network.nutritionStock[base]).toBe(3);
    expect(flushed.network.history).toContainEqual(expect.objectContaining({ kind: "discarded", waterLitres: 2, inputDoses: 1 }));
  });

  it("settles the same automatic events after one absence and several visits", async () => {
    const getReady = async () => {
      const { user, plan } = await setup({ width: 35 });
      await care(user, { action: "buy-lines", quantity: 35, expectedCents: 35 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
      await lay(user, "a");
      await connect(user, "a");
      await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
      await care(user, { ...stationCommand, action: "program", zoneId: "a", enabled: true, requestKey: randomUUID() });
      return { user, plan };
    };
    const single = await getReady();
    const iterative = await getReady();
    const finalAt = new Date();
    const firstAt = new Date(finalAt.getTime() - 3 * 3_600_000);
    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=$1 WHERE user_id IN ($2,$3)", [firstAt, single.user, iterative.user]);
    for (const at of [new Date(firstAt.getTime() + 30_000), new Date(firstAt.getTime() + 3_600_000), finalAt]) {
      await db.query("SELECT kq_warehouse_care_settle($1,$2,$3,true)", [iterative.user, iterative.plan, at]);
    }
    await db.query("SELECT kq_warehouse_care_settle($1,$2,$3,true)", [single.user, single.plan, finalAt]);
    const resumed = await care(single.user);
    const visited = await care(iterative.user);
    expect(resumed.network.stations[0].remainingLitres).toBe(25);
    expect(resumed.network.stations).toEqual(visited.network.stations);
    expect(resumed.network.zones).toEqual(visited.network.zones);
    expect(resumed.network.zones[0]).toMatchObject({ programEnabled: true, nextAt: null, reason: expect.stringContaining("Volume insuffisant") });
    expect(resumed.network.history.filter(h => h.kind === "distributed").map(({ id: _id, ...entry }) => entry))
      .toEqual(visited.network.history.filter(h => h.kind === "distributed").map(({ id: _id, ...entry }) => entry));
  });

  it("applies a due network pass at the previous stage before the culture RPC advances", async () => {
    const { user } = await setup();
    await care(user, { action: "buy-lines", quantity: 2, expectedCents: 2 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    await lay(user, "a");
    await connect(user, "a");
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "cycle", zoneIds: ["a"], requestKey: randomUUID() });
    await db.query("UPDATE kq_warehouse_irrigation_cycles SET starts_at=now()-interval '5414 seconds',ends_at=now()-interval '90 minutes' WHERE user_id=$1", [user]);
    await db.query("SELECT rpc_kq_update_run_state(user_id,id,updated_at,'advance',jsonb_set(state,'{stageIndex}','2'),NULL) FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    const anchored = await value<number>("SELECT warehouse_water_percent::float value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    expect(anchored).toBeGreaterThan(64.4);
    expect(anchored).toBeLessThan(64.6);
    expect((await care(user)).network.stations[0].remainingLitres).toBe(58);
  });

  it("rechecks the programmed passage after a manual visit", async () => {
    const { user } = await setup();
    await care(user, { action: "buy-lines", quantity: 2, expectedCents: 2 * 271, expectedLineUnitsOwned: 0, requestKey: randomUUID() });
    await lay(user, "a");
    await connect(user, "a");
    await care(user, { ...stationCommand, action: "fill", kind: "water", zoneIds: ["a"], requestKey: randomUUID() });
    const offer = (await care(user, { action: "quote", kind: "water", zoneIds: ["a"] })).quote!;
    await care(user, { action: "enqueue", kind: "water", zoneIds: ["a"], expectedQuoteKey: offer.quoteKey, requestKey: randomUUID() });
    await care(user, { ...stationCommand, action: "program", zoneId: "a", enabled: true, requestKey: randomUUID() });
    await db.query(`UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '85 seconds',
     works_at=now()-interval '73 seconds',ends_at=now()-interval '60 seconds'
     WHERE user_id=$1 AND care_status='active'`, [user]);
    await db.query("UPDATE kq_warehouse_irrigation_links SET next_at=now()-interval '45 seconds' WHERE user_id=$1", [user]);
    const snapshot = await care(user);
    expect(snapshot.missions[0].status).toBe("completed");
    expect(snapshot.network.stations[0].remainingLitres).toBe(60);
    expect(snapshot.network.cycles).toEqual([]);
    expect(snapshot.network.history.filter(h => h.kind === "distributed")).toEqual([
      expect.objectContaining({ zoneId: "a", stationId: null, waterLitres: 2 }),
    ]);
  });

  it.each([false, true])("settles an old multizone tour identically after reconnects, expired=%s", async (expired) => {
    const finalAt = new Date();
    const queuedAt = new Date(finalAt.getTime() - 48 * 3_600_000);
    async function queueTour() {
      const { user, plan } = await setup({ withStation: false });
      await db.query("UPDATE kq_equipment_wallets SET created_at=$2::timestamptz-interval '1 hour' WHERE user_id=$1", [user, queuedAt]);
      await db.query("UPDATE kq_runs SET started_at=$2::timestamptz-interval '4 hours' WHERE user_id=$1", [user, queuedAt]);
      await db.query("INSERT INTO kq_staff_accounts(user_id,state) VALUES($1,$2)", [user,
        { playerWorkDays: { "1": { usedHours: 12 } }, tasks: [] },
      ]);
      await db.query(`INSERT INTO kq_warehouse_cleaning_work
        (user_id,request_key,step,actor,run_id,zone_id,order_id,position,queued_at,care_status)
        SELECT user_id,gen_random_uuid(),'water','player',id,warehouse_zone_id,$3,
          row_number() OVER (ORDER BY warehouse_zone_id),$2,'queued'
        FROM kq_runs WHERE user_id=$1`, [user, queuedAt, randomUUID()]);
      if (expired) {
        await db.query(`INSERT INTO kq_warehouse_cleaning_work(user_id,request_key,step,actor,starts_at,ends_at)
          VALUES($1,gen_random_uuid(),'vacuum','player',$2::timestamptz-interval '1 hour',$2::timestamptz+interval '30 hours')`,
        [user, queuedAt]);
      }
      return { user, plan };
    }
    const single = await queueTour();
    const iterative = await queueTour();
    for (const hours of [1, 5, 25, 48]) {
      const at = new Date(queuedAt.getTime() + hours * 3_600_000);
      await db.query("SELECT kq_warehouse_care_settle($1,$2,$3,true)", [iterative.user, iterative.plan, at]);
    }
    // Personnel reads the same authoritative result before pruning old days or plans.
    await db.query("SELECT rpc_kq_staff_snapshot($1)", [single.user]);
    const resumed = await care(single.user);
    const visited = await care(iterative.user);
    const timeline = ({ missions }: typeof resumed) => missions.map(({ id: _id, orderId: _order, runId: _run, ...mission }) => mission);
    const history = ({ network }: typeof resumed) => network.history
      .map(({ id: _id, ...event }) => event)
      .sort((a, b) => String(a.zoneId).localeCompare(String(b.zoneId)));
    expect(timeline(resumed)).toEqual(timeline(visited));
    expect(history(resumed)).toEqual(history(visited));
    expect(resumed.missions.map(m => m.status)).toEqual(Array(3).fill(expired ? "blocked" : "completed"));
    expect(await value<object>("SELECT state->'playerWorkDays' value FROM kq_staff_accounts WHERE user_id=$1", [single.user]))
      .toEqual(expired ? { "1": { usedHours: 12 } } : { "1": { usedHours: 12 }, "2": { usedHours: 1.5 } });
    expect(await value<object>("SELECT state->'playerWorkDays' value FROM kq_staff_accounts WHERE user_id=$1", [iterative.user]))
      .toEqual(await value<object>("SELECT state->'playerWorkDays' value FROM kq_staff_accounts WHERE user_id=$1", [single.user]));
    if (expired) {
      const deadline = new Date(queuedAt.getTime() + 24 * 3_600_000).toISOString();
      expect(history(resumed).map(event => new Date(event.at).toISOString())).toEqual(Array(3).fill(deadline));
    }
  });
});


it("use la centrale seulement pendant les passages confirmés du moteur, sans compter le manuel ni rejouer le rattrapage", async () => {
  const meter = readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8")
    .split("-- BEGIN PRIVATE IRRIGATION RUNTIME")[1]?.split("-- END PRIVATE IRRIGATION RUNTIME")[0];
  const clock = readFileSync("supabase/migrations/20261205001600_kq_culture_play_windows.sql","utf8");
  if (!meter) throw new Error("Missing irrigation runtime statements");
  await db.exec(`CREATE TABLE public.kq_room_life_preview_accounts(user_id uuid PRIMARY KEY);
    CREATE TABLE public.kq_game_clock_policy(singleton boolean PRIMARY KEY,cutover_at timestamptz);`);
  for (const fn of ["kq_game_elapsed_seconds","rpc_kq_game_clock_cutover"]) {
    const source = clock.match(new RegExp(`CREATE FUNCTION public\\.${fn}\\([\\s\\S]*?\\$\\$;`))?.[0];
    if (!source) throw new Error("Missing clock helper: "+fn);
    await db.exec(source);
  }
  await db.exec(meter);

  const { user, plan } = await setup({width:2});
  const old = await setup({width:2});
  await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[user]);
  expect((await care(old.user)).network.stations[0].runtimeSeconds).toBeNull();
  expect((await care(user)).network.stations[0].runtimeSeconds).toBe(0);
  await care(user,{action:"buy-lines",quantity:8,expectedCents:2168,expectedLineUnitsOwned:0,requestKey:randomUUID()});
  for (const zoneId of ["a","b"]) { await lay(user,zoneId); await connect(user,zoneId); }
  await db.query("UPDATE kq_runs SET warehouse_water_percent=46,warehouse_water_at=now() WHERE user_id=$1",[user]);
  const fill = {...stationCommand,action:"fill",kind:"water",zoneIds:["a","b"],requestKey:randomUUID()} as const;
  const run = {...stationCommand,action:"cycle",zoneIds:["a","b"],requestKey:randomUUID()} as const;
  const read = () => care(user);
  const queued = await care(user,fill);
  expect(queued.network.stations[0].runtimeSeconds).toBe(0);
  expect((await care(user,run)).network.stations[0].runtimeSeconds).toBe(0);
  // One pass before the clock speeds up, one after; both are 14 real seconds.
  await db.exec("INSERT INTO public.kq_game_clock_policy VALUES(true,now()-interval '30 seconds')");
  await db.query(`UPDATE public.kq_warehouse_irrigation_cycles SET
    starts_at=CASE WHEN zone_id='a' THEN now()-interval '55 seconds' ELSE now()-interval '25 seconds' END,
    ends_at=CASE WHEN zone_id='a' THEN now()-interval '41 seconds' ELSE now()-interval '11 seconds' END
    WHERE user_id=$1`,[user]);
  const served = await read();
  expect(served.network.history.filter(i=>i.kind==="distributed").map(i=>i.zoneId).sort()).toEqual(["a","b"]);
  expect(served.network.stations[0].runtimeSeconds).toBe(56);
  expect((await care(user,run)).network.stations[0].runtimeSeconds).toBe(56);
  expect(await value<number>("SELECT service_days value FROM public.kq_irrigation_runtime_trial WHERE user_id=$1 AND meter_key='station:station'",[user])).toBe(1);
  expect((await read()).network.stations[0].runtimeSeconds).toBe(56);
  expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_cycles WHERE user_id=$1 AND room_life_metered_seconds IS NOT NULL",[user])).toBe(2);

  await db.query("UPDATE kq_runs SET warehouse_water_percent=46,warehouse_water_at=now() WHERE user_id=$1 AND warehouse_zone_id='a'",[user]);
  await care(user,{...run,zoneIds:["a"],requestKey:randomUUID()});
  await db.query("UPDATE public.kq_warehouse_irrigation_tanks SET litres=0 WHERE user_id=$1",[user]);
  await finishNetwork(user,"a");
  const blocked = await read();
  expect(blocked.network.cycles).toContainEqual(expect.objectContaining({zoneId:"a",status:"blocked"}));
  expect(blocked.network.stations[0].runtimeSeconds).toBe(56);

  // The actual manual path records water in the shared history, not in the pump clock.
  const manual = {kind:"water",zoneIds:["c"]} as const;
  const q = (await care(user,{...manual,action:"quote"})).quote!;
  expect(q.targets[0].accepted).toBe(true);
  await care(user,{...manual,action:"enqueue",expectedQuoteKey:q.quoteKey,requestKey:randomUUID()});
  await finishManual(user);
  expect((await read()).network.stations[0].runtimeSeconds).toBe(56);
  // Moving the same installation, unlike replacing it, keeps its station id.
  await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",
    [user,{...plan,stationPlacements:[{...station,x:1}]}]);
  expect((await read()).network.stations[0].runtimeSeconds).toBe(56);
  expect(await value<boolean>("SELECT has_table_privilege('authenticated','public.kq_irrigation_runtime_trial','select') value",[])).toBe(false);
  // Two owned paid units, and a still-pending cycle settled after the plan row
  // is replaced. Its reading must go to the old physical pump, not the new one.
  const a = { id:"paid-pump-A",code:station.code,kind:"option",quantity:1,zoneId:null,pumpMeter:1,purchaseUnitCents:25000 };
  const b = { ...a,id:"paid-pump-B",purchaseUnitCents:22500 };
  const other = { ...station,id:"station-b",x:4,assetId:b.id };
  const atA = { ...station,id:"station-a",assetId:a.id };
  const againA = { ...station,id:"new-position",x:3,assetId:a.id };
  const update = (placements:object[]) => db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",
    [user,{...plan,stationPlacements:placements}]);
  await db.query("UPDATE public.kq_warehouse_layouts SET culture_assets=$2::jsonb WHERE user_id=$1",[user,JSON.stringify([a,b])]);
  await update([other,atA]);
  const readings = async () => Object.fromEntries((await read()).network.stations.map(s=>[s.stationId,s.runtimeSeconds]));
  expect(await readings()).toEqual({[other.id]:0,[atA.id]:0});
  await care(user,{action:"lay-lines",zoneId:"a",stationId:atA.id,requestKey:randomUUID()});
  await care(user,{action:"connect",zoneId:"a",stationId:atA.id,requestKey:randomUUID()});
  await db.query("UPDATE kq_runs SET warehouse_water_percent=46,warehouse_water_at=now() WHERE user_id=$1 AND warehouse_zone_id='a'",[user]);
  await care(user,{...fill,stationId:atA.id,zoneIds:["a"],requestKey:randomUUID()});
  const cycleA = {...run,stationId:atA.id,zoneIds:["a"],requestKey:randomUUID()};
  await care(user,cycleA);
  expect(await value<string>("SELECT room_life_meter_key value FROM public.kq_warehouse_irrigation_cycles WHERE user_id=$1 AND NOT finished",[user])).toBe("asset:"+a.id);
  // Exactly one 14-real-second pass, wholly after the clock acceleration.
  await finishNetwork(user,"a");
  const balance = await value<number>("SELECT cash_cents value FROM kq_equipment_wallets WHERE user_id=$1",[user]);
  await update([other]);
  expect(await readings()).toEqual({[other.id]:0});
  expect(await value<number>("SELECT used_seconds::float8 value FROM public.kq_irrigation_runtime_trial WHERE user_id=$1 AND meter_key=$2",
    [user,"asset:"+a.id])).toBe(42);
  await update([againA,other]);
  expect(await readings()).toEqual({[other.id]:0,[againA.id]:42});
  expect(await value<number>("SELECT cash_cents value FROM kq_equipment_wallets WHERE user_id=$1",[user])).toBe(balance);
  expect(await value<object[]>("SELECT culture_assets value FROM kq_warehouse_layouts WHERE user_id=$1",[user])).toEqual([a,b]);
  expect(await value<string|null>("SELECT public.kq_irrigation_runtime_key($1,$2) value",[old.user,againA.id])).toBeNull();
  await db.exec("DELETE FROM public.kq_game_clock_policy");

  await db.exec(readFileSync("supabase/migrations/20261214063100_kq_irrigation_pump_service_preview.sql","utf8"));
  const brokenMessage = "Centrale en panne. Arrose à la main en attendant.";
  const key = "asset:"+a.id;
  const { rows:[time] } = await db.query<{before:string;edge:string;after:string}>(
    "SELECT (now()-interval '61 seconds')::text AS before,(now()-interval '60 seconds')::text AS edge, now()::text AS after");
  // Fast-forward a daily-use witness with 1094 completed days; the queue
  // and actual water transaction run unmodified except for the fault gate.
  await db.query(`UPDATE public.kq_irrigation_runtime_trial SET
    first_service_at=$3::timestamptz-interval '4380 hours', last_end=$3::timestamptz-interval '1 hour',
    last_service_day=1093,service_days=1094 WHERE user_id=$1 AND meter_key=$2`,
    [user,key,time.edge]);
  const fault = (at:string) => value<string|null>("SELECT public.kq_irrigation_pump_fault($1,$2,$3) value",[user,key,at]);
  expect(await fault(time.before)).toBeNull();
  expect(await fault(time.edge)).toBeNull(); // Sparse/idle use does not advance the count.
  const layout = {...plan,stationPlacements:[againA,other]};
  await care(user,{action:"lay-lines",zoneId:"a",stationId:againA.id,requestKey:randomUUID()});
  await care(user,{action:"connect",zoneId:"a",stationId:againA.id,requestKey:randomUUID()});
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46,warehouse_water_at=now() WHERE user_id=$1 AND warehouse_zone_id='a'",[user]);
  await care(user,{...fill,stationId:againA.id,zoneIds:["a"],requestKey:randomUUID()});
  const queueAt = (at:string) => value<string|null>(
    "SELECT public.kq_irrigation_queue($1,$2,$3,'a','water',$4::timestamptz,false) value",[user,layout,againA.id,at]);
  const runAt = (at:string) => db.query("SELECT public.kq_warehouse_station_water_settle($1,$2,$3)", [user,layout,at]);
  const queueBefore = (offset:number) => value<string>(
    "SELECT ($1::timestamptz+($2::int)*interval '1 second')::text value",[time.edge,offset]);
  expect(await queueAt(await queueBefore(-15))).toBeNull();
  const tank = () => value<number>(
    "SELECT litres::int value FROM kq_warehouse_irrigation_tanks WHERE user_id=$1 AND station_id=$2",[user,againA.id]);
  expect(await tank()).toBe(60);
  await runAt(time.before);
  expect(await tank()).toBe(58);
  expect(await fault(time.before)).toBeNull();
  expect(await fault(time.edge)).toBe(brokenMessage);
  expect(await fault(time.after)).toBe(brokenMessage);
  expect(await value<number>("SELECT service_days value FROM public.kq_irrigation_runtime_trial WHERE user_id=$1 AND meter_key=$2",[user,key])).toBe(1095);
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46 WHERE user_id=$1 AND warehouse_zone_id='a'",[user]);
  // One pass was admitted a second before the threshold, but completion is
  // now past it. It must not alter the tank, crop, nutrition or dispatch history.
  expect(await queueAt(time.before)).toBeNull();
  await runAt(time.after);
  expect(await tank()).toBe(58);
  expect(await queueAt(time.after)).toBe(brokenMessage);
  await db.query("UPDATE public.kq_warehouse_irrigation_links SET program_kind='water',next_at=$2 WHERE user_id=$1 AND zone_id='a'",[user,time.after]);
  await runAt(time.after);
  expect(await value<string|null>("SELECT next_at value FROM public.kq_warehouse_irrigation_links WHERE user_id=$1 AND zone_id='a'",[user])).toBeNull();
  expect(await value<number>("SELECT warehouse_water_percent::int value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'",[user])).toBe(46);
  const stopped = await read();
  expect(stopped.network.stations).toContainEqual(expect.objectContaining({stationId:againA.id,status:"broken",remainingLitres:58}));
  const reprogrammed = await care(user,{action:"program",kind:"water",enabled:true,zoneId:"a",stationId:againA.id,requestKey:randomUUID()});
  expect(reprogrammed.programs).toContainEqual(expect.objectContaining({stationId:againA.id,zoneId:"a",status:"blocked",reason:brokenMessage}));
  expect(stopped.network.stations).toContainEqual(expect.objectContaining({stationId:other.id,status:"empty",runtimeSeconds:0}));
  expect(stopped.network.history).toContainEqual(expect.objectContaining({stationId:againA.id,kind:"blocked",waterLitres:0,inputDoses:0}));
  const baseStock = stopped.network.nutritionStock[base];
  await expect(care(user,{...fill,stationId:againA.id,kind:"nutrition",productCode:base,zoneIds:["a"],requestKey:randomUUID()}))
    .rejects.toThrow("kq_irrigation_pump_failed");
  expect((await read()).network.nutritionStock[base]).toBe(baseStock);
  const rescue = {kind:"water",zoneIds:["a"]} as const;
  const rescueQuote = (await care(user,{...rescue,action:"quote"})).quote!;
  expect(rescueQuote.targets[0].accepted).toBe(true);
  await care(user,{...rescue,action:"enqueue",expectedQuoteKey:rescueQuote.quoteKey,requestKey:randomUUID()});
  await finishManual(user);
  const rescued = await read();
  expect(rescued.network.history).toContainEqual(expect.objectContaining({zoneId:"a",stationId:null,kind:"distributed"}));
  expect(await tank()).toBe(58);

  // The actual shared repair RPC and posting functions; climate/light and
  // opening balances are unrelated to this irrigation fixture.
  await db.exec(`
   CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
   CREATE TABLE public.arena_chanvrier_profiles(user_id uuid PRIMARY KEY,strength text);
   ALTER TABLE public.kq_commerce_accounts ADD COLUMN revision bigint NOT NULL DEFAULT 0;
   CREATE TABLE public.kq_treasury_journal(user_id uuid,source_key text,kind text,reference text,occurred_at timestamptz,postings jsonb,PRIMARY KEY(user_id,source_key));
   CREATE TABLE public.kq_treasury_balances(user_id uuid,account text,balance_cents bigint,PRIMARY KEY(user_id,account));
   CREATE FUNCTION public.kq_room_life_asset(uuid,text) RETURNS jsonb LANGUAGE sql STABLE AS 'SELECT NULL::jsonb';
   CREATE FUNCTION public.kq_light_meter_asset(uuid,text) RETURNS jsonb LANGUAGE sql STABLE AS 'SELECT NULL::jsonb';
  `);
  const roomLife = readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8");
  const journal = readFileSync("supabase/migrations/20260921000200_kq_treasury_accounting.sql","utf8");
  await db.exec(roomLife.match(/CREATE TABLE public\.kq_room_life_repair_actions\([\s\S]*?\n\);/)![0]);
  for (const [source,fn] of [[roomLife,"kq_room_life_now"],[roomLife,"kq_room_life_repair_price"],
    [roomLife,"kq_room_life_repair_action"],[roomLife,"rpc_kq_room_life_read"],[roomLife,"rpc_kq_room_life_repair"],
    [journal,"kq_treasury_post"],[journal,"kq_treasury_pair"]]) {
    const definition = source.match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${fn}\\([\\s\\S]*?\\$\\$;`))?.[0];
    if (!definition) throw new Error("Missing repair function: "+fn);
    await db.exec(definition.replace(/^CREATE FUNCTION public\.kq_treasury_pair\(/,"CREATE OR REPLACE FUNCTION public.kq_treasury_pair("));
  }
  await db.exec(readFileSync("supabase/migrations/20261214063200_kq_irrigation_pump_repair_preview.sql","utf8"));
  await db.query("INSERT INTO auth.users VALUES($1);",[user]);
  await db.query("INSERT INTO public.arena_chanvrier_profiles VALUES($1,'patient');",[user]);
  const report = (asset:string,owner=user) => value<{operational:boolean;remainingSeconds:number;revision:number;cashCents:number;repairCents:number}>(
    "SELECT public.rpc_kq_room_life_read($1,$2) value",[owner,asset]);
  const fix = (asset:string, revision:number, cents:number, receipt:string) =>
    value<{operational:boolean;remainingSeconds:number;paidCents:number;replayed:boolean}>(
    "SELECT public.rpc_kq_room_life_repair($1,$2,$3,$4,$5) value",[user,asset,revision,cents,receipt]);
  const cashBefore = (await report(a.id)).cashCents;
  expect(await report(a.id)).toMatchObject({operational:false,revision:0,repairCents:8333});
  await expect(report(a.id,old.user)).rejects.toThrow("room_life_preview_disabled");
  await expect(fix(b.id,0,7500,randomUUID())).rejects.toThrow("room_life_still_operational");
  const repairKey = randomUUID();
  await expect(fix(a.id,0,8334,repairKey)).rejects.toThrow("room_life_price_changed");
  await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=8332 WHERE user_id=$1",[user]);
  await expect(fix(a.id,0,8333,repairKey)).rejects.toThrow("room_life_insufficient_cash");
  await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=$2 WHERE user_id=$1",[user,cashBefore]);
  await db.query(`INSERT INTO public.kq_warehouse_irrigation_cycles(user_id,station_id,zone_id,run_id,kind,starts_at,ends_at,automatic)
     SELECT user_id,$2,'a',id,'water',now()+interval '30 seconds',now()+interval '44 seconds',true
       FROM public.kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'`,[user,againA.id]);
  await db.exec(`CREATE FUNCTION public.fixture_decline_ledger() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    RAISE EXCEPTION 'fixture_declined_ledger'; END $$;
    CREATE TRIGGER fixture_decline_ledger BEFORE INSERT ON public.kq_treasury_journal
    FOR EACH ROW EXECUTE FUNCTION public.fixture_decline_ledger();`);
  await expect(fix(a.id,0,8333,repairKey)).rejects.toThrow("fixture_declined_ledger");
  expect(await report(a.id)).toMatchObject({operational:false,revision:0,cashCents:cashBefore});
  await db.exec("DROP TRIGGER fixture_decline_ledger ON public.kq_treasury_journal");
  expect(await fix(a.id,0,8333,repairKey)).toMatchObject({operational:true,remainingSeconds:2628000,paidCents:8333,replayed:false});
  expect(await fix(a.id,0,8333,repairKey)).toMatchObject({replayed:true,paidCents:8333});
  await expect(fix(b.id,0,8333,repairKey)).rejects.toThrow("room_life_repair_mismatch");
  await expect(fix(a.id,0,8333,randomUUID())).rejects.toThrow("room_life_state_changed");
  expect(await report(a.id)).toMatchObject({operational:true,revision:1,cashCents:cashBefore-8333});
  expect((await read()).network.stations).toContainEqual(expect.objectContaining({stationId:againA.id,status:"ready",remainingLitres:58}));
  expect(await tank()).toBe(58);
  expect(await value<number>("SELECT count(*)::int value FROM kq_treasury_journal WHERE user_id=$1",[user])).toBe(1);
  expect(await value<number>("SELECT balance_cents::int value FROM kq_treasury_balances WHERE user_id=$1 AND account='expense_maintenance'",[user])).toBe(8333);
  expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_cycles WHERE user_id=$1 AND NOT finished",[user])).toBe(0);
  expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_links WHERE user_id=$1 AND next_at IS NOT NULL",[user])).toBe(0);
  expect(await report(b.id)).toMatchObject({operational:true,revision:0,repairCents:7500});
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46 WHERE user_id=$1 AND warehouse_zone_id='a'",[user]);
  await care(user,{...run,stationId:againA.id,zoneIds:["a"],requestKey:randomUUID()});
  await finishNetwork(user,"a"); await read();
  expect(await tank()).toBe(56);
  expect(await value<number>("SELECT service_days value FROM kq_irrigation_runtime_trial WHERE user_id=$1 AND meter_key=$2",[user,key])).toBe(1);

  await db.query(`UPDATE public.kq_irrigation_runtime_trial SET repaired_at=now()-interval '730 hours',service_days=183 WHERE user_id=$1 AND meter_key=$2`,[user,key]);
  await db.query("UPDATE public.arena_chanvrier_profiles SET strength='handyperson' WHERE user_id=$1",[user]);
  expect(await report(a.id)).toMatchObject({operational:false,revision:1,repairCents:0});
  expect(await fix(a.id,1,0,randomUUID())).toMatchObject({operational:true,paidCents:0});
  expect((await report(a.id)).cashCents).toBe(cashBefore-8333);
  expect(await value<number>("SELECT count(*)::int value FROM kq_treasury_journal WHERE user_id=$1",[user])).toBe(1);

  await db.exec(readFileSync("supabase/migrations/20261214063300_kq_irrigation_power_preview.sql","utf8"));
  const outage = await setup({width:2});
  const owner = outage.user;
  await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[owner]);
  await care(owner,{action:"buy-lines",quantity:8,expectedCents:2168,expectedLineUnitsOwned:0,requestKey:randomUUID()});
  for (const zoneId of ["a","b"]) { await lay(owner,zoneId); await connect(owner,zoneId); }
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46,warehouse_water_at=now() WHERE user_id=$1",[owner]);
  await care(owner,{...fill,zoneIds:["a","b"],requestKey:randomUUID()});
  const baseAt = await value<string>("SELECT now()::text value",[]);
  const at = async (delta:number) => value<string>(
    "SELECT ($1::timestamptz+$2::int*interval '1 second')::text value",[baseAt,delta]);
  const settle = async (offset:number) => db.query("SELECT public.kq_warehouse_station_water_settle($1,$2,$3)", [owner,outage.plan,await at(offset)]);
  const queue = async (zoneId:string,offset:number) => value<string|null>(
    "SELECT public.kq_irrigation_queue($1,$2,$3,$4,'water',$5,false) value",[owner,outage.plan,station.id,zoneId,await at(offset)]);
  const power = async (zoneId:string,off:boolean,offset:number) => {
    await db.query(`WITH boundary AS (SELECT set_config('kq.irrigation_transition_at',$4,true))
      UPDATE public.kq_runs SET state=state||jsonb_build_object('powerOutage',$3::boolean)
       FROM boundary WHERE user_id=$1 AND warehouse_zone_id=$2`,[owner,zoneId,off,await at(offset)]);
  };
  const measure = () => value<{litres:number;time:number;days:number}>(
    `SELECT jsonb_build_object('litres',t.litres,'time',coalesce(m.used_seconds,0),'days',coalesce(m.service_days,0)) value
     FROM public.kq_warehouse_irrigation_tanks t LEFT JOIN public.kq_irrigation_runtime_trial m
      ON t.user_id=m.user_id AND m.meter_key='station:station'
     WHERE t.user_id=$1 AND t.station_id=$2`,[owner,station.id]);
  expect(await queue("a",-100)).toBeNull(); // finishes before the outage
  // Post a future cycle while the first is still unsettled, then record a
  // cut and restoration without a care read in between, like an absence.
  await settle(-86);
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46 WHERE user_id=$1 AND warehouse_zone_id='a'",[owner]);
  expect(await queue("a",-70)).toBeNull();
  // Recreate a reserved later slot: queue request accepted before the outage,
  // pass runs wholly in the archived outage interval when caught up.
  await db.query("UPDATE public.kq_warehouse_irrigation_cycles SET starts_at=$2,ends_at=$3 WHERE user_id=$1 AND zone_id='a' AND NOT finished",
    [owner,await at(-60),await at(-46)]);
  expect(await queue("b",-69)).toBeNull(); // same central, other culture
  await power("a",true,-65);
  await power("a",false,-40);
  await settle(-30);
  expect(await measure()).toEqual({litres:56,time:28,days:1});
  const afterAbsence = await care(owner);
  expect(afterAbsence.network.history).toContainEqual(expect.objectContaining({zoneId:"a",kind:"blocked",waterLitres:0,
    reason:"Centrale hors tension pour cette culture. Arrose à la main en attendant."}));
  expect(afterAbsence.network.history.filter(x=>x.kind==="distributed").map(x=>x.zoneId).sort()).toEqual(["a","b"]);
  expect(afterAbsence.network.stations[0].status).toBe("ready");
  await db.query("UPDATE public.kq_runs SET warehouse_water_percent=46 WHERE user_id=$1 AND warehouse_zone_id='a'",[owner]);
  expect(await queue("a",-26)).toBeNull();
  await power("a",true,-22);
  expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_cycles WHERE user_id=$1 AND NOT finished",[owner])).toBe(0);
  await settle(-21);
  const powerReason = "Centrale hors tension pour cette culture. Arrose à la main en attendant.";
  expect(await queue("a",-20)).toBe(powerReason);
  const enabled = await care(owner,{action:"program",kind:"water",enabled:true,zoneId:"a",stationId:station.id,requestKey:randomUUID()});
  expect(enabled.network.zones).toContainEqual(expect.objectContaining({zoneId:"a",powerBlocked:true,nextAt:null,reason:powerReason}));
  await power("b",true,-19);
  expect((await care(owner)).network.stations[0].status).toBe("unpowered");
  await expect(care(owner,{...fill,zoneIds:["b"],requestKey:randomUUID()})).rejects.toThrow("kq_irrigation_unpowered");
  await power("a",false,-15);
  const resumed = await care(owner);
  expect(resumed.network.zones.find(z=>z.zoneId==="a")?.nextAt).toBeTruthy();
  expect(resumed.network.stations[0].status).toBe("ready");
  expect(await measure()).toEqual({litres:56,time:28,days:1});
  await settle(30);
  expect(await measure()).toEqual({litres:54,time:42,days:1});
  await settle(31);
  expect(await measure()).toEqual({litres:54,time:42,days:1});
},30_000);

it("relie les doses réellement distribuées par le moteur au bilan racinaire, sans les rejouer", async()=>{
 // Real care-orders and cycle RPC from the migrations. Each setup is an
 // isolated account; only the bed installation and test clock are fixture data.
 await db.exec(`CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,active_run uuid,reserve int,mix jsonb);`);
 const migration=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
 const calendar=migration("20261205001600_kq_culture_play_windows");
 for(const name of ["kq_culture_event_window","rpc_kq_settle_culture_cycle"]){
  const fn=calendar.match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+name+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!fn)throw Error("Missing "+name);
  await db.exec(fn);
 }
 const habitat=migration("20261210231500_kq_bed_habitat_history");
 await db.exec(habitat.match(/CREATE FUNCTION public.kq_bed_habitat_air\([\s\S]*?\$\$;/)![0]);
 await db.exec(migration("20261216201500_kq_root_nitrogen_checkpoint"));
 const rootPK=migration("20261216203000_kq_root_phosphore_potassium");
 await db.exec(rootPK.match(/CREATE FUNCTION public.kq_root_pk_balance\([\s\S]*?\$\$;/)![0]);
 await db.exec(migration("20261216205000_kq_root_magnesium_receipts"));
 const profile=getKqBuddieCultivationProfile("HH2026-002",2);
 const seeded=new Date(Date.now()-3_600_000).toISOString();
 const calendarBase=createKqCultureCycle({profile,businessStartedAt:seeded,plantedAt:Date.parse(seeded)});
 const prepareBed=async(user:string,zone:string)=>{
  const id=await value<string>("SELECT id value FROM public.kq_runs WHERE user_id=$1 AND warehouse_zone_id=$2",[user,zone]);
  await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2,$3,1,$4)",[user,zone,id,{profile:{air:80}}]);
  await db.query("UPDATE public.kq_runs SET state=state||$2,warehouse_water_percent=50,warehouse_water_at=$3 WHERE id=$1",[id,{cultureCycle:{...calendarBase,rootNitrogenVersion:1,rootMgVersion:1}},seeded]);
  return id;
 };
 const receipt=async(id:string)=>value<number>("SELECT coalesce(sum(doses),0)::int value FROM public.kq_root_mg_deliveries WHERE run_id=$1",[id]);
 const open=async(user:string,id:string)=>{
  const at=new Date(Date.now()-100).toISOString();
  const old=await value<{cultureCycle:KqCultureCycle}>("SELECT state value FROM public.kq_runs WHERE id=$1",[id]);
  const event={...old.cultureCycle.events[0],opensAt:at,closesAt:new Date(Date.parse(at)+3_600_000).toISOString()};
  const next={...old,cultureCycle:{...old.cultureCycle,events:[event,...old.cultureCycle.events.slice(1)]}};
  await db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[id,next]);
  const expected=await value<string>("SELECT updated_at::text value FROM public.kq_runs WHERE id=$1",[id]);
  const proposed={...next,cultureCycle:{...next.cultureCycle,events:[{...event,status:"available",openedAt:at},...next.cultureCycle.events.slice(1)]}};
  const run=await value<{state:{cultureCycle:KqCultureCycle}}>("SELECT rpc_kq_settle_culture_cycle($1,$2,$3,'open',0,$4,$5) value",
   [user,id,expected,at,proposed]);
  expect(isKqCultureCycle(run.state.cultureCycle)).toBe(true);
  return run.state.cultureCycle.events[0];
 };
 const manual=await setup({withStation:false});
 const a=await prepareBed(manual.user,"a"), b=await prepareBed(manual.user,"b"), c=await prepareBed(manual.user,"c");
 const enqueue=async(zone:string,productCode:typeof base|typeof supplement,doses:number)=>{
  const choice={kind:"nutrition",zoneIds:[zone],productCode,inputDoses:doses} as const;
  const offer=(await care(manual.user,{...choice,action:"quote"})).quote!;
  expect(offer.inputDoses).toBe(doses);
  const c={...choice,action:"enqueue" as const,expectedQuoteKey:offer.quoteKey,requestKey:randomUUID()};
  await care(manual.user,c);
  return c;
 };
 const complement=await enqueue("a",supplement,2);
 expect(await receipt(a)).toBe(0);
 await finishManual(manual.user);
 const after=await care(manual.user,complement);
 expect(after.network.nutritionStock[supplement]).toBe(3);
 expect(await receipt(a)).toBe(2);
 expect(await receipt(b)).toBe(0);
 const food=await enqueue("b",base,2);
 await finishManual(manual.user);
 await care(manual.user,food);
 const cancelled=await setup({withStation:false});
 const cancelBed=await prepareBed(cancelled.user,"b");
 const duo={kind:"nutrition",zoneIds:["a","b"],productCode:supplement} as const;
 const cancelOffer=(await care(cancelled.user,{...duo,action:"quote"})).quote!;
 const cancelQueue=await care(cancelled.user,{...duo,action:"enqueue",expectedQuoteKey:cancelOffer.quoteKey,requestKey:randomUUID()});
 const task=cancelQueue.missions.find(m=>m.zoneId==="b"&&m.kind==="nutrition")!;
 await care(cancelled.user,{action:"cancel",missionId:task.id,requestKey:randomUUID()});
 expect(await receipt(cancelBed)).toBe(0);
 expect((await open(manual.user,a)).rootMg?.credited).toBe(6);
 expect((await open(manual.user,b)).rootNitrogen?.credited).toBe(16);
 expect((await open(manual.user,c)).rootMg?.credited).toBe(0);
 await care(manual.user,complement);
 expect(await receipt(a)).toBe(2);

 const network=await setup();
 const bed=await prepareBed(network.user,"a");
 await care(network.user,{action:"buy-lines",quantity:2,expectedCents:542,expectedLineUnitsOwned:0,requestKey:randomUUID()});
 await lay(network.user,"a");await connect(network.user,"a");
 await care(network.user,{...stationCommand,action:"fill",kind:"nutrition",productCode:supplement,zoneIds:["a"],requestKey:randomUUID()});
 expect(await receipt(bed)).toBe(0);
 const go={...stationCommand,action:"cycle" as const,zoneIds:["a"],requestKey:randomUUID()};
 await care(network.user,go);
 expect(await receipt(bed)).toBe(0);
 await finishNetwork(network.user,"a");
 const result=await care(network.user,go);
 expect(result.network.history.filter(h=>h.kind==="distributed").map(h=>h.inputDoses)).toEqual([1]);
 expect(await receipt(bed)).toBe(1);
 expect((await open(network.user,bed)).rootMg?.credited).toBe(3);
 await care(network.user,go);expect(await receipt(bed)).toBe(1);
},30000);
