import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { KqWarehouseCareCommand, KqWarehouseCareKind, KqWarehouseCareSnapshot } from "../kanab-quest-warehouse-care";

let db: PGlite;

const base = "WAREHOUSE-NUTRITION-BASE";
const zones = ["a", "b", "c"].map((id, index) => ({ id, x: 4 + index * 2, y: 5, width: 1, height: 1, active: true }));
const central = { id: "central", code: "SIM-WATER-03", x: 5, y: 3 };
const floor = (station = false) => ({ floor: { columns: 10, rows: 10 }, zones, stationPlacements: station ? [central] : [] });
async function value<T>(query: string, params: unknown[]) {
  return (await db.query<{ value: T }>(query, params)).rows[0].value;
}
async function snapshot(user: string, command?: KqWarehouseCareCommand) {
  return value<KqWarehouseCareSnapshot>("SELECT rpc_kq_warehouse_care_orders($1,$2) value", [user, command ?? null]);
}
async function quote(user: string, kind: KqWarehouseCareKind, zoneIds: string[]) {
  return (await snapshot(user, { action: "quote", kind, zoneIds })).quote!;
}
async function enqueue(user: string, kind: KqWarehouseCareKind, zoneIds: string[]) {
  return snapshot(user, { action: "enqueue", requestKey: randomUUID(), kind, zoneIds, expectedQuoteKey: (await quote(user, kind, zoneIds)).quoteKey });
}
async function fixture(station = false, stock = 0) {
  const user = randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id) VALUES($1)", [user]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [user, floor(station)]);
  for (const { id } of zones) {
    const run = randomUUID();
    await db.query(
      "INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '2 hours')",
      [run, user, id, { warehouse: { activeAreaM2: 1, preparationVersion: 1 }, warehousePreparations: { [id]: { used: {} } }, stageIndex: 1, phase: "prepare" }],
    );
    await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,$2,0,0,$3)",
      [run, base, stock ? "{[0," + stock + ")}" : "{}"]);
  }
  if (stock) await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,$2,$3,$3,$4)", [user, base, stock, "{[0," + stock + ")}"]);
  return user;
}
function finish(user: string) {
  return db.query("UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '21 seconds', works_at=now()-interval '14 seconds', ends_at=now()-interval '1 second' WHERE user_id=$1 AND care_status='active'", [user]);
}

beforeAll(async () => {
  db = new PGlite();
  await installWarehouseCareFixture(db);
}, 30_000);

afterAll(async () => { await db?.close(); });

describe("authoritative warehouse care and player work register", () => {
  it("waters manually in order, preserves the setpoint and rejects a mismatched replay", async () => {
    const user = await fixture();
    const initial = await snapshot(user);
    expect(initial.needs[0]).toMatchObject({ zoneId: "a", status: "care", targetPercent: 75, pending: null });
    const setpoint = await snapshot(user, { action: "setpoint", zoneId: "a", targetPercent: 85, requestKey: randomUUID() });
    expect(setpoint.needs[0]).toMatchObject({ waterPercent: initial.needs[0].waterPercent, targetPercent: 85 });
    const zoneIds = ["a", "b", "c", "missing"];
    const offer = await quote(user, "water", zoneIds);
    expect(offer.targets[0]).toMatchObject({ accepted: true, waterLitres: 1 });
    expect(offer.targets[3]).toMatchObject({ accepted: false, reason: "Culture inactive" });
    const command = { action: "enqueue", kind: "water", zoneIds, expectedQuoteKey: offer.quoteKey, requestKey: randomUUID() } as const;
    const queued = await snapshot(user, command);
    expect(queued.missions.map(job => job.status)).toEqual(["travel", "queued", "queued"]);
    expect((await snapshot(user, command)).missions.map(job => job.id)).toEqual(queued.missions.map(job => job.id));
    await expect(snapshot(user, { ...command, zoneIds: ["a"] })).rejects.toThrow("kq_care_order_conflict");
    await snapshot(user, { action: "setpoint", zoneId: "a", targetPercent: 70, requestKey: randomUUID() });
    await snapshot(user, { action: "reorder", missionId: queued.missions[2].id, direction: "up", requestKey: randomUUID() });
    await finish(user);
    const resumed = await snapshot(user);
    expect(resumed.needs[0]).toMatchObject({ waterPercent: 85, targetPercent: 70, status: "good", pending: null });
    expect(resumed.missions[0]).toMatchObject({ zoneId: "c", status: "travel" });
    expect(resumed.missions.find(job => job.zoneId === "a")?.status).toBe("completed");
    expect(await value<number>("SELECT (state->'playerWorkDays'->'1'->>'usedHours')::float value FROM kq_staff_accounts WHERE user_id=$1", [user])).toBe(1);
  });

  it("quotes and holds only available seeded doses, cancels a hold, and debits the completed dose once", async () => {
    const user = await fixture(false, 2);
    const result = await enqueue(user, "nutrition", ["a", "b", "c"]);
    expect(result.missions.map(job => job.zoneId)).toEqual(["a", "b"]);
    expect(await value<string>("SELECT units::text value FROM kq_supply_free($1) WHERE code=$2", [user, base])).toBe("{}");
    const cancelled = await snapshot(user, { action: "cancel", missionId: result.missions[1].id, requestKey: randomUUID() });
    expect(cancelled.missions[1].status).toBe("cancelled");
    expect(await value<string>("SELECT units::text value FROM kq_supply_free($1) WHERE code=$2", [user, base])).toBe("{[1,2)}");
    await finish(user);
    const settled = await snapshot(user);
    expect(settled.missions.find(job => job.zoneId === "a")?.status).toBe("completed");
    await snapshot(user);
    expect(await value<number>("SELECT quantity::int value FROM kq_warehouse_input_stock WHERE user_id=$1", [user])).toBe(1);
    expect(await value<number>("SELECT (state#>>'{warehousePreparations,a,used,WAREHOUSE-NUTRITION-BASE}')::int value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user])).toBe(1);
  });

  it("distinguishes an installed station from its program and releases a redundant queued visit", async () => {
    const user = await fixture(true);
    expect((await snapshot(user)).programs).toEqual([]);
    const orders = await enqueue(user, "water", ["b", "a"]);
    expect(orders.missions.map(job => job.status)).toEqual(["travel", "queued"]);
    const program = await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "a", enabled: true });
    expect(program.programs).toEqual([{ stationId: central.id, zoneId: "a", status: "scheduled", reason: null }]);
    expect(program.needs[0]).toMatchObject({ status: "care" });
    await db.query("UPDATE kq_warehouse_irrigation_programs SET next_care_at=now()-interval '1 second' WHERE user_id=$1", [user]);
    const updated = await snapshot(user);
    expect(updated.needs[0]).toMatchObject({ waterPercent: 75, status: "good", pending: "scheduled" });
    expect(updated.missions.find(job => job.zoneId === "a")?.status).toBe("blocked");
  });

  it("preserves a prepared mixture when water is programmed and stopped on the same station and zone", async () => {
    const user = await fixture(true, 4);
    await db.query(`INSERT INTO kq_warehouse_irrigation_programs(user_id,station_id,zone_id,placement,quantities,starts_at,expires_at)
      VALUES($1,$2,'a',$3,$4,now()-interval '1 minute',now()+interval '1 hour')`, [user, central.id, central, { [base]: 1 }]);
    const mix = await value<string>("SELECT held_units->>$2 value FROM kq_warehouse_irrigation_programs WHERE user_id=$1 AND program_kind='preparation'", [user, base]);
    expect(mix).toBe("{[0,1)}");
    await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "a", enabled: true });
    expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_programs WHERE user_id=$1 AND station_id=$2", [user, central.id])).toBe(2);
    await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "a", enabled: false });
    expect(await value<string>("SELECT held_units->>$2 value FROM kq_warehouse_irrigation_programs WHERE user_id=$1 AND program_kind='preparation'", [user, base])).toBe(mix);
    expect(await value<string>("SELECT units::text value FROM kq_supply_free($1) WHERE code=$2", [user, base])).toBe("{[1,4)}");
  });

  it("uses the original stage for an overdue station tick before the new stage starts", async () => {
    const user = await fixture(true);
    await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "a", enabled: true });
    await db.query("UPDATE kq_runs SET warehouse_water_percent=38,warehouse_water_at=now()-interval '96 minutes' WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    await db.query("UPDATE kq_warehouse_irrigation_programs SET next_care_at=now()-interval '90 minutes' WHERE user_id=$1 AND program_kind='water'", [user]);
    await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    const anchored = await value<number>("SELECT warehouse_water_percent::float value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    // Stage 1 loses 7 points/hour, so 75 - 1.5 * 7 = 64.5. Applying stage 2
    // retroactively would instead give 61.5.
    expect(anchored).toBeGreaterThan(64.4);
    expect(anchored).toBeLessThan(64.6);
    expect((await snapshot(user)).needs[0]).toMatchObject({ status: "watch", pending: "scheduled" });
  });

  it.each([
    {stationMinutesAgo:5, expectedStatus:"completed", expectedReason:null, range:[73.7,74], displayed:74},
    {stationMinutesAgo:15, expectedStatus:"blocked", expectedReason:"Hydratation proche de la consigne", range:[73.1,73.4], displayed:73},
  ])("keeps the manual result $expectedStatus when the station tick is $stationMinutesAgo minutes old at stage change", async ({
    stationMinutesAgo, expectedStatus, expectedReason, range, displayed,
  }) => {
    const user = await fixture(true);
    const id = (await enqueue(user, "water", ["a"])).missions[0].id;
    await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "a", enabled: true });
    await db.query("UPDATE kq_runs SET warehouse_water_percent=38,warehouse_water_at=now()-interval '20 minutes' WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    await db.query("UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '620 seconds', works_at=now()-interval '613 seconds', ends_at=now()-interval '10 minutes' WHERE request_key=$1", [id]);
    await db.query("UPDATE kq_warehouse_irrigation_programs SET next_care_at=now()-make_interval(mins=>$2) WHERE user_id=$1 AND program_kind='water'", [user,stationMinutesAgo]);
    await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{stageIndex}','2') WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    expect(await value<string>("SELECT care_status value FROM kq_warehouse_cleaning_work WHERE request_key=$1", [id])).toBe(expectedStatus);
    const anchored = await value<number>("SELECT warehouse_water_percent::float value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]);
    expect(anchored).toBeGreaterThan(range[0]);
    expect(anchored).toBeLessThan(range[1]);
    expect((await snapshot(user)).missions[0]).toMatchObject({ id, status: expectedStatus, reason: expectedReason });
    expect((await snapshot(user)).needs[0]).toMatchObject({ waterPercent: displayed, status: "good", pending: "scheduled" });
  });

  it("catches up the same sequential work and an intervening station tick without polling", async () => {
    const user = await fixture(true);
    const booked = await enqueue(user, "water", ["a", "b", "c"]);
    await snapshot(user, { action: "station", requestKey: randomUUID(), stationId: central.id, zoneId: "b", enabled: true });
    await db.query(`UPDATE kq_warehouse_cleaning_work SET queued_at=queued_at-interval '2 minutes',starts_at=starts_at-interval '2 minutes',
      works_at=works_at-interval '2 minutes',ends_at=ends_at-interval '2 minutes' WHERE user_id=$1`, [user]);
    await db.query(`UPDATE kq_warehouse_irrigation_programs SET next_care_at=(SELECT ends_at FROM kq_warehouse_cleaning_work WHERE request_key=$2)
      WHERE user_id=$1 AND program_kind='water'`, [user, booked.missions[0].id]);
    const resumed = await snapshot(user);
    const [a, b, c] = ["a", "b", "c"].map(zone => resumed.missions.find(job => job.zoneId === zone)!);
    expect(a.status).toBe("completed");
    expect(b).toMatchObject({ status: "blocked", startsAt: null });
    expect(c).toMatchObject({ status: "completed", startsAt: a.endsAt });
    expect(await value<number>("SELECT (state->'playerWorkDays'->'1'->>'usedHours')::float value FROM kq_staff_accounts WHERE user_id=$1", [user])).toBe(1);
  });

  it("quotes and books a travel interval long enough for a far zone on a legacy floor", async () => {
    const user = await fixture();
    const legacyFloor = { zones: zones.map(zone => zone.id === "a" ? { ...zone, x: 0, y: 0 } : zone) };
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [user, legacyFloor]);
    const offer = await quote(user, "water", ["a"]);
    const result = await enqueue(user, "water", ["a"]);
    const mission = result.missions[0];
    const travelSeconds = (Date.parse(mission.worksAt!) - Date.parse(mission.startsAt!)) / 1000;
    expect(travelSeconds).toBeGreaterThan(20);
    expect(offer.durationSeconds).toBe(travelSeconds + 13);
  });

  it("revalidates the saved route and refuses to confirm a stale route quote", async () => {
    const user = await fixture();
    const pending = await enqueue(user, "water", ["b", "a"]);
    const offer = await quote(user, "water", ["c"]);
    const closed = { ...floor(), partitions: [
      { axis: "x", x: 3, y: 4, length: 3 },
      { axis: "x", x: 3, y: 6, length: 3 },
      { axis: "y", x: 3, y: 4, length: 3 },
      { axis: "y", x: 5, y: 4, length: 3 },
    ] };
    expect((await snapshot(user)).missions[1]).toEqual(pending.missions[1]);
    await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [user, closed]);
    const requestKey = randomUUID();
    await expect(snapshot(user, { action: "enqueue", requestKey, kind: "water", zoneIds: ["c"],
      expectedQuoteKey: offer.quoteKey })).rejects.toThrow("kq_care_order_quote_changed");
    expect(await value<string>("SELECT care_status value FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND zone_id='a'", [user])).toBe("queued");
    expect(await value<number>("SELECT count(*)::int value FROM kq_warehouse_preparation_receipts WHERE user_id=$1 AND request_key=$2", [user, requestKey])).toBe(0);
    expect((await snapshot(user)).missions.find(job => job.zoneId === "a")).toMatchObject({
      status: "blocked", reason: "Passage bloqué. Vérifie le plan enregistré.",
    });
  });

  it("rolls back a settlement fault without releasing its hold or debiting stock, then resumes once", async () => {
    const user = await fixture(false, 1);
    const mission = (await enqueue(user, "nutrition", ["a"])).missions[0];
    await finish(user);
    await db.exec(`
      CREATE FUNCTION test_fail_after_stock_debit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'test_write_failure'; END $$;
      CREATE TRIGGER test_fail_after_stock_debit BEFORE UPDATE OF state ON kq_runs
       FOR EACH ROW EXECUTE FUNCTION test_fail_after_stock_debit();
    `);
    try {
      await expect(snapshot(user)).rejects.toThrow("test_write_failure");
      expect(await value<number>("SELECT quantity::int value FROM kq_warehouse_input_stock WHERE user_id=$1", [user])).toBe(1);
      expect(await value<string>("SELECT care_status value FROM kq_warehouse_cleaning_work WHERE request_key=$1", [mission.id])).toBe("active");
      expect(await value<string>("SELECT units::text value FROM kq_supply_free($1) WHERE code=$2", [user, base])).toBe("{}");
    } finally {
      await db.exec("DROP TRIGGER test_fail_after_stock_debit ON kq_runs; DROP FUNCTION test_fail_after_stock_debit();");
    }
    expect((await snapshot(user)).missions[0].status).toBe("completed");
    expect((await snapshot(user)).missions[0].status).toBe("completed");
    expect(await value<number>("SELECT quantity::int value FROM kq_warehouse_input_stock WHERE user_id=$1", [user])).toBe(0);
  });
});
