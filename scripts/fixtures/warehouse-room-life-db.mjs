import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { roomAllocationSql } from "./warehouse-room-allocation.mjs";

const repertoire = new URL("../../", import.meta.url);
const script = (file) => readFileSync(new URL(file, repertoire), "utf8");
const get = (name) => script("supabase/migrations/" + name + ".sql");
function exact(source, method) {
  const block = source.match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${method}\\([\\s\\S]*?\\$\\$;`))?.[0];
  if (!block) throw new Error(method);
  return block;
}
export async function makeRoomLifeDb({ irrigationRemovalGuard = false } = {}) {
  const db = new PGlite();
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE TABLE public.kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents int NOT NULL DEFAULT 100000,updated_at timestamptz NOT NULL DEFAULT now()); CREATE TABLE public.kq_warehouse_layouts(user_id uuid PRIMARY KEY, state jsonb, culture_assets jsonb);");
  // The actual posting functions use these minimal local relations. Existing
  // business settlement and opening-balance seed are outside this fixture.
  await db.exec(`CREATE TABLE public.kq_commerce_accounts(user_id uuid PRIMARY KEY,revision bigint NOT NULL DEFAULT 0);
  CREATE TABLE public.kq_treasury_journal(user_id uuid,source_key text,kind text,reference text,occurred_at timestamptz,postings jsonb,PRIMARY KEY(user_id,source_key));
  CREATE TABLE public.kq_treasury_balances(user_id uuid,account text,balance_cents bigint,PRIMARY KEY(user_id,account));
  CREATE FUNCTION public.kq_business_settle(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
  CREATE FUNCTION public.kq_treasury_initialize(uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;`);
  for (const fn of ["kq_treasury_post","kq_treasury_pair"]) await db.exec(exact(get("20260921000200_kq_treasury_accounting"),fn));
  const profiles = get("20260914000100_arena_chanvrier_profiles").match(/CREATE TABLE public\.arena_chanvrier_profiles \([\s\S]*?\n\);/)?.[0];
  if (!profiles) throw new Error("Missing chanvrier profile schema");
  await db.exec(profiles);
  await db.exec(exact(get("20261012000900_kq_warehouse_equipment_tiers"),"kq_warehouse_device"));
  await db.exec(exact(get("20261015000400_kq_warehouse_tier_balance"),"kq_warehouse_device_quality"));
  await db.exec(exact(get("20261120000300_kq_warehouse_air_service"),"kq_warehouse_air_service"));
  const old = exact(get("20261012000800_kq_warehouse_simulation_options"), "kq_warehouse_option");
  await db.exec(old.replace("public.kq_warehouse_option(", "public.kq_warehouse_option_v1("));
  const balance = exact(get("20261015000400_kq_warehouse_tier_balance"), "kq_warehouse_option");
  await db.exec(balance.replace("public.kq_warehouse_option(", "public.kq_warehouse_option_before_retail("));
  const prices = exact(get("20261121002200_kq_warehouse_retail_prices"), "kq_warehouse_retail_price");
  await db.exec(prices.replace("public.kq_warehouse_retail_price(", "public.kq_warehouse_retail_before_zone_units("));
  const current = get("20261122000400_kq_warehouse_climate_control_units");
  for (const fn of ["kq_warehouse_zone_unit", "kq_warehouse_retail_price", "kq_warehouse_option"]) await db.exec(exact(current, fn));
  const allocation = exact(get("20261213211000_kq_warehouse_room_equipment"), "kq_warehouse_room_equipment_service");
  await db.exec(allocation);
  await db.exec(roomAllocationSql(allocation));
  // Apply the same current completion code shape as the production predecessor.
  const wear = exact(get("20261030000100_kq_warehouse_condition_and_resale"),"kq_warehouse_wear_on_completion")
    .replace("IF frozen IS DISTINCT FROM current_asset THEN","IF (frozen-'zoneId'-'wearPercent') IS DISTINCT FROM (current_asset-'zoneId'-'wearPercent') THEN")
    .replace("frozen->'wearPercent'","wear_before")
    .replace(" loss INTEGER;"," loss INTEGER; wear_before jsonb;")
    .replace("current_asset:=jsonb_set(current_asset,'{wearPercent}',","wear_before:=current_asset->'wearPercent';\n   current_asset:=jsonb_set(current_asset,'{wearPercent}',");
  await db.exec(wear);
  await db.exec(`ALTER TABLE public.kq_warehouse_layouts ADD COLUMN revision int NOT NULL DEFAULT 1, ADD COLUMN updated_at timestamptz;
    CREATE TABLE public.kq_warehouse_receipts(user_id uuid,request_key uuid,request jsonb,receipt jsonb,PRIMARY KEY(user_id,request_key));
    CREATE TABLE public.kq_treasury_assets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,source_key text,cost_cents bigint,recognized_cents bigint NOT NULL DEFAULT 0,retired_at timestamptz);
    CREATE FUNCTION public.kq_treasury_refresh(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
    CREATE FUNCTION public.kq_warehouse_snapshot(u uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT to_jsonb(l) FROM public.kq_warehouse_layouts l WHERE user_id=u';`);
  await db.exec(exact(get("20261012000100_kq_warehouse_layouts"),"rpc_kq_warehouse_receipt"));
  let removeZone = exact(get("20261030000100_kq_warehouse_condition_and_resale"),"rpc_kq_warehouse_remove_zone")
    .replace("public.rpc_kq_warehouse_remove_zone(","public.kq_work_inner_warehouse_remove_zone(");
  if (irrigationRemovalGuard) {
    // Reconstruct the service-map comparison that preceded the existing
    // irrigation migration, then execute that actual migration.
    const before = "p_next_state-'zones'-'equipment'-'optionInventory' IS DISTINCT FROM p_previous_state-'zones'-'equipment'-'optionInventory'";
    const after = "p_next_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory' IS DISTINCT FROM p_previous_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'";
    if (removeZone.split(before).length !== 2) throw new Error("Missing historical removal guard");
    removeZone = removeZone.replace(before, after);
  }
  await db.exec(removeZone);
  if (irrigationRemovalGuard) await db.exec(get("20261201000900_kq_irrigation_remove_zone_legacy_links"));
  const clock = get("20261205001600_kq_culture_play_windows");
  await db.exec("CREATE TABLE public.kq_game_clock_policy (singleton boolean PRIMARY KEY,cutover_at timestamptz);");
  for (const fn of ["kq_game_elapsed_seconds","rpc_kq_game_clock_cutover","kq_retime_culture_deadline","kq_game_elapsed_deadline"]) await db.exec(exact(clock,fn));
  // The actual irrigation path is installed separately in its own fixture;
  // the lifetime fixture needs the relation shape and the snapshot splice.
  const network = get("20261201000100_kq_irrigation_network");
  const cycles = network.match(/CREATE TABLE public\.kq_warehouse_irrigation_cycles \([\s\S]*?\n\);/)?.[0];
  if (!cycles) throw new Error("Missing irrigation cycle schema");
  await db.exec(cycles);
  await db.exec(`CREATE FUNCTION public.kq_irrigation_snapshot(p_user uuid,p_plan jsonb,p_at timestamptz) RETURNS jsonb
   LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('stationId',s.id,'x',s.x,'y',s.y,'capacityLitres',60)
   FROM (SELECT NULL::text id,0 x,0 y) s $$;`);
  await db.exec(script("scripts/fixtures/sql/warehouse-room-life.sql"));
  return db;
}

export async function warehouseRepairWitness(fan = false, lighting = false) {
  const db = await makeRoomLifeDb();
  const accounts = ["9bb0785d-c60b-470c-b1eb-87a3ee66e326", "a6ca66f1-a3ea-4fc7-b34d-db74ccbbbe68"];
  const code = lighting ? "MH-TS1000" : fan ? "SJ-DF16E350" : "SIM-CLIMATE-UNIT-01";
  const instances = [{id:"fixture-climat", assetId:"life-main", code, x:0, y:3}, {id:"fixture-secours", assetId:"life-backup", code, x:8, y:8}];
  const zone = {active:false,lightingCode:"UNLIT",airCode:"SIM-AIR-01",optionCodes:["SIM-SUBSTRATE-01"]};
  const zones = lighting ? [{...zone,active:true,lightingCode:code,id:"north",name:"Zone nord",x:2,y:2,width:2,height:1}]
    : [{...zone,id:"north",name:"Zone nord",x:0,y:0,width:7,height:3},{...zone,id:"south",name:"Zone sud",x:1,y:5,width:2,height:1}];
  const plan = {floor:{columns:10,rows:10},zones,...(lighting?{}:fan?{airPlacements:instances}:{roomEquipment:instances})};
  const assets = instances.map(f => ({id:f.assetId,kind:fan||lighting?"device":"option",code,zoneId:lighting?"north":null,quantity:1,wearPercent:0,purchaseUnitCents:28_999,...(lighting?{lightMeter:1}:{})}));
  await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL DEFAULT '{}');");
  await db.exec(get("20261214063000_kq_room_life_preview"));
  await db.exec("CREATE TABLE public.room_air_test_time(t timestamptz NOT NULL);CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT t FROM public.room_air_test_time $$;");
  const installed = "2026-01-01T00:00:00Z";
  const at = new Date(Date.parse(installed) + 730 * 14_400_000).toISOString();
  await db.query("INSERT INTO public.room_air_test_time VALUES($1)",[installed]);
  for (const [i,who] of accounts.entries()) {
    await db.query("INSERT INTO auth.users VALUES($1)",[who]);
    await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[who]);
    await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey',$2)",[who,i===0?"handyperson":"merchant"]);
    await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)",[who,JSON.stringify(plan),JSON.stringify(assets)]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[who]);
    if (lighting) {
      await db.query("SELECT public.kq_light_meter_edge($1,$2)",[who,installed]);
      await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds WHERE user_id=$1 AND asset_id='life-main'",[who]);
    } else await db.query("INSERT INTO public.kq_runs(id,user_id,warehouse_zone_id,status) VALUES(gen_random_uuid(),$1,'north','active')",[who]);
  }
  await db.query("UPDATE public.room_air_test_time SET t=$1",[at]);
  async function act(account, method, value) {
    const who = accounts[account];
    if (!who) throw new Error("Invalid fictional session");
    if (method === "lightResale") {
      const result = await db.query("SELECT public.rpc_kq_light_resale_quote($1,$2,1) AS r",[who,value]);
      return result.rows[0].r;
    }
    const id = typeof value === "string" ? value : value.assetId;
    if (method === "repair") {
      const result = await db.query("SELECT public.rpc_kq_room_life_repair($1,$2,$3,$4,$5) AS r",[who,id,value.revision,value.expectedCostCents,value.requestKey]);
      return result.rows[0].r;
    }
    const result = await db.query("SELECT public.rpc_kq_room_life_read($1,$2) AS r",[who,id]);
    if(!result.rows[0]?.r) throw new Error("Unknown fictional appliance");
    return result.rows[0].r;
  }
  return { plan, act, balance:async account=>(await db.query("SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1",[accounts[account]])).rows[0].cash_cents, close: () => db.close(), receipts: async () => (await db.query("SELECT count(*)::int AS n FROM public.kq_room_life_repair_actions")).rows[0].n };
}
