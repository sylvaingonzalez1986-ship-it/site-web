// Native PostgreSQL only. The existing helper requires the dedicated loopback cluster.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { openPlacardIsolatedPostgres } from "./lib/placard-isolated-postgres.mjs";
import { installWarehouseCareFixture } from "./lib/warehouse-care-fixture.mjs";

const base = "WAREHOUSE-NUTRITION-BASE";
const output = "output/irrigation-nutrition/concurrence";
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

async function checkCultureCycleConcurrency() {
  const migration = await readFile("supabase/migrations/20261201001100_kq_culture_calendar.sql", "utf8");
  await first.exec(migration);
  const user = randomUUID();
  const run = randomUUID();
  const clock = await scalar(first, "SELECT date_trunc('milliseconds',clock_timestamp())::text AS value");
  const asIso = offsetMs => new Date(Date.parse(clock) + offsetMs).toISOString();
  const day = 4 * 3_600_000;
  const events = ["installation", "growth", "flowering", "maturation", "harvest"].map((kind, index) => ({
    id: kind, kind, status: "upcoming", opensAt: asIso(-8 * day + index * 12 * day),
    closesAt: asIso(-2 * day + index * 12 * day),
  }));
  const seed = { phase: "prepare", stageIndex: 0, xp: 12, quality: 4, usedCards: [], history: [],
    cultureCycle: { version: 1, profileVersion: 2, plantedAt: asIso(-12 * day), stage: "installation", events } };
  await first.query("INSERT INTO kq_equipment_wallets(user_id) VALUES($1)", [user]);
  const revision = await scalar(first,
    "INSERT INTO kq_runs(id,user_id,state,started_at) VALUES($1,$2,$3,$4) RETURNING updated_at::text AS value",
    [run, user, seed, seed.cultureCycle.plantedAt]);

  const next = (state, event, patch = {}) => ({ ...state, ...patch,
    cultureCycle: { ...state.cultureCycle, events: [{ ...events[0], ...event }, ...events.slice(1)] } });
  const settle = (rev, step, at, state) => session => scalar(session,
    "SELECT rpc_kq_settle_culture_cycle($1,$2,$3,$4,0,$5,$6) AS value", [user, run, rev, step, at, state]);
  const opening = settle(revision, "open", events[0].opensAt,
    next(seed, { status: "available", openedAt: events[0].opensAt }));
  const [opened, obsoleteOpening] = await race("Deux onglets ouvrent le même rendez-vous de culture", opening, opening);
  assert.equal(opened.state.cultureCycle.events[0].status, "available");
  assert.equal(obsoleteOpening, null);

  const history = [{ stage: "Germination", situation: "Départ hésitant", dice: [1, 1, 1], total: 1,
    target: 1, outcome: "fragile", trait: "Fenêtre passée", expired: true, xpGain: 0, qualityDelta: 0 }];
  const expiredState = next(opened.state, { status: "expired", openedAt: events[0].opensAt, settledAt: events[0].closesAt },
    { phase: "resolved", history });
  const expiration = settle(opened.updatedAt, "expire", events[0].closesAt, expiredState);
  const [expired, obsoleteExpiration] = await race("Deux onglets expirent le même rendez-vous de culture", expiration, expiration);
  assert.equal(obsoleteExpiration, null);
  await assert.rejects(settle(expired.updatedAt, "open", events[0].opensAt, opened.state)(first), /kq_cycle_step/);
  const persisted = await scalar(first, "SELECT state AS value FROM kq_runs WHERE id=$1", [run]);
  assert.deepEqual(persisted, expiredState);

  // This fixture installs the actual shared run-state CAS and the calendar
  // trigger. It supplies the preceding rolled state and its engine decision.
  await first.exec(`CREATE TYPE public.kq_run_status AS ENUM ('active','completed','abandoned');
    ALTER TABLE public.kq_runs ALTER COLUMN status DROP DEFAULT;
    ALTER TABLE public.kq_runs ALTER COLUMN status TYPE public.kq_run_status USING status::public.kq_run_status;
    ALTER TABLE public.kq_runs ALTER COLUMN status SET DEFAULT 'active', ADD COLUMN completed_at timestamptz, ADD COLUMN integrity_code text;
    CREATE TABLE public.kq_flowers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid, owner_id uuid, variety_code text,
      variety_name text, quality smallint, traits text[], combos text[], battle_stats jsonb, rules_version integer, cannabinoid_report jsonb);`);
  const runMigration = await readFile("supabase/migrations/20261010000100_kq_culture_care.sql", "utf8");
  for (const name of ["kq_care_state_valid", "rpc_kq_update_run_state"]) {
    const definition = runMigration.match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`))?.[0];
    assert.ok(definition, `Missing production function ${name}`);
    await first.exec(definition);
  }
  await first.exec("REVOKE ALL ON FUNCTION public.rpc_kq_update_run_state(uuid,uuid,timestamptz,text,jsonb,jsonb) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.rpc_kq_update_run_state(uuid,uuid,timestamptz,text,jsonb,jsonb) TO service_role;");
  const playedId = randomUUID();
  const activeEvent = { ...events[0], status: "available", opensAt: asIso(-day), openedAt: asIso(-day), closesAt: asIso(day) };
  const rolled = next(seed, activeEvent, { phase: "rolled", dice: [4, 5, 6] });
  const playedRevision = await scalar(first,
    "INSERT INTO kq_runs(id,user_id,state,started_at) VALUES($1,$2,$3,$4) RETURNING updated_at::text AS value",
    [playedId, user, rolled, seed.cultureCycle.plantedAt]);
  const decision = { ...history[0], dice: rolled.dice, total: 3, outcome: "success",
    trait: "Départ vigoureux", expired: false, xpGain: 1, qualityDelta: 1 };
  const played = next(rolled, { ...activeEvent, status: "resolved", settledAt: asIso(0) },
    { phase: "resolved", history: [decision], xp: seed.xp + 1, quality: seed.quality + 1 });
  const resolveGame = session => scalar(session,
    "SELECT rpc_kq_update_run_state($1,$2,$3,'resolve',$4) AS value", [user, playedId, playedRevision, played]);
  await race("Deux onglets valident le même lancer de culture", resolveGame, resolveGame, /kq_stale_run/);
  const resolved = await scalar(first, "SELECT state AS value FROM kq_runs WHERE id=$1", [playedId]);
  assert.deepEqual(resolved, played);
  report.cultureCalendar = { occurrence: persisted.cultureCycle.events[0].id, finalStatus: "expired",
    historyEntries: persisted.history.length, xpAwarded: persisted.xp - seed.xp, cardsUsed: persisted.usedCards.length,
    staleOpen: obsoleteOpening, staleExpiration: obsoleteExpiration,
    played: { finalStatus: resolved.cultureCycle.events[0].status, historyEntries: resolved.history.length,
      xpAwarded: resolved.xp - seed.xp, qualityAwarded: resolved.quality - seed.quality } };
}

try {
  report.database = await scalar(first, "SELECT version() AS value");
  await installWarehouseCareFixture(first, { cleaning: true, network: true });

  const moisture = await Promise.all(["SIM-SUBSTRATE-01","SIM-SUBSTRATE-02","SIM-SUBSTRATE-03"].map(code =>
    scalar(first, "SELECT kq_irrigation_water_percent(75,now()-interval '1 hour',1,now(),$1,'a')::float AS value",
      [{warehouse:{zones:[{id:"a",optionCodes:[code]}]}}])));
  assert.deepEqual(moisture, [66.95,68,68.7]);
  report.rootVolume = { afterOneHour: moisture };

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
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_irrigation_history WHERE user_id=$1 AND zone_id='a' AND kind='distributed' AND input_doses=1", [user]), 1);
  assert.equal(await scalar(first, "SELECT warehouse_nutrition_product AS value FROM kq_runs WHERE user_id=$1 AND warehouse_zone_id='a'", [user]), base);
  report.reserve.afterSettlement = { stock: 1, free: 1, debits: 1, runDoses: 1 };

  const purchase = { action: "buy-lines", quantity: 2, expectedCents: 542, expectedLineUnitsOwned: 0, requestKey: randomUUID() };
  const buyLines = session => care(session, user, purchase);
  const balance = await scalar(first, "SELECT cash_cents::int AS value FROM kq_equipment_wallets WHERE user_id=$1", [user]);
  await race("Deux onglets confirment le même achat de lignes", buyLines, buyLines);
  assert.equal(await scalar(first, "SELECT owned AS value FROM kq_warehouse_irrigation_lines WHERE user_id=$1", [user]), 2);
  assert.equal(await scalar(first, "SELECT cash_cents::int AS value FROM kq_equipment_wallets WHERE user_id=$1", [user]), balance-542);
  const secondCart = { ...purchase, expectedLineUnitsOwned: 2, requestKey: randomUUID() };
  await race("Deux devis distincts lisent le même stock de lignes",
    session => care(session,user,secondCart),
    session => care(session,user,{ ...secondCart, requestKey:randomUUID() }), /kq_irrigation_line_stock_changed/);
  assert.equal(await scalar(first, "SELECT owned AS value FROM kq_warehouse_irrigation_lines WHERE user_id=$1", [user]), 4);

  const employeeOwner = await fixture(0);
  await first.query(`INSERT INTO kq_staff_accounts(user_id,state) VALUES($1,jsonb_build_object('employees',jsonb_build_array(
    jsonb_build_object('id','malo','name','Malo','status','active','weeklyHours',35,'workDays','{}'::jsonb,
    'hiredAt',now()-interval '1 day','nextPayrollAt',now()+interval '1 day'))))`, [employeeOwner]);
  const employeeQuote = { action:"quote", kind:"water", zoneIds:["a"], actorId:"employee:malo" };
  const quote = (await care(first,employeeOwner,employeeQuote)).quote;
  assert.equal(quote.targets[0].accepted,true);
  const employeeOrder = { ...employeeQuote, action:"enqueue", expectedQuoteKey:quote.quoteKey, requestKey:randomUUID() };
  const employ = session => care(session,employeeOwner,employeeOrder);
  const [booked] = await race("Même affectation salariée depuis deux onglets",employ,employ);
  assert.equal(booked.missions[0].actorId,"employee:malo");
  assert.equal(await scalar(first,"SELECT (state#>>'{employees,0,workDays,1,usedHours}')::numeric::float AS value FROM kq_staff_accounts WHERE user_id=$1",[employeeOwner]),0.5);
  assert.equal(await workHours(employeeOwner),null);
  const stranger = await care(first,employeeOwner,{ ...employeeQuote, actorId:"employee:absent", zoneIds:["b"] });
  assert.equal(stranger.quote.targets[0].accepted,false);
  assert.match(stranger.quote.targets[0].reason,/Contrat indisponible/);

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

  const nutritionNetworkUser = await fixture(2);
  const nutritionStation = { id: "central", code: "SIM-WATER-03", x: 2, y: 1, zoneIds: [] };
  await first.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",
    [nutritionNetworkUser, { ...plan, stationPlacements: [nutritionStation] }]);
  await care(first, nutritionNetworkUser, { ...purchase, requestKey: randomUUID() });
  for (const zoneId of zoneIds) {
    for (const action of ["lay-lines", "connect"]) {
      await care(first, nutritionNetworkUser, { action, zoneId, stationId: nutritionStation.id, requestKey: randomUUID() });
    }
  }
  const networkChoice = { kind: "nutrition", zoneIds: ["a"], productCode: base, stationId: nutritionStation.id, inputDoses: 1 };
  const networkQuote = (await care(first, nutritionNetworkUser, { ...networkChoice, action: "quote" })).quote;
  assert.equal(networkQuote.targets[0].accepted, true);
  const networkOrder = { ...networkChoice, action: "enqueue", expectedQuoteKey: networkQuote.quoteKey, requestKey: randomUUID() };
  const confirmNetwork = session => care(session, nutritionNetworkUser, networkOrder);
  const [networkStarted, networkReplay] = await race("Deux onglets engagent le même apport par réseau", confirmNetwork, confirmNetwork);
  assert.equal(await stock(nutritionNetworkUser), 1);
  for (const result of [networkStarted, networkReplay]) {
    assert.deepEqual(result.network.cycles.map(cycle => cycle.zoneId), ["a"]);
    assert.equal(result.network.history.filter(entry => entry.kind === "prepared").length, 1);
  }

  const livingStockUser = await fixture(0);
  const livingPack = { action: "purchasePack", code: "CARE-PHYTOSEIULUS", quantity: 1, expectedCents: 1695, requestKey: randomUUID() };
  const buyLiving = session => scalar(session, "SELECT rpc_kq_warehouse_preparation_command($1,$2,$3) AS value",
    [livingStockUser, livingPack.requestKey, livingPack]);
  const [liveStock, liveReplay] = await race("Réception du même lot vivant dans deux onglets", buyLiving, buyLiving);
  const liveItem = snapshot => snapshot.items.find(item => item.code === livingPack.code);
  assert.equal(liveItem(liveStock).availableQuantity, 25);
  assert.deepEqual(liveItem(liveReplay), liveItem(liveStock));
  assert.equal(await scalar(first, "SELECT count(*)::int AS value FROM kq_warehouse_live_batches WHERE user_id=$1", [livingStockUser]), 1);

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

  await checkCultureCycleConcurrency();
  await mkdir(output, { recursive: true });
  await writeFile(`${output}/rapport.json`, JSON.stringify(report, null, 2) + "\n");
  console.log(`${report.cases.length} scénarios validés sur deux connexions PostgreSQL natives.`);
} finally {
  await cluster.close();
}
