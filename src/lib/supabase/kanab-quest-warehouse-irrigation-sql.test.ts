import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { installWarehouseCareFixture, installWarehouseIrrigationFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "../kanab-quest-warehouse-care";
import { getKqIrrigationNextPasses, getKqIrrigationRinseImpact } from "../kq-irrigation-next-passes";

import { kqWaterProgramBlock, lastKqWaterReceipt } from "../kq-warehouse-care-presentation";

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
