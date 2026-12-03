// Real save guards and harvest wear triggers on an isolated local Postgres.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const sql = name => readFile(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const id = "11111111-1111-4111-8111-111111111111";
const key = "22222222-2222-4222-8222-222222222222";
const run = "33333333-3333-4333-8333-333333333333";
const scalar = async (query, params) => Object.values((await db.query(query, params)).rows[0])[0];
const a = { id: "original", zoneId: "bed", code: "lamp-1", kind: "device", quantity: 2, purchaseUnitCents: 900, wearPercent: 98 };
const b = { id: "replacement", zoneId: "bed", code: "lamp-2", kind: "device", quantity: 1, purchaseUnitCents: 1800, wearPercent: 0, sourceAssetKey: `warehouse:${key}` };
const zone = { id: "bed", name: "Zone", x: 0, y: 0, width: 1, height: 1, active: true, lightingCode: a.code, airCode: "air-1" };
const plan = { zones: [zone], airPlacements: [], airService: {}, stationPlacements: [], stationService: {} };
const planted = { warehouse: { zones: [zone], estimatedHarvestGrams: 40, sourceState: plan, wearVersion: 1, cultureEquipment: { assets: [a] } }, energy: { mode: "balanced", totalCents: 100 } };
const air = { bed: { coveredAreaM2: 1, qualityPoints: 2, powerMilliWatts: 1500 } };
const water = { bed: { waterAreaM2: 1, hygieneAreaM2: 0 } };
const next = { ...plan, zones: [{ ...zone, lightingCode: b.code }], airPlacements: [{ id: "fan" }], airService: air, stationPlacements: [{ id: "water" }], stationService: water };

try {
  // Minimal dependencies: projection/pricing stubs just separate trigger
  // orchestration from the catalog arithmetic tested by the other SQL suites.
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid,status text,warehouse_zone_id text,state jsonb);
    CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb,culture_assets jsonb,revision integer,migration_credit_cents integer,updated_at timestamptz);
    CREATE TABLE kq_warehouse_wear_receipts(run_id uuid PRIMARY KEY,user_id uuid,equipment jsonb);
    CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents integer);
    CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY,revision integer);
    CREATE TABLE lottery_card_definitions(id int,code text);
    CREATE TABLE lottery_card_instances(user_id uuid,card_definition_id int);
    CREATE FUNCTION kq_warehouse_air_service(p jsonb) RETURNS jsonb LANGUAGE sql AS 'SELECT CASE WHEN jsonb_array_length(p->''airPlacements'') > 0 THEN ''${JSON.stringify(air)}'' ELSE ''{}'' END::jsonb';
    CREATE FUNCTION kq_warehouse_station_service(p jsonb) RETURNS jsonb LANGUAGE sql AS 'SELECT CASE WHEN jsonb_array_length(p->''stationPlacements'') > 0 THEN ''${JSON.stringify(water)}'' ELSE ''{}'' END::jsonb';
    CREATE FUNCTION rpc_kq_warehouse_receipt(uuid,uuid,jsonb) RETURNS jsonb LANGUAGE sql AS 'SELECT NULL::jsonb';
    CREATE FUNCTION kq_warehouse_validate_assets(jsonb,jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
    CREATE FUNCTION kq_warehouse_device(text) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{"priceCents":1800}''::jsonb';
    CREATE FUNCTION kq_warehouse_option(text) RETURNS jsonb LANGUAGE sql AS 'SELECT NULL::jsonb';
    CREATE FUNCTION kq_warehouse_snapshot(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT to_jsonb(l) FROM kq_warehouse_layouts l WHERE user_id=$1';
    CREATE FUNCTION kq_warehouse_save_before_condition(uuid,uuid,jsonb,integer,jsonb,jsonb,integer) RETURNS jsonb LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM kq_warehouse_validate_busy_zones($1,$5,$6);
      UPDATE kq_equipment_wallets SET cash_cents=cash_cents-$7 WHERE user_id=$1;
      UPDATE kq_warehouse_layouts SET state=$6,revision=revision+1 WHERE user_id=$1;
      RETURN '{}'::jsonb;
    END $$;`);
  const condition = await sql("20261030000100_kq_warehouse_condition_and_resale");
  for (const [source, name, alias] of [
    [await sql("20261013000100_kq_zone_cultures"), "kq_warehouse_validate_busy_zones"],
    [await sql("20261120000300_kq_warehouse_air_service"), "kq_warehouse_check_air_service"],
    [await sql("20261120000600_kq_warehouse_service_stations"), "kq_warehouse_check_stations"],
    [condition, "rpc_kq_warehouse_save_condition", "kq_work_inner_warehouse_save_condition"],
    [condition, "kq_warehouse_wear_on_completion"],
  ]) {
    const body = source.match(new RegExp(`CREATE FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`))?.[0];
    assert.ok(body, name);
    await db.exec(alias ? body.replace(name, alias) : body);
  }
  await db.exec(`CREATE TRIGGER air BEFORE UPDATE OF state ON kq_warehouse_layouts FOR EACH ROW EXECUTE FUNCTION kq_warehouse_check_air_service();
    CREATE TRIGGER stations BEFORE UPDATE OF state ON kq_warehouse_layouts FOR EACH ROW EXECUTE FUNCTION kq_warehouse_check_stations();
    CREATE TRIGGER harvest AFTER UPDATE OF status ON kq_runs FOR EACH ROW EXECUTE FUNCTION kq_warehouse_wear_on_completion();`);
  await db.query("INSERT INTO kq_runs VALUES($1,$2,'active','bed',$3)", [run,id,planted]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2,$3,1,0,now())", [id,plan,[a]]);
  await db.query("INSERT INTO kq_equipment_wallets VALUES($1,9000)", [id]);
  await db.query("INSERT INTO kq_commerce_accounts VALUES($1,1)", [id]);
  const changedAssets = [{ ...a, zoneId: null },b];
  const save = (candidate, assets = changedAssets) => scalar(
    "SELECT kq_work_inner_warehouse_save_condition($1,$2,$3,1,$4,$5,1800,$6,$7)",
    [id,key,{},plan,candidate,[a],assets],
  );
  await assert.rejects(() => save(next), /warehouse_zone_busy/);
  await db.exec(await sql("20261203000100_kq_equipment_for_next_cycle"));
  await assert.rejects(() => save({ ...next,zones: [{ ...next.zones[0],x: 2 }] }), /warehouse_zone_busy/);
  await assert.rejects(() => save({ ...next,zones: [] }), /warehouse_zone_busy/);
  await assert.rejects(() => save({ ...next,airService: {} }), /warehouse_layout_changed/);
  await assert.rejects(() => save({ ...next,stationService: {} }), /warehouse_layout_changed/);
  await assert.rejects(() => save(next, [{ ...a, zoneId: null, quantity: 1 }, { ...a, id: "split", zoneId: null, quantity: 1 },b]), /warehouse_equipment_in_cycle/);
  assert.equal(await scalar("SELECT cash_cents FROM kq_equipment_wallets"), 9000);
  assert.equal((await save(next)).state.zones[0].lightingCode, b.code);
  assert.equal(await scalar("SELECT cash_cents FROM kq_equipment_wallets"), 7200);
  assert.deepEqual(await scalar("SELECT state FROM kq_runs WHERE id=$1", [run]), planted);
  await db.query("UPDATE kq_runs SET status='completed' WHERE id=$1", [run]);
  assert.deepEqual(await scalar("SELECT culture_assets FROM kq_warehouse_layouts"), [{ ...a, zoneId: null, wearPercent: 100 },b]);
  assert.deepEqual(await scalar("SELECT equipment FROM kq_warehouse_wear_receipts"), [{ id: a.id, wearBefore: 98, wearAfter: 100 }]);
  assert.equal((await scalar("SELECT state FROM kq_warehouse_layouts")).zones[0].lightingCode, b.code);
  assert.equal(await scalar("SELECT has_function_privilege('service_role','kq_warehouse_keep_in_use_equipment()','execute')"), false);
  console.log("Active-cycle equipment: install, immutable game, protected geometry, coverage, reserved wear and next plan verified.");
} finally {
  await db.close();
}
