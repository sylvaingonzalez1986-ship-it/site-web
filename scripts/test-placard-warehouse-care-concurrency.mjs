// Native PostgreSQL only. The existing helper requires the dedicated loopback cluster.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { openPlacardIsolatedPostgres } from "./lib/placard-isolated-postgres.mjs";
import { installWarehouseCareFixture } from "./lib/warehouse-care-fixture.mjs";

const base = "WAREHOUSE-NUTRITION-BASE";
const output = "output/entrepot-contextuel/concurrence";
const zoneIds = ["a", "b"];
const plan = {
  floor: { columns: 10, rows: 10 },
  zones: zoneIds.map((id, index) => ({ id, x: 4 + index * 2, y: 5, width: 1, height: 1, active: true })),
  stationPlacements: [],
};
const cluster = await openPlacardIsolatedPostgres();
const first = cluster.open();
const second = cluster.open();
const report = { database: null, cases: [], reserve: {}, checkedAt: new Date().toISOString() };
const scalar = async (session, sql, parameters = []) => (await session.query(sql, parameters)).rows[0].value;
const care = (session, user, command = null) => scalar(session,
  "SELECT rpc_kq_warehouse_care_orders($1,$2) AS value", [user, command]);

async function race(name, doFirst, doSecond, rejection) {
  const pids = await Promise.all([first, second].map(session => scalar(session, "SELECT pg_backend_pid() AS value")));
  assert.notEqual(...pids, "The clients must use two independent backends");
  await Promise.all([first, second].map(session => session.exec("SET statement_timeout='10s'; BEGIN; SET LOCAL ROLE service_role;")));
  let pending;
  try {
    const left = await doFirst(first);
    pending = doSecond(second).then(value => ({ value }), error => ({ error }));
    let blocked = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      blocked = await scalar(first, "SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS value", pids);
      if (blocked) break;
      await wait(25);
    }
    assert.equal(blocked, true, `${name}: the second backend must wait for the first`);
    await first.exec("COMMIT");
    const right = await pending;
    if (rejection) {
      assert.match(right.error?.message ?? "", rejection);
      await second.exec("ROLLBACK");
    } else {
      if (right.error) throw right.error;
      await second.exec("COMMIT");
    }
    report.cases.push({ name, blockingPid: pids[0], waitingPid: pids[1], blocked, rejection: right.error?.message ?? null });
    return [left, right.value];
  } catch (error) {
    await first.exec("ROLLBACK");
    if (pending) await pending;
    await second.exec("ROLLBACK");
    throw error;
  }
}

async function fixture(stock) {
  const user = randomUUID();
  await first.query("INSERT INTO kq_equipment_wallets(user_id) VALUES($1)", [user]);
  await first.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [user, plan]);
  for (const id of zoneIds) {
    const run = randomUUID();
    const state = {
      warehouse: { activeAreaM2: 1, preparationVersion: 1 },
      warehousePreparations: { [id]: { used: {} } }, stageIndex: 1, phase: "prepare",
    };
    await first.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '2 hours')",
      [run, user, id, state]);
    await first.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,$2,0,0,$3)",
      [run, base, `{[0,${stock})}`]);
  }
  await first.query("INSERT INTO kq_warehouse_input_stock VALUES($1,$2,$3,$3,$4)", [user, base, stock, `{[0,${stock})}`]);
  return user;
}

async function book(user, targets, kind = "nutrition") {
  const quote = (await care(first, user, { action: "quote", kind, zoneIds: targets })).quote;
  return { action: "enqueue", kind, zoneIds: targets, requestKey: randomUUID(), expectedQuoteKey: quote.quoteKey };
}

const free = user => scalar(first, "SELECT units::text AS value FROM kq_supply_free($1) WHERE code=$2", [user, base]);
const stock = user => scalar(first, "SELECT quantity::int AS value FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2", [user, base]);
const workHours = user => scalar(first, "SELECT (state#>>'{playerWorkDays,1,usedHours}')::float AS value FROM kq_staff_accounts WHERE user_id=$1", [user]);

async function cleaningFixture() {
  const user = await fixture(1);
  await first.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity) VALUES($1,'WAREHOUSE-VACUUM',1)", [user]);
  const key = randomUUID();
  const command = { action: "clean", step: "vacuum", workChoice: "player", requestKey: key };
  return {
    user, key,
    clean: session => scalar(session, "SELECT rpc_kq_warehouse_preparation_command($1,$2,$3) AS value", [user, key, command]),
    watering: await book(user, ["a"], "water"),
  };
}

try {
  report.database = await scalar(first, "SELECT version() AS value");
  await installWarehouseCareFixture(first, { cleaning: true });

  const user = await fixture(2);
  const command = await book(user, ["a"]);
  const enqueue = session => care(session, user, command);
  const [original, replay] = await race("Même ordre de nutrition en double", enqueue, enqueue);
  assert.equal(original.missions.length, 1);
  assert.deepEqual(replay.missions.map(mission => mission.id), original.missions.map(mission => mission.id));
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_preparation_receipts WHERE user_id=$1", [user]), 1);
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_cleaning_work WHERE user_id=$1", [user]), 1);
  assert.equal(await free(user), "{[1,2)}");
  assert.equal(await stock(user), 2);
  report.reserve.afterBooking = { stock: 2, free: 1, held: 1, receipts: 1, missions: 1 };

  await first.query(`UPDATE kq_warehouse_cleaning_work SET starts_at=now()-interval '21 seconds',
    works_at=now()-interval '14 seconds', ends_at=now()-interval '1 second' WHERE user_id=$1 AND care_status='active'`, [user]);
  const [completed, completedReplay] = await race("Liquidation simultanée de la nutrition", enqueue, enqueue);
  for (const result of [completed, completedReplay]) {
    assert.equal(result.missions.length, 1);
    assert.equal(result.missions[0].id, original.missions[0].id);
    assert.equal(result.missions[0].status, "completed");
  }
  assert.equal(await stock(user), 1);
  assert.equal(await free(user), "{[1,2)}");
  assert.equal(await scalar(first, "SELECT consumed::int AS value FROM kq_warehouse_run_inputs JOIN kq_runs ON id=run_id WHERE user_id=$1 AND warehouse_zone_id='a' AND code=$2",
    [user, base]), 1);
  assert.equal(await scalar(first, "SELECT (state#>>'{warehousePreparations,a,used,WAREHOUSE-NUTRITION-BASE}')::int AS value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]), 1);
  report.reserve.afterSettlement = { stock: 1, free: 1, debits: 1, runDoses: 1 };

  const conflictingUser = await fixture(1);
  const firstOrder = await book(conflictingUser, ["a"]);
  const secondOrder = await book(conflictingUser, ["b"]);
  const firstBooking = session => care(session, conflictingUser, firstOrder);
  const changedBooking = session => care(session, conflictingUser, { ...secondOrder, requestKey: firstOrder.requestKey });
  await race("Mutation différente avec la même clé", firstBooking, changedBooking, /kq_care_order_conflict/);
  assert.deepEqual(await scalar(first, "SELECT command AS value FROM kq_warehouse_preparation_receipts WHERE user_id=$1", [conflictingUser]), firstOrder);

  const lastDoseUser = await fixture(1);
  const lastDoseForA = await book(lastDoseUser, ["a"]);
  const lastDoseForB = await book(lastDoseUser, ["b"]);
  await race("Concurrence entre deux commandes pour la dernière dose", session => care(session, lastDoseUser, lastDoseForA),
    session => care(session, lastDoseUser, lastDoseForB), /kq_care_order_quote_changed/);
  assert.equal(await scalar(first, "SELECT zone_id AS value FROM kq_warehouse_cleaning_work WHERE user_id=$1", [lastDoseUser]), "a");
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_preparation_receipts WHERE user_id=$1", [lastDoseUser]), 1);
  assert.equal(await stock(lastDoseUser), 1);
  assert.equal(await free(lastDoseUser), "{}");
  report.reserve.lastDose = { stock: 1, free: 0, held: 1, receipts: 1, missions: 1 };

  const cleaningFirst = await cleaningFixture();
  const [, waiting] = await race("Le nettoyage démarre avant l’arrosage", cleaningFirst.clean,
    session => care(session, cleaningFirst.user, cleaningFirst.watering));
  assert.equal(waiting.missions.length, 1);
  assert.equal(waiting.missions[0].status, "queued");
  assert.equal(waiting.missions[0].startsAt, null);
  assert.equal(await workHours(cleaningFirst.user), 0.5);
  // Move only the fixture's cleaning end to the queued request time so the real dispatcher can resume it.
  await first.query(`UPDATE kq_warehouse_cleaning_work SET ends_at=(SELECT queued_at FROM kq_warehouse_cleaning_work WHERE request_key=$2)
    WHERE request_key=$1`, [cleaningFirst.key, waiting.missions[0].id]);
  const resumed = await care(first, cleaningFirst.user);
  assert.equal(resumed.missions[0].status, "travel");
  assert.equal(await scalar(first, `SELECT w.starts_at=c.ends_at AS value FROM kq_warehouse_cleaning_work w
    JOIN kq_warehouse_cleaning_work c USING (user_id) WHERE c.request_key=$1 AND w.request_key=$2`, [cleaningFirst.key, waiting.missions[0].id]), true);
  assert.equal(await workHours(cleaningFirst.user), 1);

  const wateringFirst = await cleaningFixture();
  const [watering] = await race("L’arrosage démarre avant le nettoyage", session => care(session, wateringFirst.user, wateringFirst.watering),
    wateringFirst.clean, /kq_preparation_clean_running|kq_preparation_operator_busy/);
  assert.equal(watering.missions[0].status, "travel");
  assert.equal(await workHours(wateringFirst.user), 0.5);
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_preparation_receipts WHERE user_id=$1 AND request_key=$2",
    [wateringFirst.user, wateringFirst.key]), 0);
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_cleaning_work WHERE user_id=$1 AND step='vacuum'",
    [wateringFirst.user]), 0);
  report.actorExclusion = {
    cleaningFirst: { wateringWhileCleaning: "queued", hoursWhileCleaning: 0.5, wateringStartsAtCleaningEnd: true, hoursAfterWateringStarts: 1 },
    wateringFirst: { extraHoursCharged: 0, cleaningReceipts: 0, cleaningBookings: 0 },
    clock: "Cleaning end is advanced in the fixture to check resumption; booking and charging use the production SQL functions.",
  };

  await mkdir(output, { recursive: true });
  await writeFile(`${output}/rapport.json`, JSON.stringify(report, null, 2) + "\n");
  console.log(`${report.cases.length} scénarios validés sur deux connexions PostgreSQL natives.`);
} finally {
  await cluster.close();
}
