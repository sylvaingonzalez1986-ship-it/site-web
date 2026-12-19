// Isolated PGlite only. The caller supplies wallets, identity and API roles.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const migration = name => readFile(new URL("../../supabase/migrations/" + name + ".sql", import.meta.url), "utf8");

export async function installWarehouseRepair(db, owner) {
  const historical = await migration("20261001000200_kq_tent_equipment_and_shared_workshop");
  const services = await migration("20261011130000_kq_building_services");
  const guard = await migration("20261012000400_kq_warehouse_legacy_workshop");
  const layout = await migration("20261012000100_kq_warehouse_layouts");
  const repair = await migration("20261218191043_kq_skip_legacy_starter_for_initialized_warehouse");
  const initializer = historical.match(/CREATE OR REPLACE FUNCTION public\.rpc_kq_ensure_equipment_profile\([\s\S]*?\$\$;/)[0];
  const patch = services.slice(services.indexOf("DO $$ DECLARE body TEXT; signature TEXT; BEGIN"), services.indexOf(" FOREACH signature IN ARRAY ARRAY[",services.indexOf(" SELECT pg_get_functiondef('public.rpc_kq_ensure_equipment_profile")));
  await db.exec(`
    ALTER TABLE kq_equipment_wallets ADD COLUMN production_units integer NOT NULL DEFAULT 1;
    ALTER TABLE kq_equipment_wallets ALTER COLUMN cash_cents SET DEFAULT 1000000;
    CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY);
    CREATE TABLE kq_player_equipment(user_id uuid, tent_number integer, equipment_code text, purchase_price_cents integer, PRIMARY KEY(user_id,tent_number,equipment_code));
    CREATE TABLE kq_equipment_loadouts(user_id uuid, tent_number integer, slot text, equipment_code text, PRIMARY KEY(user_id,tent_number,slot));
    CREATE FUNCTION kq_is_shared_processing_equipment(text) RETURNS boolean LANGUAGE sql AS 'SELECT false';
    CREATE FUNCTION kq_migrate_building_services(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
    ${initializer}
    REVOKE ALL ON FUNCTION rpc_kq_ensure_equipment_profile(uuid) FROM PUBLIC,anon,authenticated;
    GRANT EXECUTE ON FUNCTION rpc_kq_ensure_equipment_profile(uuid) TO service_role;
    ${patch} END $$;
    ${guard.match(/CREATE OR REPLACE FUNCTION public\.kq_warehouse_guard_legacy_equipment\([\s\S]*?\$\$;/)[0]}
    ${layout.match(/CREATE TRIGGER kq_warehouse_legacy_equipment_guard [^;]*;/)[0]}
  `);
  const init = user => db.query("SELECT rpc_kq_ensure_equipment_profile($1)",[user]);
  const counts = async user => (await db.query(`SELECT
    (SELECT count(*)::int FROM kq_player_equipment WHERE user_id=$1) AS gear,
    (SELECT count(*)::int FROM kq_equipment_loadouts WHERE user_id=$1) AS slots,
    (SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1) AS cash`, [user])).rows[0];
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1)", [owner]);
  await assert.rejects(init(owner), /warehouse_legacy_equipment_archived/);
  const before = await counts(owner);
  assert.equal(before.gear,0);
  assert.equal(before.slots,0);
  await db.exec(repair);
  // Keep the already published migration immutable: replay is intentionally
  // rejected, while the actual initializer below must be idempotent.
  await assert.rejects(db.exec(repair), /kq_equipment_initializer_drift/);
  await db.exec("ROLLBACK");
  await init(owner);
  await init(owner);
  assert.deepEqual(await counts(owner), before);
  await assert.rejects(db.query("INSERT INTO kq_player_equipment VALUES($1,1,'LED-150-STARTER',0)",[owner]), /warehouse_legacy_equipment_archived/);
  const fresh = "dddddddd-0000-4000-8000-000000000001";
  await db.query("INSERT INTO auth.users(id) VALUES($1)",[fresh]);
  await init(fresh);
  await init(fresh);
  assert.deepEqual(await counts(fresh), {gear:3,slots:3,cash:1000000});
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1)",[fresh]);
  await init(fresh);
  assert.deepEqual(await counts(fresh), {gear:3,slots:3,cash:1000000});
  await assert.rejects(init(null), /invalid_equipment_user/);
}
