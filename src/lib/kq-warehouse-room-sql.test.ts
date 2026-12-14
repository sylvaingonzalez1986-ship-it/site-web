import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { projectKqRoomEquipment } from "./kq-warehouse-room-equipment";
import type { KqWarehouseZone } from "./kanab-quest-warehouse";

const get = (name: string) => readFileSync(new URL("../../supabase/migrations/" + name + ".sql", import.meta.url), "utf8");
const extract = (script: string, method: string) => {
  const block = script.match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${method}\\([\\s\\S]*?\\$\\$;`))?.[0];
  if (!block) throw new Error(`SQL function absent: ${method}`);
  return block;
};
const dim = { columns: 10, rows: 10 };
const zone = (id: string, x: number, y: number, width: number, height: number, optionCodes?: string[]): KqWarehouseZone =>
  ({ id, name: id, x, y, width, height, active: true, lightingCode: "UNLIT", airCode: "SIM-AIR-01", optionCodes });

async function initCatalog(db: PGlite) {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
    await db.exec(extract(get("20261012000800_kq_warehouse_simulation_options"), "kq_warehouse_option")
      .replace("public.kq_warehouse_option(", "public.kq_warehouse_option_v1("));
    await db.exec(extract(get("20261015000400_kq_warehouse_tier_balance"), "kq_warehouse_option")
      .replace("public.kq_warehouse_option(", "public.kq_warehouse_option_before_retail("));
    await db.exec(extract(get("20261121002200_kq_warehouse_retail_prices"), "kq_warehouse_retail_price")
      .replace("public.kq_warehouse_retail_price(", "public.kq_warehouse_retail_before_zone_units("));
    const units = get("20261122000400_kq_warehouse_climate_control_units");
    for (const fn of ["kq_warehouse_zone_unit", "kq_warehouse_retail_price", "kq_warehouse_option"]) await db.exec(extract(units, fn));
}

it("rejoue la portée dans PostgreSQL isolé et vérifie les valeurs TypeScript pour les six appareils", async () => {
  const db = new PGlite();
  try {
    await initCatalog(db);
    await db.exec(extract(get("20261213211000_kq_warehouse_room_equipment"), "kq_warehouse_room_equipment_service"));
    await db.exec("REVOKE ALL ON FUNCTION public.kq_warehouse_room_equipment_service(jsonb) FROM PUBLIC,anon,authenticated,service_role");
    const base = { zones: [zone("nord", 0, 0, 5, 2), zone("sud", 2, 5, 3, 2), zone("ancien", 7, 7, 2, 2, ["SIM-CLIMATE-01"])], floor: dim };
    const call = (state: object) => db.query<{ service: Record<string, {areaM2:number; climateM2:number; controlM2:number; yieldCellPoints:number; qualityCellPoints:number; cycleCostCents:number}> }>(
      "SELECT public.kq_warehouse_room_equipment_service($1::jsonb) service", [JSON.stringify(state)]);
    for (const withWall of [false, true]) {
      const partitions = withWall ? [{ id: "mur", axis: "x" as const, x: 0, y: 4, length: 10 }] : [];
      for (const family of ["CLIMATE", "CONTROL"]) for (const index of ["01", "02", "03"]) {
        for (const y of [2, 3, 7]) {
          const roomEquipment = [
            { id: "a", code: `SIM-${family}-UNIT-${index}`, x: 3, y },
            { id: "b", code: "SIM-CLIMATE-UNIT-01", x: 6, y: 3 },
            { id: "c", code: "SIM-CONTROL-UNIT-02", x: 8, y: 2 },
          ];
          const state = { ...base, partitions, roomEquipment };
          const expected = projectKqRoomEquipment(state, dim, roomEquipment).zones;
          const { rows } = await call(state);
          for (const [id, { areaM2, yieldCellPoints, qualityCellPoints, ...rest }] of Object.entries(rows[0].service)) {
            expect({ areaM2, ...rest, yieldBonusPercent: yieldCellPoints / areaM2, qualityPoints: qualityCellPoints / areaM2 }).toEqual(expected[id]);
          }
        }
      }
    }
    await expect(call({ ...base, roomEquipment: [{ id: "a", x: 0, y: 0, code: "SIM-CLIMATE-UNIT-01" }] })).rejects.toThrow("warehouse_room_equipment_invalid");
    await expect(call({ ...base, roomEquipment: [{ id: "a", x: 3, y: 2, code: "SIM-CLIMATE-01" }] })).rejects.toThrow("warehouse_room_equipment_invalid");
    const grant = await db.query("SELECT has_function_privilege('service_role','kq_warehouse_room_equipment_service(jsonb)','EXECUTE') AS has_grant");
    expect(grant.rows).toEqual([{ has_grant: false }]);
  } finally { await db.close(); }
}, 30_000);

import { createKqWarehouseEmpty, createKqWarehouseStarter, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";

async function installSaveProjectionFixture(db: PGlite) {
  await initCatalog(db);
  const old = get("20261012000800_kq_warehouse_simulation_options");
  const unit = get("20261122000400_kq_warehouse_climate_control_units");
  await db.exec(extract(unit,"kq_warehouse_option_quantity"));
  await db.exec(extract(unit,"kq_warehouse_option_purchase"));
  const funded = extract(old, "kq_warehouse_options_projection").replace(
    "public.kq_warehouse_options_projection(p_state JSONB)", "public.kq_warehouse_funded_options(p_state JSONB, whole_units boolean)")
    .replace("jsonb_array_length(inventory)>24","jsonb_array_length(inventory)>(CASE WHEN whole_units THEN 30 ELSE 24 END)")
    .replaceAll("public.kq_warehouse_option(code)","CASE WHEN whole_units THEN public.kq_warehouse_option(code) ELSE public.kq_warehouse_option_v1(code) END")
    .replace("COALESCE((demand->>code)::INTEGER,0)+area","COALESCE((demand->>code)::INTEGER,0)+public.kq_warehouse_option_quantity(area,option)");
  await db.exec(funded);
  const legacyDevice=extract(get("20261012000900_kq_warehouse_equipment_tiers"),"kq_warehouse_device");
  await db.exec(legacyDevice.replace("public.kq_warehouse_device(", "public.kq_warehouse_device_before_retail("));
  await db.exec(extract(get("20261121002200_kq_warehouse_retail_prices"),"kq_warehouse_device"));
  await db.exec(extract(get("20261015000400_kq_warehouse_tier_balance"),"kq_warehouse_device_quality"));
  await db.exec(extract(get("20261015000400_kq_warehouse_tier_balance"),"kq_warehouse_options_projection")
    .replace("public.kq_warehouse_options_projection_v1(p_state)", "public.kq_warehouse_funded_options(p_state,true)"));
  await db.exec(extract(get("20261120000600_kq_warehouse_service_stations"),"kq_warehouse_station_metrics"));
  for (const [file, method] of [
    ["20261120000300_kq_warehouse_air_service","kq_air_patch"],
    ["20261120000600_kq_warehouse_service_stations","kq_station_patch"],
    ["20261121001020_kq_warehouse_preparations_runs","kq_preparation_patch"],
    ["20261201000300_kq_irrigation_launch_balance","kq_irrigation_balance_patch"],
  ]) {
    const source = get(file);
    const helper = source.match(new RegExp(`CREATE FUNCTION pg_temp\\.${method}\\([\\s\\S]*?\\$\\$;`))?.[0];
    if (!helper) throw new Error(method);
    await db.exec(helper);
    const patches = source.split(/(?=^SELECT pg_temp\.|^DO \$\$|^COMMIT;)/m);
    for (const patch of patches.filter(p => p.startsWith(`SELECT pg_temp.${method}('public.kq_warehouse_options_projection(jsonb)',`))) {
      // Only execute the selected projection patch, not subsequent DDL.
      const last = patch.lastIndexOf(");");
      if (last < 0) throw new Error(patch.slice(0,100));
      await db.exec(patch.slice(0,last+2).trim());
    }
  }
  await db.exec("CREATE TABLE public.kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);");
  await db.exec(extract(get("20261208000500_kq_tco_floor_placement"),"kq_tco_position_free"));
  await db.exec(extract(get("20261111000200_kq_production_equipment"),"kq_staff_production_layout_guard"));
  await db.exec(extract(get("20261030000100_kq_warehouse_condition_and_resale"), "kq_warehouse_validate_assets"));
  const airConditionPatch=get("20261120000300_kq_warehouse_air_service").match(/SELECT pg_temp\.kq_air_patch\('public\.kq_warehouse_validate_assets\(jsonb,jsonb\)'[\s\S]*?\$patch\$\);/)?.[0];
  if (!airConditionPatch) throw new Error("Missing spatial-air asset validation");
  await db.exec(airConditionPatch);
  return db.exec(get("20261213211000_kq_warehouse_room_equipment"));
}
it("branche la migration de sauvegarde sur ses fonctions de référence et préserve le cycle lancé", async () => {
  const db = new PGlite();
  try {
    await installSaveProjectionFixture(db);
    const empty = createKqWarehouseEmpty();
    const device = { id:"m", code:"SIM-CLIMATE-UNIT-01", x:1, y:0 };
    const plan = createKqWarehouseStarter(true);
    const bought = getKqWarehouseQuote({ ...plan, roomEquipment:[device] },plan);
    const uid = "11111111-1111-4111-8111-111111111111";
    await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[uid, JSON.stringify(plan)]);
    const update = (s:object) => db.query<{ state: typeof bought.nextState }>(
      "UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1 RETURNING state",[uid,JSON.stringify(s)]);
    const updated = (await update({ ...bought.nextState, roomEquipmentService: {} })).rows[0].state;
    expect(updated.roomEquipmentService).toEqual(bought.nextState.roomEquipmentService);
    await expect(update({ ...updated, roomEquipment: [{...device,x:0}] })).rejects.toThrow("warehouse_room_equipment_invalid");
    const projected = await db.query<{ projected: {estimatedHarvestGrams:number;consumablesCostCents:number} }>(
      "SELECT public.kq_warehouse_options_projection(state || '{\"preparationVersion\":2}'::jsonb) projected FROM kq_warehouse_layouts");
    const planted = getKqWarehouseRunSnapshot(updated,1,"starter",2,2,2,undefined,2);
    expect(projected.rows[0].projected).toMatchObject({estimatedHarvestGrams:planted.estimatedHarvestGrams,consumablesCostCents:planted.consumablesCostCents});
    await expect(db.query("SELECT public.kq_warehouse_funded_options($1,true)",[JSON.stringify({ ...updated, optionInventory:[] })])).rejects.toThrow("warehouse_options_missing");
    const price = await db.query("SELECT public.kq_warehouse_option_purchase($1,0,1,$2) charge",[device.code, JSON.stringify(updated)]);
    expect(Number((price.rows[0] as {charge:unknown}).charge)).toBe(bought.totalCostCents);
    await expect(db.query("SELECT public.kq_warehouse_option_purchase($1,0,2,$2)",[device.code, JSON.stringify(updated)])).rejects.toThrow("warehouse_options_invalid");
    const owned = { id:"unite-usagee", code:device.code, kind:"option", quantity:1, wearPercent:42, purchaseUnitCents:28999, zoneId:null };
    const placementWithAsset = { ...updated, roomEquipment:[{...device, assetId:owned.id}] };
    await db.query("SELECT public.kq_warehouse_room_check_assets($1,$2)",[JSON.stringify(placementWithAsset),JSON.stringify([owned])]);
    await expect(db.query("SELECT public.kq_warehouse_room_check_assets($1,$2)",[JSON.stringify({ ...updated,
      roomEquipment:[{...device,assetId:owned.id},{...device,x:2,id:"double",assetId:owned.id}] }),JSON.stringify([owned])])).rejects.toThrow("warehouse_room_equipment_asset_invalid");
    const tco = await db.query("SELECT public.kq_tco_position_free($1,1,0) available",[JSON.stringify(updated)]);
    expect(tco.rows).toEqual([{ available:false }]);
    const moved = (await update(getKqWarehouseQuote({ ...updated, roomEquipment:[{...device,x:7,y:7}] },updated).nextState)).rows[0].state;
    expect(getKqWarehouseRunSnapshot(moved,2,"starter").estimatedHarvestGrams).toBe(getKqWarehouseRunSnapshot(plan,0,"starter").estimatedHarvestGrams);
    expect(planted.sourceState.roomEquipment).toEqual([device]);
    const legacy = await db.query("SELECT public.kq_warehouse_room_equipment_service($1) service",[JSON.stringify(empty)]);
    expect(legacy.rows).toEqual([{ service:{} }]);
  } finally { await db.close(); }
}, 30_000);

import { bindKqIrrigationAssets, isolateKqRoomEquipmentAssets, reconcileKqWarehouseCondition } from "./kanab-quest-warehouse-condition";

it.each(["climat", "éclairage", "irrigation"])("individualise deux unités d’une facture (%s) et ne débite qu’une fois", async (kind) => {
  const db = new PGlite();
  try {
    await installSaveProjectionFixture(db);
    const layout = get("20261012000100_kq_warehouse_layouts");
    const condition = get("20261030000100_kq_warehouse_condition_and_resale");
    await db.exec(`
      ALTER TABLE kq_warehouse_layouts ADD revision integer, ADD culture_assets jsonb, ADD migration_credit_cents integer DEFAULT 0, ADD updated_at timestamptz;
      CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents integer,updated_at timestamptz);
      CREATE TABLE kq_warehouse_receipts(user_id uuid,request_key uuid,request jsonb,receipt jsonb,PRIMARY KEY(user_id,request_key));
      CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY,revision integer);
      CREATE TABLE kq_runs(user_id uuid,status text,warehouse_zone_id text);
      CREATE FUNCTION kq_warehouse_snapshot(u uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT to_jsonb(l) FROM kq_warehouse_layouts l WHERE user_id=u';
      CREATE FUNCTION kq_business_settle(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
      CREATE FUNCTION kq_treasury_initialize(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
      CREATE FUNCTION kq_treasury_add_asset(uuid,text,text,text,bigint,timestamptz,integer,text) RETURNS void LANGUAGE sql AS 'SELECT';
    `);
    await db.exec(extract(layout,"rpc_kq_warehouse_receipt"));
    await db.exec(extract(layout,"rpc_kq_warehouse_save").replace("public.rpc_kq_warehouse_save(","public.kq_warehouse_save_before_condition("));
    await db.exec(extract(condition,"rpc_kq_warehouse_save_condition").replace("->>'equipmentCentsPerM2'", "->>'unitPriceCents'"));
    const uid = "11111111-1111-4111-8111-111111111111";
    const key = "22222222-2222-4222-8222-222222222222";
    const state = createKqWarehouseEmpty();
    const assets = {version:1 as const,assets:[]};
    const light = kind === "éclairage";
    const pump = kind === "irrigation";
    const quote = getKqWarehouseQuote(light ? { ...state, zones: [
      { ...zone("bench", 1, 1, 2, 1, []), lightingCode:"MH-TS1000" },
    ] } : pump ? { ...state, stationPlacements:[
      {id:"pump-a",code:"SIM-WATER-03",x:2,y:2,zoneIds:[]}, {id:"pump-b",code:"SIM-WATER-03",x:4,y:3,zoneIds:[]},
    ] } : { ...state, roomEquipment:[
      {id:"meaco-a",code:"SIM-CLIMATE-UNIT-01",x:2,y:2}, {id:"meaco-b",code:"SIM-CLIMATE-UNIT-01",x:4,y:3},
    ] },state);
    const batch = reconcileKqWarehouseCondition(state,quote.nextState,assets,{requestKey:key,fundedFraction:1});
    expect(batch.assets).toHaveLength(1);
    expect(batch.assets[0].quantity).toBe(2);
    let conditionAfter;
    if (light) {
      conditionAfter = reconcileKqWarehouseCondition(state,quote.nextState,assets,{requestKey:key,fundedFraction:1,individualLighting:true});
      expect(conditionAfter.assets.every(a=>a.zoneId==="bench")).toBe(true);
    } else if (pump) {
      conditionAfter = reconcileKqWarehouseCondition(state,quote.nextState,assets,{requestKey:key,fundedFraction:1,individualIrrigation:true});
      quote.nextState.stationPlacements = bindKqIrrigationAssets(quote.nextState.stationPlacements!,[],conditionAfter);
      expect(new Set(quote.nextState.stationPlacements.map(item => item.assetId)).size).toBe(2);
    } else {
      const isolated = isolateKqRoomEquipmentAssets(quote.nextState.roomEquipment!,batch);
      quote.nextState.roomEquipment = isolated.placements;
      conditionAfter = isolated.condition;
      expect(new Set(isolated.placements.map(item => item.assetId)).size).toBe(2);
    }
    expect(new Set(conditionAfter.assets.map(a=>a.id)).size).toBe(2);
    expect(conditionAfter.assets.map(a=>[a.quantity,a.purchaseUnitCents,a.sourceAssetKey])).toEqual(
      Array.from({length:2},()=>[1,batch.assets[0].purchaseUnitCents,"warehouse:"+key]));
    await db.query("INSERT INTO kq_warehouse_layouts(user_id,state,revision,culture_assets) VALUES($1,$2,1,'[]')",[uid,JSON.stringify(state)]);
    await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,900000)",[uid]);
    const call = (request = {expectedCostCents:quote.totalCostCents}) => db.query<{outcome: { receipt: {replayed:boolean}; state:typeof quote.nextState }}>(
      "SELECT rpc_kq_warehouse_save_condition($1,$2,$3,1,$4,$5,$6,$7,$8) outcome",
      [uid,key,JSON.stringify(request),JSON.stringify(state),JSON.stringify(quote.nextState),quote.totalCostCents,"[]",JSON.stringify(conditionAfter.assets)]);
    const first = (await call()).rows[0].outcome;
    expect(first.receipt.replayed).toBe(false);
    expect((await call()).rows[0].outcome.receipt.replayed).toBe(true);
    await expect(call({expectedCostCents:0})).rejects.toThrow("warehouse_request_mismatch");
    expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets")).rows).toEqual([{cash_cents:900000-quote.totalCostCents}]);
    expect(first.state.zones).toEqual(quote.nextState.zones);
    expect((await db.query("SELECT culture_assets FROM kq_warehouse_layouts")).rows).toEqual([{culture_assets:conditionAfter.assets}]);
    expect(first.state.roomEquipment).toEqual(quote.nextState.roomEquipment);
    expect(first.state.stationPlacements).toEqual(quote.nextState.stationPlacements);
    expect((await db.query("SELECT count(*)::int AS receipts FROM kq_warehouse_receipts")).rows).toEqual([{receipts:1}]);
  } finally { await db.close(); }
},30_000);
