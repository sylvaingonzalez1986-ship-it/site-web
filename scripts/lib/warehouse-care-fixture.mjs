import { readFileSync } from "node:fs";

const migrations = {
  staff: "20261107000100_kq_staff",
  workday: "20261107000500_kq_player_workday",
  stations: "20261120000600_kq_warehouse_service_stations",
  prep: "20261121001000_kq_warehouse_preparations",
  commands: "20261121001010_kq_warehouse_preparation_commands",
  launch: "20261121001020_kq_warehouse_preparations_runs",
  schedule: "20261121001210_kq_cleaning_work_schedule",
  injectors: "20261121001400_kq_warehouse_injectors",
  retail: "20261121002200_kq_warehouse_retail_prices",
  packs: "20261122000500_kq_warehouse_supply_packs",
  packClock: "20261122000510_kq_supply_clock_after_lock",
  links: "20261128000100_kq_warehouse_station_links",
  care: "20261128000200_kq_warehouse_care_orders",
  network: "20261201000100_kq_irrigation_network",
  clock: "20261205001600_kq_culture_play_windows",
  clockWorkday: "20261205001800_kq_clock_workday",
};
const migration = (name) => readFileSync("supabase/migrations/" + migrations[name] + ".sql", "utf8");
async function install(db, file, fn) {
  const definition = migration(file).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\." + fn + "\\([\\s\\S]*?\\$\\$;", "i"))?.[0];
  if (!definition) throw new Error("SQL function not found " + fn);
  await db.exec(definition);
}

async function installCleaning(db) {
  await install(db, "commands", "kq_warehouse_book_cleaning");
  await install(db, "commands", "rpc_kq_warehouse_preparation_command");
  await db.exec("ALTER FUNCTION public.rpc_kq_warehouse_preparation_command(uuid,uuid,jsonb) RENAME TO kq_warehouse_preparation_before_injectors;");
  await install(db, "injectors", "rpc_kq_warehouse_preparation_command");
  await db.exec("ALTER FUNCTION public.rpc_kq_warehouse_preparation_command(uuid,uuid,jsonb) RENAME TO kq_preparation_command_before_packs;");
  await install(db, "packs", "rpc_kq_warehouse_preparation_command");
  await db.exec("REVOKE ALL ON FUNCTION public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)," +
    "public.kq_warehouse_preparation_before_injectors(uuid,uuid,jsonb),public.kq_preparation_command_before_packs(uuid,uuid,jsonb)," +
    "public.rpc_kq_warehouse_preparation_command(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;" +
    "GRANT EXECUTE ON FUNCTION public.rpc_kq_warehouse_preparation_command(uuid,uuid,jsonb) TO service_role;");
  const schedule = migration("schedule");
  const patch = schedule.match(/CREATE FUNCTION pg_temp\.kq_cleaning_schedule_patch\([\s\S]*?\$\$;/)?.[0];
  const charge = schedule.match(/SELECT pg_temp\.kq_cleaning_schedule_patch\('public\.kq_player_work_charge\(uuid,numeric\)',[\s\S]*?\$patch\$\);/)?.[0];
  if (!patch || !charge) throw new Error("Cleaning schedule SQL charge patch not found");
  await db.exec(patch + "\n" + charge);
}

export async function installWarehouseCareFixture(db, { cleaning = false, network = false } = {}) {
  await db.exec(
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;" +
    "CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents bigint DEFAULT 10000,created_at timestamptz DEFAULT now()-interval '1 hour');" +
    "CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY,business_started_at timestamptz);" +
    "CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb,culture_assets jsonb);" +
    "CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid,status text DEFAULT 'active',warehouse_zone_id text,state jsonb,started_at timestamptz,updated_at timestamptz DEFAULT now(),campaign_id uuid);" +
    "CREATE TABLE kq_staff_accounts(user_id uuid PRIMARY KEY,state jsonb,revision int DEFAULT 0,updated_at timestamptz);" +
    "CREATE TABLE kq_processing_jobs(user_id uuid,segments jsonb);" +
    "CREATE TABLE kq_care_inventory(user_id uuid,product_code text,quantity int,area_quantity int,updated_at timestamptz);" +
    "CREATE TABLE kq_care_purchases(user_id uuid,request_key uuid,PRIMARY KEY(user_id,request_key));" +
    "CREATE FUNCTION kq_care_pricing(jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS 'SELECT jsonb_build_object(''pricingUnits'',1)';" +
    "CREATE FUNCTION kq_care_price(text) RETURNS integer LANGUAGE sql IMMUTABLE AS 'SELECT 300';" +
    "CREATE FUNCTION kq_team_work_before_cleaning(uuid) RETURNS jsonb LANGUAGE sql STABLE AS 'SELECT ''[]''::jsonb';",
  );
  await install(db, "stations", "kq_warehouse_station_service");
  await db.exec(migration("prep"));
  await db.exec("ALTER TABLE kq_warehouse_input_stock ADD COLUMN issued bigint NOT NULL DEFAULT 0,ADD COLUMN remaining_units int8multirange NOT NULL DEFAULT '{}';" +
    "ALTER TABLE kq_warehouse_run_inputs ADD COLUMN held_units int8multirange NOT NULL DEFAULT '{}', ADD COLUMN seed_units int8multirange;" +
    "ALTER TABLE kq_warehouse_irrigation_programs ADD COLUMN held_units jsonb NOT NULL DEFAULT '{}';");
  for (const fn of ["kq_supply_packs", "kq_supply_count", "kq_supply_first", "kq_supply_runs"]) await install(db, "packs", fn);
  await install(db, "packClock", "kq_supply_free");
  for (const fn of ["kq_supply_run_stock", "kq_warehouse_consume_inputs", "kq_supply_hold_program"]) await install(db, "packs", fn);
  await db.exec("CREATE TRIGGER kq_supply_hold_program BEFORE INSERT OR UPDATE OF quantities ON kq_warehouse_irrigation_programs FOR EACH ROW EXECUTE FUNCTION kq_supply_hold_program();");
  await install(db, "commands", "kq_warehouse_prepare_irrigation");
  await install(db, "launch", "kq_warehouse_launch_preparations");
  await install(db, "commands", "kq_warehouse_clear_moved_programs");
  for (const fn of ["kq_player_work_day", "kq_player_work_charge"]) await install(db, "workday", fn);
  for (const fn of ["kq_warehouse_actor_cleaning_until", "kq_team_work_receipts"]) await install(db, "schedule", fn);
  if (cleaning) await installCleaning(db);
  await db.exec("CREATE TRIGGER kq_warehouse_clear_moved_programs AFTER UPDATE OF state ON kq_warehouse_layouts FOR EACH ROW EXECUTE FUNCTION kq_warehouse_clear_moved_programs();");
  await db.exec(migration("links"));
  await db.exec(migration("care"));
  if (network) await installWarehouseIrrigationFixture(db);
}

export async function installWarehouseIrrigationFixture(db) {
  const injectorTable = migration("injectors").split("ALTER FUNCTION public.rpc_kq_warehouse_preparations(uuid)")[0].replace(/^BEGIN;\s*/, "");
  await db.exec(injectorTable);
  await install(db, "retail", "kq_warehouse_retail_price");
  await db.exec(
    "ALTER TABLE kq_equipment_wallets ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();" +
    "CREATE FUNCTION kq_treasury_initialize(uuid) RETURNS void LANGUAGE sql AS 'SELECT NULL::void';" +
    "CREATE FUNCTION kq_treasury_pair(uuid,text,text,timestamptz,text,text,bigint,text DEFAULT NULL) RETURNS void LANGUAGE sql AS 'SELECT NULL::void';",
  );
  await db.exec(migration("network"));
  await db.exec(
    "CREATE FUNCTION kq_business_settle(uuid) RETURNS void LANGUAGE sql AS 'SELECT NULL::void';" +
    "CREATE FUNCTION kq_staff_snapshot(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT state FROM kq_staff_accounts WHERE user_id=$1';",
  );
  await install(db, "staff", "rpc_kq_staff_snapshot");
  for (const file of ["20261201000400_kq_irrigation_root_volume", "20261201000500_kq_irrigation_employees",
    "20261201000600_kq_irrigation_legacy_inputs", "20261201000800_kq_irrigation_line_resale",
    "20261201001000_kq_irrigation_manual_timeline", "20261202000100_kq_manual_nutrition_dosage",
    "20261202000200_kq_live_care_shelf_life", "20261209001500_kq_irrigation_queue_readout",
    "20261210052219_kq_irrigation_compatible_refill"]) {
    await db.exec(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
  }
}

export async function installManualWaterPlanFixture(db) {
  const policy = migration("clock").match(/CREATE TABLE public\.kq_game_clock_policy \([\s\S]*?\);/)?.[0];
  if (!policy) throw new Error("Missing authoritative clock policy");
  await db.exec(policy);
  for (const fn of ["rpc_kq_game_clock_cutover", "kq_retime_culture_deadline", "kq_game_elapsed_seconds", "kq_game_elapsed_deadline"])
    await install(db,"clock",fn);
  await install(db,"clockWorkday","kq_player_work_day");
  await db.exec(readFileSync("supabase/migrations/20261215102500_kq_manual_water_schedule.sql","utf8"));
}
