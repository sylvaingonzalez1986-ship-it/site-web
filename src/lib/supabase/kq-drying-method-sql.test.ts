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
          SELECT jsonb_build_object('kind',CASE WHEN code='SIM-STORAGE-CLIMATE-01' THEN 'climate' ELSE 'drying' END,
            'room','storage','priceCents',CASE WHEN code='SIM-STORAGE-CLIMATE-01' THEN 39500 ELSE 4490 END,
            'zoneLayout',jsonb_build_object('unitsPerM2',1,'capacityGramsPerUnit',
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
      // Instrument the same validated drying transitions, with a controlled
      // room clock. Pre-enrolment runs and the unrelated campaign stay intact.
      const meterOwner = id(89), noOpt = id(90);
      await db.exec(`CREATE TABLE public.kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents int);
        CREATE TABLE public.kq_room_life_preview_accounts(user_id uuid PRIMARY KEY);
        CREATE TABLE public.kq_postharvest_test_clock(t timestamptz NOT NULL);
        CREATE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT t FROM public.kq_postharvest_test_clock$$;
        CREATE OR REPLACE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS
         $$SELECT '2026-12-09T09:00:00Z'::timestamptz$$;`);
      await db.exec(definition("20261205001600_kq_culture_play_windows","kq_game_elapsed_seconds"));
      await db.exec(definition("20261018000600_kq_postharvest_prices_and_climate_billing","kq_storage_climate_quote"));
      await db.exec(migration("20261214063400_kq_postharvest_service_preview"));
      await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1,31000),($2,33000)",[meterOwner,noOpt]);
      await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[meterOwner]);
      await db.query("INSERT INTO public.kq_postharvest_test_clock VALUES('2026-12-09T07:00:00Z')");
      const time = (h:string) => db.query("UPDATE public.kq_postharvest_test_clock SET t=$1",[`2026-12-09T${h}:00Z`]);
      const cooler = "SIM-STORAGE-CLIMATE-01";
      const postPlan = {...near, storageClimateCode:cooler,
        dryingClimate:{...near.dryingClimate,heat:false,temperatureC:18},
        serviceZones:[...near.serviceZones,rackSupport,{id:"storage-rack",kind:"storage",deviceCode:"LP-SUPER-1L",x:1,y:1,width:1,height:1}],
      };
      // The floor guard is unrelated to these service observations; install
      // it on the earlier main-path fixture only. Retain the appliance guard.
      await db.exec("DROP TRIGGER kq_warehouse_floor_guard ON public.kq_warehouse_layouts");
      await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2),($3,$2)",[meterOwner,postPlan,noOpt]);
      const meter = async (hhmm:string,plan:unknown=postPlan,who=meterOwner) => (await db.query<{ service:unknown }>(
        "SELECT public.kq_postharvest_service_at($1,$2,$3) service",[who,plan,`2026-12-09T${hhmm}:00Z`])).rows[0].service;
      expect(await meter("08:00")).toEqual({drying:{"test-fan":0},storage:{code:cooler,seconds:3600}});
      expect(await meter("08:00",postPlan,noOpt)).toBeNull();
      await time("08:00");
      const fromNet = await start(91,250,"net-dry-trim",meterOwner);
      await time("08:03");
      const fromRack = await start(92,250,"rack-wet-trim",meterOwner);
      expect(fromRack.cultureCycle.dryingMethod?.preparationMinutes).toBe(30);
      const prep = await db.query<{starts_at:string}>("SELECT starts_at FROM public.kq_postharvest_drying_windows WHERE run_id=$1",[id(92)]);
      expect(new Date(prep.rows[0].starts_at).toISOString()).toBe("2026-12-09T08:10:00.000Z");
      const on = {drying:{"test-fan":1800},storage:{code:cooler,seconds:5400}};
      expect(await meter("08:30")).toEqual(on);
      expect(await meter("08:30")).toEqual(on);
      await time("08:30");
      const off = {...postPlan,storageClimateCode:undefined,dryingClimate:{...postPlan.dryingClimate,airflow:false}};
      await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[meterOwner,off]);
      expect(await meter("09:00",off)).toEqual({drying:{"test-fan":1800},storage:null});
      await time("09:00");
      const moved = {...postPlan,serviceZones:postPlan.serviceZones.map(z=>z.id==="test-fan"?{...z,x:4,y:3}:z)};
      await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[meterOwner,moved]);
      expect(await meter("09:10",moved)).toEqual({drying:{"test-fan":3600},storage:{code:cooler,seconds:7200}});
      expect((await db.query("SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1",[meterOwner])).rows).toEqual([{cash_cents:31000}]);
      expect((await db.query("SELECT state#>>'{cultureCycle,dryingReadyAt}' deadline FROM kq_runs WHERE id=$1",[id(91)])).rows)
        .toEqual([{deadline:fromNet.cultureCycle.dryingReadyAt}]);
      const atHorizon = async (stamp:string) => (await db.query<{ service:{drying:Record<string,number>;storage:{seconds:number}} }>(
        "SELECT public.kq_postharvest_service_at($1,$2,$3) service",[meterOwner,moved,stamp])).rows[0].service;
      const afterLots = await atHorizon("2026-12-10T12:00:00Z");
      const nextDay = await atHorizon("2026-12-11T12:00:00Z");
      expect(afterLots.drying["test-fan"]).toBeGreaterThan(3600);
      expect(nextDay.drying).toEqual(afterLots.drying);
      expect(nextDay.storage.seconds-afterLots.storage.seconds).toBe(86400*3);
      expect((await db.query("SELECT public.kq_postharvest_active_config($1) cfg",[mild])).rows).toEqual([{cfg:{"dry:test-fan":code}}]);
      expect((await db.query("SELECT has_table_privilege('authenticated','public.kq_postharvest_service_windows','select') visible")).rows).toEqual([{visible:false}]);
      // Run the existing wallet/receipt save path with a fresh account and
      // tracked purchases, then move both units to reserve and restore them.
      const nativeLayout = "20261012000100_kq_warehouse_layouts";
      await db.exec(`ALTER TABLE public.kq_warehouse_layouts ADD revision int NOT NULL DEFAULT 1,
        ADD migration_credit_cents bigint NOT NULL DEFAULT 0, ADD updated_at timestamptz;
        ALTER TABLE public.kq_equipment_wallets ADD updated_at timestamptz;
        ALTER TABLE public.kq_runs ADD warehouse_zone_id text;
        CREATE TABLE public.kq_warehouse_receipts(user_id uuid,request_key uuid,request jsonb,receipt jsonb,PRIMARY KEY(user_id,request_key));
        CREATE TABLE public.kq_commerce_accounts(user_id uuid PRIMARY KEY,revision int);
        CREATE FUNCTION public.kq_business_settle(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
        CREATE FUNCTION public.kq_treasury_initialize(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
        CREATE FUNCTION public.kq_treasury_add_asset(uuid,text,text,text,bigint,timestamptz,integer,text) RETURNS void LANGUAGE sql AS 'SELECT';
        CREATE FUNCTION public.kq_warehouse_snapshot(u uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT to_jsonb(l) FROM public.kq_warehouse_layouts l WHERE user_id=u';`);
      await db.exec(definition(nativeLayout,"rpc_kq_warehouse_receipt"));
      await db.exec(definition("20261013000100_kq_zone_cultures","kq_warehouse_validate_busy_zones"));
      await db.exec(definition(nativeLayout,"rpc_kq_warehouse_save")
        .replace("public.rpc_kq_warehouse_save(","public.kq_warehouse_save_before_condition(")
        .replace("IF EXISTS(SELECT 1 FROM public.kq_runs WHERE user_id=p_user_id AND status::TEXT='active') THEN RAISE EXCEPTION 'warehouse_active_run'; END IF;",
          "PERFORM public.kq_warehouse_validate_busy_zones(p_user_id,layout.state,p_next_state);"));
      await db.exec(migration("20261214063500_kq_postharvest_purchase_identity_preview"));
      const machineOwner = id(95);
      await time("07:00");
      await db.query("INSERT INTO public.kq_equipment_wallets(user_id,cash_cents) VALUES($1,90000)",[machineOwner]);
      await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[machineOwner]);
      const firstPlan = {...postPlan,version:1,preparedAreaM2:5,storageClimateCode:undefined,
        serviceZones:postPlan.serviceZones.filter(z=>z.deviceCode!==code),
        equipment:postPlan.equipment.filter(z=>z.code!==code)};
      const boughtPlan = {...postPlan,version:1,preparedAreaM2:5,
        equipment:[...firstPlan.equipment,{code,quantity:1},{code:cooler,quantity:1}]};
      await db.query("INSERT INTO public.kq_warehouse_layouts(user_id,state,migration_credit_cents) VALUES($1,$2,10000)",
        [machineOwner,firstPlan]);
      const purchase = async (rev:number,before:object,after:object,key:string,cost:number) => (await db.query<{ result:{receipt:{replayed:boolean;chargedCents:number}} }>(
        "SELECT public.kq_warehouse_save_before_condition($1,$2,$3,$4,$5,$6,$7) result",
        [machineOwner,key,{expectedCostCents:cost},rev,before,after,cost])).rows[0].result;
      const purchaseCost = 43490;
      const buy = () => purchase(1,firstPlan,boughtPlan,id(96),purchaseCost);
      expect((await buy()).receipt).toMatchObject({replayed:false,chargedCents:33490});
      expect((await buy()).receipt).toMatchObject({replayed:true,chargedCents:33490});
      const physical = () => db.query<{id:string;code:string;paid_cents:number;bound_slot:string|null}>(
        "SELECT id,code,paid_cents,bound_slot FROM public.kq_postharvest_assets WHERE user_id=$1 ORDER BY code",[machineOwner]);
      const firstAssets = (await physical()).rows;
      expect(firstAssets).toEqual([
        {id:expect.any(String),code,paid_cents:Math.floor(3990*33490/purchaseCost),bound_slot:"dry:test-fan"},
        {id:expect.any(String),code:cooler,paid_cents:Math.floor(39500*33490/purchaseCost),bound_slot:"storage:"+cooler},
      ]);
      await time("08:00");
      await start(97,250,"net-dry-trim",machineOwner);
      await db.query("UPDATE public.kq_runs SET warehouse_zone_id='crop-test' WHERE id=$1",[id(97)]);
      await time("08:30");
      const parkedPlan = {...boughtPlan,storageClimateCode:undefined,serviceZones:boughtPlan.serviceZones.filter(z=>z.deviceCode!==code)};
      await purchase(2,boughtPlan,parkedPlan,id(98),0);
      expect((await physical()).rows).toEqual(firstAssets.map(x=>({...x,bound_slot:null})));
      await time("09:00");
      const returnedPlan = {...boughtPlan,serviceZones:boughtPlan.serviceZones.map(z=>z.deviceCode===code?{...z,id:"returned-fan",x:4,y:3}:z)};
      await purchase(3,parkedPlan,returnedPlan,id(99),0);
      expect((await physical()).rows).toEqual([{...firstAssets[0],bound_slot:"dry:returned-fan"},firstAssets[1]]);
      expect(await meter("09:10",returnedPlan,machineOwner)).toEqual({
        drying:{"returned-fan":3600},storage:{code:cooler,seconds:7200},
        assets:{
          "dry:returned-fan":{assetId:firstAssets[0].id,paidCents:firstAssets[0].paid_cents},
          ["storage:"+cooler]:{assetId:firstAssets[1].id,paidCents:firstAssets[1].paid_cents}
        }
      });
      expect((await db.query("SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1",[machineOwner])).rows).toEqual([{cash_cents:56510}]);
      expect((await db.query("SELECT count(*)::int AS n FROM public.kq_postharvest_assets WHERE user_id=$1",[meterOwner])).rows).toEqual([{n:0}]);
      const sparePlan = {...returnedPlan,equipment:returnedPlan.equipment.map(item=>item.code===code?{...item,quantity:2}:item)};
      await time("09:10");
      // Catalogue/placement limits are tested above. A second paid stock
      // receipt proves an identical spare never receives the active reading.
      expect((await purchase(4,returnedPlan,sparePlan,id(100),3990)).receipt.chargedCents).toBe(3990);
      const twoFans = (await physical()).rows.filter(item=>item.code===code);
      expect(twoFans).toHaveLength(2);
      expect(twoFans.find(item=>item.bound_slot==="dry:returned-fan")).toMatchObject({id:firstAssets[0].id});
      const spareFan = twoFans.find(item=>item.bound_slot===null)!;
      expect(spareFan).toMatchObject({paid_cents:3990});
      expect((await db.query("SELECT count(*)::int AS n FROM public.kq_postharvest_service_windows WHERE user_id=$1 AND fixture_key=$2",
        [machineOwner,"asset:"+spareFan.id])).rows).toEqual([{n:0}]);
      // Two-year boundary from a controlled historical log. The current
      // foreground reading is 3,600 normalized seconds for this fan.
      const fanKey = "asset:"+firstAssets[0].id;
      await db.query(`INSERT INTO public.kq_postharvest_service_windows VALUES
        ($1,$2,$3,'2025-01-01T00:00:00Z','2025-01-01T00:00:00Z'::timestamptz+10508400*interval '1 second')`,
        [machineOwner,fanKey,code]);
      await db.query(`INSERT INTO public.kq_postharvest_drying_windows VALUES
        ($1,$2,jsonb_build_object('historical-test',$3::text),'2025-01-01T00:00:00Z','2025-01-01T00:00:00Z'::timestamptz+10508400*interval '1 second')`,
        [machineOwner,id(103),code]);
      await db.exec(migration("20261210070000_kq_live_dryer_air_journal"));
      await db.exec(migration("20261214063600_kq_dryer_fault_preview"));
      const failed = async (hhmmss:string) => (await db.query<{ codes:string[] }>(
        "SELECT public.kq_dryer_failed_codes($1,$2,$3) codes",[machineOwner,sparePlan,`2026-12-09T${hhmmss}Z`])).rows[0].codes;
      expect(await failed("09:09:59")).toEqual([]);
      expect(await failed("09:10:00")).toEqual([code]);
      const forecast = async (when:string) => (await db.query<{ batch:{appliances:string[];airflow:boolean;wattHours:number} }>(
        "SELECT public.kq_drying_room_projection(public.kq_dryer_operational_layout($1,$2,$3),250,1000,250) AS batch",
        [machineOwner,sparePlan,`2026-12-09T${when}Z`])).rows[0].batch;
      expect(await forecast("09:09:59")).toMatchObject({appliances:[code],airflow:true});
      expect(await forecast("09:10:00")).toMatchObject({appliances:[],airflow:false,wattHours:0});
      const spareBatch = await start(104,250,"net-dry-trim",machineOwner);
      expect(spareBatch.cultureCycle.dryingMethod?.activeWh).toBe(0);
      expect(spareBatch.cultureCycle).toMatchObject({dryingClimate:{appliances:[],airflow:false},dryingAir:{stillCells:2}});
      const existing = (await db.query("SELECT state#>'{cultureCycle,dryingClimate}' AS climate FROM kq_runs WHERE id=$1",[id(97)])).rows[0];
      expect(existing).toMatchObject({climate:{appliances:[code],airflow:true}});
      expect((await db.query("SELECT state->'equipment' AS equipment FROM kq_warehouse_layouts WHERE user_id=$1",[machineOwner])).rows)
        .toEqual([{equipment:sparePlan.equipment}]);

      await db.exec(migration("20261214063700_kq_dryer_service_segments"));
      const liveOwner = id(111), fan = id(112), liveRun = id(113);
      await time("07:00");
      await db.query("INSERT INTO public.kq_equipment_wallets(user_id,cash_cents) VALUES($1,90000)",[liveOwner]);
      await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[liveOwner]);
      await db.query("INSERT INTO public.kq_postharvest_assets(user_id,id,code,paid_cents,purchase_request,unit_ordinal,acquired_at) VALUES($1,$2,$3,3990,$4,1,'2025-01-01')",
        [liveOwner,fan,code,id(114)]);
      await db.query("INSERT INTO public.kq_warehouse_layouts(user_id,state) VALUES($1,$2)",[liveOwner,near]);
      // Two overlapping batches. 5,400 service seconds remain, so the fan
      // fails at 09:10 after a 09:00 cutover (not twice as fast).
      await db.query("INSERT INTO public.kq_postharvest_service_windows VALUES($1,$2,$3,'2025-01-01','2025-01-01'::timestamptz+10506600*interval '1 second')",
        [liveOwner,"asset:"+fan,code]);
      await db.query("INSERT INTO public.kq_postharvest_drying_windows VALUES($1,$2,jsonb_build_object('old',$3::text),'2025-01-01','2025-01-01'::timestamptz+10506600*interval '1 second')",
        [liveOwner,id(115),code]);
      await time("08:00");
      const live = await start(113,1750,"net-dry-trim",liveOwner);
      await start(116,250,"net-dry-trim",liveOwner);
      const readLive = async () => (await db.query<{snapshot:{changes:number;projectedExposure:number;incurredExposure:number;projectedLostGrams:number}}>(
        "SELECT public.rpc_kq_dryer_journal_preview($1,$2) snapshot",[liveOwner,liveRun])).rows[0].snapshot;
      const life = async (account=liveOwner) => (await db.query<{seconds_used:number;limit_seconds:number;failure:string|null}>(
        "SELECT seconds_used::int,limit_seconds,to_char(failed_at AT TIME ZONE 'UTC','HH24:MI:SS') AS failure FROM public.kq_postharvest_life($1,$2,public.kq_room_life_now())",[account,fan])).rows;
      expect(await life(machineOwner)).toEqual([]);
      await time("09:09");
      expect(await readLive()).toMatchObject({changes:0,projectedExposure:0});
      await time("09:10");
      expect(await life()).toEqual([{seconds_used:10512000,limit_seconds:10512000,failure:"09:10:00"}]);
      expect(await readLive()).toMatchObject({changes:1,incurredExposure:0,profile:{spoilagePermille:200}});
      await time("09:30");
      const stalled=await readLive();
      expect(stalled.changes).toBe(1);
      expect(stalled.projectedExposure).toBeGreaterThan(stalled.incurredExposure);
      expect(await readLive()).toEqual(stalled);
      expect((await db.query("SELECT changes FROM public.kq_dryer_air_journal WHERE run_id=$1",[liveRun])).rows).toEqual([{changes:0}]);
      // Same stalled batch, but choose the newly paid unit rather than
      // repair. Exercise activation without changing serviceZones or climate.
      const activation = migration("20261214064000_kq_postharvest_replacement");
      await db.exec("CREATE FUNCTION public.kq_storage_repaired_climate() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;");
      await db.exec(activation.slice(0,activation.indexOf("-- Same catalogue"))+"COMMIT;");
      await db.exec("BEGIN");
      await db.query("INSERT INTO public.kq_postharvest_assets(user_id,id,code,paid_cents,purchase_request,unit_ordinal,acquired_at) VALUES($1,$2,$3,3990,$4,1,public.kq_room_life_now())",
        [liveOwner,id(118),code,id(119)]);
      await db.query("UPDATE public.kq_postharvest_assets SET bound_slot=NULL,parked_at=public.kq_room_life_now(),replaced_by=$3 WHERE user_id=$1 AND id=$2",[liveOwner,fan,id(118)]);
      expect(await readLive()).toMatchObject({changes:2,incurredExposure:stalled.incurredExposure,projectedExposure:stalled.incurredExposure,profile:{spoilagePermille:0}});
      await time("09:40");
      expect((await life())[0].seconds_used).toBe(10512000);
      expect((await db.query("SELECT seconds_used::int,limit_seconds FROM public.kq_postharvest_life($1,$2,public.kq_room_life_now())",[liveOwner,id(118)])).rows)
        .toEqual([{seconds_used:1800,limit_seconds:10512000}]);
      expect((await readLive()).projectedExposure).toBe(stalled.incurredExposure);
      await db.exec("ROLLBACK");
      const repair=()=>db.query("INSERT INTO public.kq_postharvest_repairs(user_id,asset_id,repaired_at,request_key) VALUES($1,$2,public.kq_room_life_now(),$3) ON CONFLICT DO NOTHING",[liveOwner,fan,id(117)]);
      await repair(); await repair();
      expect(await life()).toEqual([{seconds_used:0,limit_seconds:2628000,failure:null}]);
      const restored=await readLive();
      expect(restored).toMatchObject({changes:2,incurredExposure:stalled.incurredExposure,projectedExposure:stalled.incurredExposure,profile:{spoilagePermille:0}});
      await time("09:40");
      expect(await life()).toEqual([{seconds_used:1800,limit_seconds:2628000,failure:null}]);
      expect((await readLive()).projectedExposure).toBe(stalled.incurredExposure);
      const end=Date.parse(live.cultureCycle.dryingReadyAt);
      const duration=3600+3*(end-Date.parse("2026-12-09T09:00:00Z"))/1000;
      const measured=(Math.floor(9000e6/duration)-Math.floor(5400e6/duration))*200;
      expect(stalled.incurredExposure).toBe(measured);
      await expect(finish(113,1750,0)).rejects.toThrow("kq_cycle_drying");
      await db.query("UPDATE public.kq_postharvest_test_clock SET t=$1",[new Date(end+1000).toISOString()]);
      expect((await readLive()).projectedExposure).toBe(measured);
      await expect(finish(113,1750,0)).rejects.toThrow("kq_dryer_spoilage_invalid");
      const lost=Math.round(1750*measured/1e8)/10;
      await finish(113,Number((1750-lost).toFixed(1)),lost);
      expect((await readLive()).incurredExposure).toBe(measured);
      expect((await db.query("SELECT state#>>'{cultureCycle,dryingReadyAt}' deadline FROM kq_runs WHERE id=$1",[liveRun])).rows)
        .toEqual([{deadline:live.cultureCycle.dryingReadyAt}]);
      // Fresh journal and batch reads observe the same physical time. A
      // second failure is a six-month interval, not another two-year one.
      const liveBatch=async()=> (await db.query<{list:unknown[]}>(
        "SELECT public.rpc_kq_dryer_journal_batch($1,$2) list", [liveOwner,[liveRun,liveRun,id(104)]])).rows[0].list;
      expect(await liveBatch()).toEqual([await readLive()]);
      const newWindowStart = "2027-03-01T00:00:00Z";
      const used=(await life())[0].seconds_used;
      const nextStop = new Date(Date.parse(newWindowStart)+(2628000-used)*1000/3);
      await db.query("INSERT INTO public.kq_postharvest_drying_windows VALUES($1,$2,jsonb_build_object('again',$3::text),$4,$5)",
        [liveOwner,id(119),code,newWindowStart,new Date(nextStop.getTime()+60000).toISOString()]);
      await db.query("UPDATE public.kq_postharvest_test_clock SET t=$1",[new Date(nextStop.getTime()-1000).toISOString()]);
      expect(await life()).toMatchObject([{seconds_used:2627997,failure:null}]);
      await db.query("UPDATE public.kq_postharvest_test_clock SET t=$1",[new Date(nextStop.getTime()+60000).toISOString()]);
      expect(await life()).toMatchObject([{seconds_used:2628000,failure:nextStop.toISOString().slice(11,19)}]);
      expect((await readLive()).incurredExposure).toBe(measured);
      expect((await db.query("SELECT has_table_privilege('service_role','public.kq_postharvest_repairs','INSERT') AS direct, has_function_privilege('authenticated','public.kq_postharvest_life(uuid,uuid,timestamptz)','execute') AS inspect")).rows)
        .toEqual([{direct:false,inspect:false}]);

      // Older completed batches don't acquire an appliance or start over.
      expect((await db.query("SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE id=$1", [id(10)])).rows[0]).toEqual({ cycle: net.cultureCycle });
    } finally { await db.close(); }
  });
});
