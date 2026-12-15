import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { installManualWaterPlanFixture, installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "../kanab-quest-warehouse-care";

let db: PGlite;
const HOUR = 3600_000;
const plan = { floor: { columns: 12, rows: 12 }, zones: [
  { id: "a", x: 4, y: 4, width: 2, height: 2, active: true },
  { id: "b", x: 8, y: 4, width: 1, height: 1, active: true },
], stationPlacements: [] };
const read = async <T>(sql: string, values: unknown[] = []) => (await db.query<{ value: T }>(sql, values)).rows[0].value;
const care = (user: string, command: KqWarehouseCareCommand | null = null) =>
  read<KqWarehouseCareSnapshot>("SELECT rpc_kq_warehouse_care_orders($1,$2) value", [user, command]);
const settle = (user: string, ms: number) => db.query("SELECT kq_warehouse_care_settle($1,$2,$3,true)", [user, plan, new Date(ms)]);
const ledger = (user: string) => read<Record<string, {usedHours: number}>>(
  "SELECT state->'playerWorkDays' value FROM kq_staff_accounts WHERE user_id=$1", [user]);
const schedule = (zoneId = "a", count = 3, actorId = "player", intervalDays = 1): Extract<KqWarehouseCareCommand, { action: "schedule-water" }> =>
  ({ action: "schedule-water", zoneId, count, actorId, intervalDays, requestKey: randomUUID() });

async function setup() {
  const user = randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)", [user]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [user, plan]);
  for (const zone of plan.zones) await db.query(
    "INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '4 hours')",
    [randomUUID(), user, zone.id, { warehouse: { activeAreaM2: zone.width * zone.height }, stageIndex: 1, phase: "prepare" }],
  );
  return user;
}

beforeAll(async () => {
  db = new PGlite(); await installWarehouseCareFixture(db, { network: true }); await installManualWaterPlanFixture(db);
}, 30_000);
afterAll(async () => { await db?.close(); });

describe("arrosage planifié", () => {
  it("plans a single run without immediate work, replays the same request and allows urgent water first", async () => {
    const user = await setup();
    const order = schedule();
    const result = await care(user, order);
    const visits = result.missions.filter(m => m.orderId === order.requestKey);
    expect(visits).toHaveLength(3);
    const time = visits.map(m => Date.parse(m.plannedAt!));
    expect(time[0]).toBeGreaterThan(Date.parse(result.serverNow));
    expect([time[1] - time[0], time[2] - time[1]]).toEqual([4 * HOUR, 4 * HOUR]);
    expect(visits.every(m => m.zoneId === "a" && m.status === "queued")).toBe(true);
    expect(await read<number>("SELECT count(*)::int value FROM kq_staff_accounts WHERE user_id=$1", [user])).toBe(0);
    expect((await care(user, order)).missions.map(m => m.id)).toEqual(result.missions.map(m => m.id));
    await expect(care(user, { ...order, count: 2 })).rejects.toThrow("kq_care_order_conflict");
    await expect(care(user, schedule())).rejects.toThrow("kq_manual_water_already_planned");
    const quote = (await care(user, { action: "quote", kind: "water", zoneIds: ["a"] })).quote!;
    expect(quote.targets[0]).toMatchObject({ zoneId: "a", accepted: true });
    const immediate = await care(user, { action: "enqueue", kind: "water", zoneIds: ["a"], expectedQuoteKey: quote.quoteKey, requestKey: randomUUID() });
    expect(immediate.missions[0]).toMatchObject({ status: "travel", zoneId: "a", plannedAt: null });
    await settle(user, time[2] + 60_000);
    const resultLedger = await ledger(user);
    // The intervention costs half an hour for the whole 4 m² bac.
    expect(Object.values(resultLedger).reduce((total, x) => total + x.usedHours, 0)).toBe(2);
    expect(await read<number>("SELECT count(*)::int value FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND care_status='completed'", [user])).toBe(4);
    await settle(user, time[2] + 120_000);
    expect(await ledger(user)).toEqual(resultLedger);
    expect(await read<number>("SELECT count(*)::int value FROM kq_warehouse_irrigation_history WHERE user_id=$1 AND kind='distributed'", [user])).toBe(4);
  });

  it("checks hydration and scope; cancelling a series does not charge", async () => {
    const user = await setup();
    const other = await setup();
    const order = schedule("a", 3);
    const visits = (await care(user, order)).missions;
    const first = Date.parse(visits[0].plannedAt!);
    await db.query("UPDATE kq_runs SET warehouse_water_percent=90,warehouse_water_at=$2 WHERE user_id=$1 AND warehouse_zone_id='a'", [user, new Date(first - 1000)]);
    await settle(user, first + 60_000);
    expect(await read<string>("SELECT care_status value FROM kq_warehouse_cleaning_work WHERE request_key=$1", [visits[0].id])).toBe("blocked");
    expect(await read<number>("SELECT count(*)::int value FROM kq_staff_accounts WHERE user_id=$1", [user])).toBe(0);
    const cancel: KqWarehouseCareCommand = { action: "cancel-water-plan", zoneId: "a", orderId: order.requestKey, requestKey: randomUUID() };
    await expect(care(other, cancel)).rejects.toThrow("kq_care_order_mission_started");
    await care(user, cancel);
    await settle(user, first + 12 * HOUR);
    expect(await read<number>("SELECT count(*)::int value FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND care_status='cancelled'", [user])).toBe(2);
    expect(await read<number>("SELECT count(*)::int value FROM kq_staff_accounts WHERE user_id=$1", [user])).toBe(0);
  });

  it("replaces only future visits atomically, retaining completed work and replaying safely", async () => {
    const user = await setup();
    const another = await setup();
    const original = schedule();
    const otherZone = schedule("b", 1, "player", 3);
    const before = (await care(user, original)).missions;
    await care(user, otherZone);
    const first = Date.parse(before[0].plannedAt!);
    await settle(user, first + 60_000);
    const update = { ...schedule("a", 2, "player", 2), replacesOrderId: original.requestKey };
    await expect(care(another, update)).rejects.toThrow("kq_care_order_mission_started");
    await expect(care(user, { ...update, actorId: "employee:absent" })).rejects.toThrow("kq_manual_water_no_operator");
    const refreshed = await care(user);
    expect(refreshed.missions.filter(m => m.orderId === original.requestKey).map(m => m.status).sort()).toEqual(["completed", "queued", "queued"]);
    const changed = await care(user, update);
    expect(changed.missions.filter(m => m.orderId === original.requestKey).map(m => m.status).sort()).toEqual(["cancelled", "cancelled", "completed"]);
    const newVisits = changed.missions.filter(m => m.orderId === update.requestKey);
    expect(newVisits).toHaveLength(2);
    expect(Math.abs(Date.parse(newVisits[0].plannedAt!) - Date.parse(newVisits[1].plannedAt!))).toBe(8 * HOUR);
    expect(changed.missions.find(m => m.orderId === otherZone.requestKey)?.status).toBe("queued");
    expect((await care(user, update)).missions.map(m => m.id)).toEqual(changed.missions.map(m => m.id));
    expect(Object.values(await ledger(user)).reduce((total, x) => total + x.usedHours, 0)).toBe(.5);
  });

  it("charges a selected employee, never the player, and checks their availability again", async () => {
    const user = await setup();
    const actor = "employee:lou";
    await expect(care(user, schedule("a", 2, actor))).rejects.toThrow("kq_manual_water_no_operator");
    const now = Date.now();
    const employee = { id: "lou", name: "Lou", status: "active", weeklyHours: 35, hiredAt: new Date(now - HOUR),
      endsAt: new Date(now + 50 * HOUR), nextPayrollAt: new Date(now + 30 * HOUR), leave: [{ startDay: 3, endDay: 3 }], workDays: {} };
    await db.query("INSERT INTO kq_staff_accounts(user_id,state) VALUES($1,$2)", [user, { employees: [employee], tasks: [], dayPlans: [], payroll: [], playerWorkDays: {} }]);
    const visits = (await care(user, schedule("a", 2, actor))).missions;
    expect(visits.every(v => v.actorId === actor)).toBe(true);
    const until = Date.parse(visits[1].plannedAt!) + 60_000;
    await settle(user, until);
    expect(await ledger(user)).toEqual({});
    expect(await read<Record<string, { usedHours: number }>>("SELECT state#>'{employees,0,workDays}' value FROM kq_staff_accounts WHERE user_id=$1", [user]))
      .toEqual({ "2": { usedHours: 0.5, extraHours: 0 } });
    expect(await read<string>("SELECT care_status value FROM kq_warehouse_cleaning_work WHERE request_key=$1", [visits[1].id])).toBe("blocked");
  });

  it("reprises the same visits and work time in one catch-up or in several visits", async () => {
    const users = [await setup(), await setup()];
    const origin = new Date();
    for (const user of users) {
      // The exact same synthetic origin and planned dates for both timelines.
      await db.query("UPDATE kq_equipment_wallets SET created_at=$2 WHERE user_id=$1", [user, origin]);
      await db.query("UPDATE kq_runs SET started_at=$2::timestamptz-interval '4 hours' WHERE user_id=$1", [user, origin]);
      const cmd = schedule("a", 3);
      await db.query("SELECT kq_manual_water_plan($1,$2,$3,$4,$5)", [user, plan, cmd, cmd.requestKey, origin]);
    }
    const at = (hours: number) => origin.getTime() + hours * HOUR + 60_000;
    await settle(users[0], at(12));
    for (const hours of [4, 8, 12]) await settle(users[1], at(hours));
    const timeline = (user: string) => read<unknown>(
      "SELECT jsonb_agg(jsonb_build_array(care_planned_at,ends_at,care_status) ORDER BY care_planned_at) value FROM kq_warehouse_cleaning_work WHERE user_id=$1", [user]);
    const [l, r] = await Promise.all(users.map(timeline));
    expect(l).toEqual(r);
    expect(await ledger(users[0])).toEqual(await ledger(users[1]));
  });

  it("converts game days through the shared clock, including the cutover", async () => {
    const user = await setup();
    await db.query("INSERT INTO kq_game_clock_policy(cutover_at) VALUES(date_trunc('milliseconds',clock_timestamp()-interval '1 second'))");
    try {
      const snapped = await care(user, schedule("a", 2));
      const [a,b] = snapped.missions.map(m => Date.parse(m.plannedAt!));
      expect(b - a).toBe(80 * 60_000);
    } finally { await db.query("DELETE FROM kq_game_clock_policy"); }
  });
});
