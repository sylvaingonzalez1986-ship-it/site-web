import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projectKqDryingClimate } from "../kanab-quest-drying-climate";
import { KQ_DRYER_APPLIANCES } from "../kq-dryer-appliances";
import { getKqDryerHeatCoveragePermille } from "../kq-dryer-heat";
import { projectKqDryerAir } from "../kq-dryer-airflow";
import type { KqWarehouseState } from "../kanab-quest-warehouse";
import type { KqFrozenDryingMethod } from "../kq-drying-method";

const migration = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
const definition = (file: string, name: string) => {
  const sql = migration(file);
  const a = sql.search(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\(`));
  return sql.slice(a, sql.indexOf("$$;", sql.indexOf("AS $$", a)) + 3);
};
const climateFile = "20261208001400_kq_drying_climate";
const owner = "10000000-0000-4000-8000-000000000001";
const clock = "2026-12-09T08:00:00Z";
const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
type Cycle = { dryingReadyAt: string; dryingMethod?: KqFrozenDryingMethod };

describe("server-owned postharvest methods", () => {
  it("reserves each support, freezes the timetable and never trims fresh lots twice", async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
        CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid,campaign_id uuid,state jsonb,status text);
        CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
        CREATE TABLE kq_flowers(id uuid PRIMARY KEY,owner_id uuid,run_id uuid,status text);
        CREATE TABLE kq_storage_lots(flower_id uuid PRIMARY KEY,original_units integer);
        CREATE TABLE kq_staff_trim_lots(flower_id uuid PRIMARY KEY,user_id uuid,total_grams numeric,completed_grams numeric,
          completed_work numeric,mode text,completed_at timestamptz);
        CREATE FUNCTION public.kq_warehouse_device(code text) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
          SELECT jsonb_build_object('kind','drying','priceCents',4490,'zoneLayout',jsonb_build_object('unitsPerM2',1,'capacityGramsPerUnit',
            CASE code WHEN 'SJ-DRYIT90' THEN 1000 WHEN 'SIM-DRYING-02' THEN 2500 WHEN 'SIM-DRYING-03' THEN 6000 ELSE 0 END))
        $$;
        CREATE FUNCTION public.kq_staff_production_reservation(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT null::jsonb';
        CREATE FUNCTION public.kq_drying_requires_transfer(jsonb) RETURNS boolean LANGUAGE sql AS 'SELECT true';
        CREATE FUNCTION public.kq_storage_harvest_units(p_flower uuid) RETURNS integer LANGUAGE sql AS $$
          SELECT ((r.state->>'harvestGrams')::numeric*10)::int FROM kq_flowers f JOIN kq_runs r ON r.id=f.run_id WHERE f.id=p_flower
        $$;
      `);
      await db.exec(definition("20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_drying_capacity_grams"));
      await db.exec(migration(climateFile).split("-- Carry the frozen quality adjustment")[0] + "COMMIT;");
      await db.exec(migration("20261208001500_kq_drying_load"));
      await db.exec(definition("20261108000100_kq_shared_trim", "kq_staff_trim_after_harvest"));
      await db.exec("CREATE TRIGGER kq_trim_receipt AFTER INSERT ON public.kq_flowers FOR EACH ROW EXECUTE FUNCTION public.kq_staff_trim_after_harvest()");
      await db.exec(migration("20261209000700_kq_manual_drying_methods"));
      const layout = { postHarvestLayout: 1, floor: {}, dryingClimate: { heat: false, dehumidify: false, airflow: true },
        serviceZones: [{ kind: "drying", deviceCode: "SJ-DRYIT90", width: 1, height: 1 }, { kind: "drying", deviceCode: "SIM-DRYING-02", width: 1, height: 1 }] };
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)", [owner, layout]);
      const start = async (n: number, grams: number, method?: string, player = owner) => {
        const old = { stageIndex: 4, phase: "resolved", warehouse: { estimatedHarvestGrams: grams }, cultureCycle: { spedUpAt: clock } };
        await db.query("INSERT INTO kq_runs VALUES($1,$2,null,$3,'active')", [id(n), player, old]);
        return (await db.query<{ state: { cultureCycle: Cycle; requestedDryingMethod?: unknown } }>(
          "UPDATE kq_runs SET state=$2 WHERE id=$1 RETURNING state", [id(n), { ...old, stageIndex: 5, phase: "prepare", requestedDryingMethod: method,
            cultureCycle: { spedUpAt: clock, harvestedAt: clock, dryingReadyAt: "2026-12-09T10:00:00Z" } }]
        )).rows[0].state;
      };
      const net = await start(10, 250, "net-dry-trim"), rack = await start(11, 250, "rack-wet-trim");
      expect(net.requestedDryingMethod).toBeUndefined();
      expect(net.cultureCycle.dryingMethod).toMatchObject({ preparationMinutes: 0, dryingMinutes: 420, aromaLoss: 2, reservedGrams: 250 });
      expect(rack.cultureCycle.dryingMethod).toMatchObject({ preparationMinutes: 30, dryingMinutes: 300, aromaLoss: 6, reservedGrams: 250 });
      expect(net.cultureCycle.dryingReadyAt).toBe("2026-12-09T10:20:00.000Z");
      expect(rack.cultureCycle.dryingReadyAt).toBe("2026-12-09T09:50:00.000Z");
      await expect(start(12, 751, "net-dry-trim")).rejects.toThrow("kq_drying_method_no_space");
      await expect(start(13, 250, "invalid")).rejects.toThrow("kq_drying_method_unavailable");
      await expect(db.query("UPDATE kq_warehouse_layouts SET state=state#-'{serviceZones,0}' WHERE user_id=$1", [owner]))
        .rejects.toThrow("kq_drying_method_support_busy");
      await db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{dryingClimate,heat}','true') WHERE user_id=$1", [owner]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingMethod}' WHERE id=$1", [id(10)]);
      expect((await db.query("SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE id=$1", [id(10)])).rows[0]).toEqual({ cycle: net.cultureCycle });
      const legacy = await start(14, 250);
      expect(legacy.cultureCycle.dryingMethod).toBeUndefined();
      for (const n of [10,11,14]) {
        await db.query("UPDATE kq_runs SET status='completed', state=state||'{\"phase\":\"complete\",\"harvestGrams\":250}' WHERE id=$1", [id(n)]);
        await db.query("INSERT INTO kq_flowers VALUES($1,$2,$3,'available')", [id(n+20), owner, id(n)]);
      }
      const result = await db.query("SELECT completed_grams::int AS grams,completed_at IS NOT NULL AS ready FROM kq_staff_trim_lots ORDER BY flower_id");
      expect(result.rows).toEqual([{ grams: 0, ready: false }, { grams: 250, ready: true }, { grams: 0, ready: false }]);

      await db.exec(definition("20261205001600_kq_culture_play_windows", "kq_retime_culture_deadline"));
      await db.exec(definition("20261205001600_kq_culture_play_windows", "kq_game_elapsed_deadline"));
      await db.exec(definition("20261209000600_kq_shared_postharvest_routes", "kq_freeze_campaign_drying"));
      await db.exec(`
        CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$;
        CREATE TRIGGER kq_freeze_campaign_drying BEFORE UPDATE OF state ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_campaign_drying();
        CREATE FUNCTION public.kq_drying_transfer_ready_at(jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT null::text';
      `);
      await db.exec(definition("20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_catalog_projection"));
      await db.exec(definition("20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_validate_catalog_change"));
      await db.exec(migration("20261209000800_kq_dryer_appliances"));
      await db.exec(migration("20261209000900_kq_dryer_extraction"));
      for (const device of KQ_DRYER_APPLIANCES) {
        expect((await db.query("SELECT public.kq_dryer_appliance($1) AS item", [device.code])).rows[0]).toEqual({ item: device });
      }
      const code = "KQ-DRY-FAN";
      const shelf = {id:"rack",kind:"drying",deviceCode:"SJ-DRYIT90",width:1,height:1};
      const rackSupport = {id:"claie",kind:"drying",deviceCode:"SIM-DRYING-02",width:1,height:1};
      const current = { ...layout, zones: [], serviceZones: [shelf,rackSupport], preparedAreaM2: 2,
        equipment: [{ code:"SJ-DRYIT90",quantity:1 },{ code:"SIM-DRYING-02",quantity:1 }] };
      const planned = { ...current, dryingApplianceLayout: 1, preparedAreaM2: 3,
        dryingClimate: { heat:true,dehumidify:true,airflow:true },
        serviceZones: [shelf,rackSupport,{id:"fan",kind:"drying",deviceCode:code,width:1,height:1}],
        equipment:[...current.equipment,{code,quantity:1}] };
      await expect(db.query("SELECT public.kq_warehouse_validate_catalog_change($1,$2,0)", [current, planned])).rejects.toThrow("warehouse_price_changed");
      await db.query("SELECT public.kq_warehouse_validate_catalog_change($1,$2,16589)", [current, planned]);
      await expect(db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [owner,{...planned,equipment:current.equipment}]))
        .rejects.toThrow("kq_dryer_appliance_plan_invalid");
      await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [owner,planned]);
      const load = {estimatedDryGrams:250,capacityGrams:1000,roomM3:250};
      const predicted = projectKqDryingClimate(planned.dryingClimate,load,[code]);
      expect((await db.query("SELECT public.kq_drying_room_projection($1,250,1000,250) AS batch", [planned])).rows[0])
        .toEqual({ batch: predicted });
      const next = await start(15, 250, "net-dry-trim");
      expect(next.cultureCycle.dryingMethod).toMatchObject({ activeWh: 140, dryingMinutes: 420 });
      expect((await db.query("SELECT public.kq_drying_transfer_ready_at(state) AS deadline FROM kq_runs WHERE id=$1", [id(15)])).rows[0])
        .toEqual({ deadline: next.cultureCycle.dryingReadyAt });
      const member = id(52), campaign = id(53);
      await db.query("INSERT INTO kq_runs VALUES($1,$2,$3,$4,'active')", [member, owner, campaign,
        {phase:"resolved",stageIndex:5,campaign:{id:campaign}}]);
      const campaignLot = await db.query("UPDATE kq_runs SET state=state||'{\"phase\":\"complete\",\"harvestGrams\":250}',status='completed' WHERE id=$1 RETURNING state->'campaignDrying' AS drying", [member]);
      expect(campaignLot.rows[0]).toMatchObject({drying:{climate:{version:3,appliances:[code],wattHours:120}}});
      await expect(db.query("UPDATE public.kq_warehouse_layouts SET state=state-'dryingApplianceLayout' WHERE user_id=$1", [owner]))
        .rejects.toThrow("kq_dryer_appliance_plan_invalid");
      const extractCode = "KQ-DRY-EXTRACT";
      const extracting = { ...planned, dryingClimate: { heat:false,dehumidify:false,airflow:true,exhaust:true },
        serviceZones: [...planned.serviceZones,{id:"extract",kind:"drying",deviceCode:extractCode,width:1,height:1}],
        equipment:[...planned.equipment,{code:extractCode,quantity:1}],
      };
      await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [owner,extracting]);
      const withExtraction = projectKqDryingClimate(extracting.dryingClimate,
        { estimatedDryGrams:850,capacityGrams:1000,roomM3:250 }, [extractCode,code]);
      expect((await db.query("SELECT public.kq_drying_room_projection($1,850,1000,250) AS batch", [extracting])).rows[0])
        .toEqual({ batch: withExtraction });
      expect(withExtraction).toMatchObject({ version:4, exhaust:true, baseMinutes:405, wattHours:540, qualityDeltaCenti:-15 });
      const newNet = await start(16, 200, "net-dry-trim");
      expect(newNet.cultureCycle.dryingMethod).toMatchObject({ activeWh:560, dryingMinutes:420 });
      expect((await db.query("SELECT public.kq_drying_transfer_ready_at(state) AS deadline FROM kq_runs WHERE id=$1", [id(16)])).rows[0])
        .toEqual({ deadline: newNet.cultureCycle.dryingReadyAt });
      await expect(db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{dryingClimate,exhaust}','42') WHERE user_id=$1", [owner]))
        .rejects.toThrow("warehouse_drying_climate_invalid");
      await db.exec(migration("20261209001000_kq_dryer_spatial_airflow"));
      const distant = { ...planned, dryingClimate:{heat:false,dehumidify:false,airflow:true},
        serviceZones: [{id:"test-net",kind:"drying",deviceCode:"SJ-DRYIT90",width:2,height:1,x:2,y:2},
          {id:"test-fan",kind:"drying",deviceCode:code,width:1,height:1,x:7,y:9}],
        equipment:[{code:"SJ-DRYIT90",quantity:2},{code,quantity:1}],
      };
      const near = { ...distant, serviceZones:distant.serviceZones.map(z=>z.id==="test-fan"?{...z,x:1,y:2}:z) };
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2),($3,$4)", [id(61),distant,id(62),near]);
      const badLot = await start(63, 1750, "net-dry-trim", id(61));
      const goodLot = await start(64, 1750, "net-dry-trim", id(62));
      expect(badLot.cultureCycle).toMatchObject({dryingAir:{cells:2,stillCells:2,spoilagePermille:200}});
      expect(goodLot.cultureCycle).toMatchObject({dryingAir:{cells:2,stillCells:0,spoilagePermille:0}});
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [id(61),near]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingAir}' WHERE id=$1", [id(63)]);
      expect((await db.query("SELECT state#>'{cultureCycle,dryingAir,spoilagePermille}' AS rate FROM kq_runs WHERE id=$1", [id(63)])).rows[0]).toEqual({rate:200});
      const finish = async (run:number,grams:number,spoiled:number) => db.query(
        "UPDATE kq_runs SET state=jsonb_set(state||jsonb_build_object('phase','complete','harvestGrams',$2::numeric),'{cultureCycle,spoiledDryGrams}',to_jsonb($3::numeric)) WHERE id=$1",
        [id(run),grams,spoiled]);
      await expect(finish(63,1750,0)).rejects.toThrow("kq_dryer_spoilage_invalid");
      await finish(63,1400,350);
      await finish(64,1750,0);
      const losses = await db.query("SELECT state->'harvestGrams' AS mass,state#>'{cultureCycle,spoiledDryGrams}' AS lost FROM kq_runs WHERE id IN ($1,$2) ORDER BY id", [id(63),id(64)]);
      expect(losses.rows).toEqual([{mass:1400,lost:350},{mass:1750,lost:0}]);
      const geometry = "20261208001300_kq_detached_post_harvest_geometry";
      await db.exec(definition(geometry,"kq_warehouse_validate_floor"));
      await db.exec(definition(geometry,"kq_warehouse_guard_floor"));
      await db.exec(migration("20261209001100_kq_dryer_extension"));
      const initial = { ...near, floor:{columns:10,rows:10}, zones:[] };
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [id(61),initial]);
      await db.exec("CREATE TRIGGER kq_warehouse_floor_guard BEFORE INSERT OR UPDATE ON kq_warehouse_layouts FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_guard_floor()");
      const extension = { ...initial, dryerBays:1, serviceZones:initial.serviceZones.map(z=>z.id==="test-fan"?{...z,x:11}:z) };
      const catalog = (before:unknown,after:unknown,cents:number) =>
        db.query("SELECT public.kq_warehouse_validate_catalog_change($1,$2,$3)", [before,after,cents]);
      const geometryCheck = (state:unknown) => db.query("SELECT public.kq_warehouse_validate_floor($1)",[state]);
      await expect(catalog(initial,extension,0)).rejects.toThrow("warehouse_price_changed");
      await catalog(initial,extension,240000);
      await expect(catalog(initial,{...extension,dryerBays:2},480000)).rejects.toThrow("warehouse_floor_changed");
      await expect(catalog(extension,initial,0)).rejects.toThrow("warehouse_floor_changed");
      await catalog(extension,extension,0);
      await geometryCheck(extension);
      await expect(geometryCheck({...extension,dryerBays:6})).rejects.toThrow("warehouse_floor_invalid");
      await expect(geometryCheck({...extension,zones:[{...extension.serviceZones[1],id:"crop-in-new-strip"}]})).rejects.toThrow("warehouse_floor_invalid");
      await expect(geometryCheck({...extension,serviceZones:[{...extension.serviceZones[1],kind:"storage"}]})).rejects.toThrow("warehouse_floor_invalid");
      await expect(db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[id(66),extension])).rejects.toThrow("warehouse_floor_changed");
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [id(61),extension]);
      const expandedLot = await start(65,250,"net-dry-trim",id(61));
      expect(expandedLot.cultureCycle).toMatchObject({dryingClimate:{load:{roomM3:300}}});
      expect((await db.query("SELECT state#>'{cultureCycle,dryingAir,spoilagePermille}' AS rate FROM kq_runs WHERE id=$1", [id(63)])).rows[0]).toEqual({rate:200});
      await db.exec(migration("20261209001200_kq_dryer_thermostat"));
      const warmLayout = (temperatureC:number) => ({...initial,
        dryingClimate:{heat:true,dehumidify:false,airflow:true,temperatureC},
        serviceZones:[...initial.serviceZones,{id:"heat",kind:"drying",deviceCode:"KQ-DRY-HEAT-TUBE",x:4,y:4,width:1,height:1}],
        equipment:[...initial.equipment,{code:"KQ-DRY-HEAT-TUBE",quantity:1}],
      });
      const mild=warmLayout(18), warm=warmLayout(24);
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2),($3,$4)", [id(67),mild,id(68),warm]);
      for (const [plan, temperature] of [[mild,18],[warm,24]] as const) {
        const load={estimatedDryGrams:250,capacityGrams:2000,roomM3:250};
        const { rows:[row] }=await db.query("SELECT public.kq_drying_room_projection($1,250,2000,250) AS climate",[plan]);
        expect(row).toEqual({climate:projectKqDryingClimate(plan.dryingClimate,load,[code,"KQ-DRY-HEAT-TUBE"])});
        expect(row).toMatchObject({climate:{version:5,temperatureC:temperature}});
      }
      await expect(db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [id(67),warmLayout(99)]))
        .rejects.toThrow("warehouse_drying_climate_invalid");
      const slowLot = await start(69,250,"net-dry-trim",id(67));
      const fastLot = await start(70,250,"net-dry-trim",id(68));
      expect(slowLot.cultureCycle.dryingMethod).toMatchObject({dryingMinutes:3900,aromaLoss:2});
      expect(fastLot.cultureCycle.dryingMethod).toMatchObject({dryingMinutes:2460,aromaLoss:14});
      expect(Date.parse(slowLot.cultureCycle.dryingReadyAt)-Date.parse(fastLot.cultureCycle.dryingReadyAt)).toBe(8*3600000);
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[id(68),mild]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingMethod}' WHERE id=$1",[id(70)]);
      expect((await db.query("SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE id=$1",[id(70)])).rows[0]).toEqual({cycle:fastLot.cultureCycle});
      await db.exec(migration("20261209001300_kq_dryer_humidity_curve"));
      const wet = { ...initial, serviceZones: distant.serviceZones, dryingClimate: { ...initial.dryingClimate, temperatureC:18 } };
      const protectedRoom = { ...wet, dryingClimate: { ...wet.dryingClimate, dehumidify:true },
        serviceZones: [...wet.serviceZones,{id:"dehu",kind:"drying",deviceCode:"KQ-DRY-DEHU",x:1,y:1,width:1,height:1}],
        equipment:[...wet.equipment,{code:"KQ-DRY-DEHU",quantity:1}],
      };
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2),($3,$4)",[id(71),wet,id(72),protectedRoom]);
      const wetLot=await start(73,1750,"net-dry-trim",id(71));
      const protectedLot=await start(74,1750,"net-dry-trim",id(72));
      const snapshot=(run:Awaited<ReturnType<typeof start>>) => (run.cultureCycle as Cycle & {dryingAir:unknown}).dryingAir;
      expect(snapshot(wetLot)).toMatchObject({version:2,humidity:{peak:92,end:66},spoilagePermille:200});
      expect(snapshot(protectedLot)).toMatchObject({version:2,humidity:{peak:80,end:57},spoilagePermille:148});
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[id(71),protectedRoom]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingAir}' WHERE id=$1",[id(73)]);
      expect((await db.query("SELECT state#>'{cultureCycle,dryingAir}' AS air FROM kq_runs WHERE id=$1",[id(73)])).rows[0]).toEqual({air:snapshot(wetLot)});
      await expect(finish(74,1750,0)).rejects.toThrow("kq_dryer_spoilage_invalid");
      await finish(74,1491,259);
      expect((await db.query("SELECT state#>'{cultureCycle,dryingAir,version}' AS version FROM kq_runs WHERE id=$1",[id(63)])).rows[0]).toEqual({version:1});
      await db.exec(migration("20261209001400_kq_dryer_local_heat"));
      await db.exec(migration("20261209183000_kq_dryer_heat_humidity"));
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[id(80),protectedRoom]);
      const stillLot=await start(79,1750,"net-dry-trim",id(80));
      expect(snapshot(stillLot)).toMatchObject({version:3,heatAromaLoss:0,humidity:{peak:80,end:65},
        ambientHumidity:{peak:80,end:57},spoilagePermille:180});
      expect(snapshot(stillLot)).toEqual(projectKqDryerAir(protectedRoom as unknown as KqWarehouseState,"net-dry-trim",1750));
      const distantHeater = {...warm,serviceZones:warm.serviceZones.map(z=>z.id==="heat"?{...z,x:8,y:8}:z)};
      const nearbyHeater = {...warm,serviceZones:warm.serviceZones.map(z=>z.id==="heat"?{...z,x:2,y:3}:z)};
      for (const [plan, coverage] of [[distantHeater,0],[nearbyHeater,1000]] as const) {
        const load={estimatedDryGrams:250,capacityGrams:2000,roomM3:250};
        const actualCoverage = getKqDryerHeatCoveragePermille(plan as unknown as KqWarehouseState,{columns:10,rows:10});
        expect(actualCoverage).toBe(coverage);
        expect((await db.query("SELECT public.kq_drying_room_projection($1,250,2000,250) AS climate",[plan])).rows[0])
          .toEqual({climate:projectKqDryingClimate(plan.dryingClimate,load,[code,"KQ-DRY-HEAT-TUBE"],actualCoverage)});
      }
      await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2),($3,$4)",[id(75),distantHeater,id(76),nearbyHeater]);
      const farHeatLot=await start(77,250,"net-dry-trim",id(75));
      const nearHeatLot=await start(78,250,"net-dry-trim",id(76));
      expect(farHeatLot.cultureCycle).toMatchObject({dryingClimate:{heatCoveragePermille:0},dryingMethod:{dryingMinutes:3900,aromaLoss:2}});
      expect(nearHeatLot.cultureCycle).toMatchObject({dryingClimate:{heatCoveragePermille:1000},dryingMethod:{dryingMinutes:2460,aromaLoss:14}});
      expect(snapshot(farHeatLot)).toMatchObject({version:2,humidity:{end:59}});
      expect(snapshot(nearHeatLot)).toMatchObject({version:3,heatAromaLoss:12,humidity:{end:47},ambientHumidity:{end:59}});
      expect(snapshot(nearHeatLot)).toEqual(projectKqDryerAir(nearbyHeater as unknown as KqWarehouseState,"net-dry-trim",250));
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[id(76),distantHeater]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingAir}' WHERE id=$1",[id(78)]);
      expect((await db.query("SELECT state#>'{cultureCycle,dryingAir}' AS air FROM kq_runs WHERE id=$1",[id(78)])).rows[0]).toEqual({air:snapshot(nearHeatLot)});
      await db.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[id(75),nearbyHeater]);
      await db.query("UPDATE kq_runs SET state=state#-'{cultureCycle,dryingMethod}' WHERE id=$1",[id(77)]);
      expect((await db.query("SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE id=$1",[id(77)])).rows[0]).toEqual({cycle:farHeatLot.cultureCycle});
      // Older completed batches don't acquire an appliance or start over.
      expect((await db.query("SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE id=$1", [id(10)])).rows[0]).toEqual({ cycle: net.cultureCycle });
    } finally { await db.close(); }
  });
});
