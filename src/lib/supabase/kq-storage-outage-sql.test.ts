import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createKqStorageLot, projectKqStorageLot, settleKqStorageLot, type KqStorageLot } from "../kanab-quest-storage";
import { GET } from "@/app/api/arena/placard/storage/route";

const mock = vi.hoisted(() => ({ rpc: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: mock.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: async () => true }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc: mock.rpc }) }));
vi.mock("./kanab-quest-staff-backend", () => ({ settleKqStaffIfAvailable: async () => null }));

function migration(prefix: string) {
  const name = readdirSync("supabase/migrations").find(n => n.startsWith(prefix + "_"));
  if (!name) throw Error(prefix);
  return readFileSync("supabase/migrations/" + name, "utf8");
}
function definition(prefix: string, fn: string) {
  const source = migration(prefix);
  const i = source.search(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\." + fn + "\\("));
  if (i < 0) throw Error(fn);
  return source.slice(i, source.indexOf("$$;", source.indexOf("AS $$", i)) + 3);
}
async function fixture(db: PGlite) {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE kq_room_life_preview_accounts(user_id uuid PRIMARY KEY);
    CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY);
    CREATE TABLE kq_storage_lots(user_id uuid,flower_id uuid PRIMARY KEY,state jsonb,revision int DEFAULT 1);
    CREATE TABLE kq_market_lots(flower_id uuid,status text);
    CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
    CREATE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql AS $$SELECT '2026-03-01T00:00Z'::timestamptz$$;
    CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql AS $$SELECT '2025-01-01T00:00Z'::timestamptz$$;
    CREATE FUNCTION public.kq_dryer_appliance(text) RETURNS jsonb LANGUAGE sql AS $$SELECT NULL::jsonb$$;
    CREATE FUNCTION public.kq_warehouse_device(text) RETURNS jsonb LANGUAGE sql AS $$
      SELECT CASE $1 WHEN 'SIM-STORAGE-CLIMATE-02' THEN '{"kind":"climate","tier":"standard"}'::jsonb
       WHEN 'BROR-JARS-48' THEN '{"kind":"storage","tier":"standard","zoneLayout":{"unitsPerM2":1,"capacityGramsPerUnit":2400}}'::jsonb END
    $$;
    CREATE TABLE kq_business_ledger(user_id uuid,kind text,amount_cents integer,occurred_at timestamptz);
    CREATE FUNCTION public.kq_storage_climate_collect(uuid,integer,timestamptz) RETURNS int LANGUAGE sql AS $$SELECT 0$$;
  `);
  for (const fn of ["kq_retime_culture_deadline","kq_game_elapsed_seconds","kq_game_elapsed_deadline"])
    await db.exec(definition("20261205001600",fn));
  const service = migration("20261214063400");
  await db.exec(service.slice(0, service.indexOf("CREATE FUNCTION public.kq_postharvest_placements")) + "COMMIT;");
  const life = migration("20261214063700");
  await db.exec(life.slice(0,life.indexOf("REVOKE ALL ON FUNCTION public.kq_postharvest_life")) + "COMMIT;");
  const price = "20261018000600";
  const billing = migration(price);
  await db.exec(billing.slice(billing.indexOf("CREATE TABLE public.kq_storage_climate_accounts"),billing.indexOf("CREATE FUNCTION public.kq_storage_climate_invoice_accounting")));
  for (const fn of ["kq_storage_climate_quote","kq_storage_climate_change","kq_storage_climate_settle_until","kq_storage_climate_snapshot"])
    await db.exec(definition(price,fn));
  await db.exec(migration("20261205002600"));
  await db.exec(definition("20261010000200","kq_storage_method")+definition("20261010000300","kq_storage_container"));
  const quality = "20261018000500";
  await db.exec(definition(quality,"kq_storage_container_quality_bonus")+definition("20261018000700","kq_warehouse_postharvest_profile"));
  await db.exec(definition(quality,"kq_storage_settle")+definition(quality,"kq_storage_condition"));
  await db.exec("ALTER FUNCTION kq_storage_condition(jsonb,numeric,timestamptz) RENAME TO kq_storage_condition_before_jury;");
  await db.exec(definition("20261029000300","kq_storage_condition"));
  const clock = migration("20261205002200"), curing = migration("20261205002300");
  await db.exec(clock.slice(0,clock.indexOf("CREATE FUNCTION public.kq_storage_clock_snapshot"))+"COMMIT;");
  await db.exec(curing.slice(0,curing.indexOf("-- The live definitions"))+"COMMIT;");
  await db.exec(migration("20261214063800"));
  // Advance the observation clock without waiting for the host clock.
  await db.exec(`CREATE TABLE observed(t timestamptz);
    INSERT INTO observed VALUES('2026-03-01T00:00Z');
    DO $$BEGIN EXECUTE replace(pg_get_functiondef('public.kq_storage_climate_snapshot(uuid)'::regprocedure),
      'now()','(SELECT t FROM observed)'); END$$;`);
}

it("Stockage: stops cooling and energy at minimum life, keeps accrued curing and restarts only after a recorded repair", async () => {
  const db = new PGlite();
  try {
    await fixture(db);
    const id = (n:number) => "10111111-1111-4111-8111-" + String(n).padStart(12,"0");
    const who=id(1), asset=id(2), flower=id(3), sold=id(4), other=id(5);
    const start=Date.parse("2026-03-01T00:00Z"), hour=3600000, cutover=Date.parse("2025-01-01T00:00Z");
    const at = (hours:number) => new Date(start+hours*hour).toISOString();
    const code = "SIM-STORAGE-CLIMATE-02";
    const plan = {storageClimateCode:code,serviceZones:[{kind:"storage",deviceCode:"BROR-JARS-48",width:1,height:1}]};
    await db.exec(`INSERT INTO auth.users VALUES('${who}');
      INSERT INTO kq_equipment_wallets VALUES('${who}');
      INSERT INTO kq_room_life_preview_accounts VALUES('${who}');
      INSERT INTO kq_postharvest_assets(user_id,id,code,paid_cents,purchase_request,unit_ordinal,acquired_at,bound_slot)
        VALUES('${who}','${asset}','${code}',65000,'${id(10)}',1,'2025-01-01','storage:${code}');
      INSERT INTO kq_postharvest_service_windows VALUES ('${who}','asset:${asset}','${code}',
        '${at(1)}'::timestamptz-interval '3504000 seconds',NULL);
      INSERT INTO kq_storage_climate_accounts(user_id,code,area_m2,monthly_cents,period_started_at,next_billing_at,settled_at)
        VALUES('${who}','${code}',1,300,'${at(0)}','${at(40)}','${at(0)}');
      INSERT INTO kq_market_lots VALUES ('${sold}','sold');`);
    await db.query("INSERT INTO kq_warehouse_layouts VALUES ($1,$2),($3,$2)",[who,plan,other]);
    const baseline = {varietyCode:"KANAB-001",juryScore:7,aroma:90,
      care:{terpenes:90,cannabinoidExpression:90,cannabinoidConversion:1,cannabinoidOxidation:0}};
    const lot = createKqStorageLot({flowerId:flower,harvestedAt:at(0),baseline,curingDurationMs:12*hour,
      capacity:{totalUnits:500,allocations:[{containerCode:"GLASS-1L",quantity:1,storedUnits:500}],overflowDeadlineAt:null,automaticOverflowSale:false},
      postHarvest:{dryingQualityBonus:.35,storageQualityBonus:.3,climateQualityBonus:.25,aromaRateFactor:57,chemistryRateFactor:57}});
    const insert = (user:string,key:string) => db.query("INSERT INTO kq_storage_lots(user_id,flower_id,state) VALUES($1,$2,$3)", [user,key,{...lot,flowerId:key}]);
    await insert(who,flower); await insert(who,sold); await insert(other,id(6));
    const read=async (key:string) => (await db.query<{state:KqStorageLot;revision:number}>("SELECT state,revision FROM kq_storage_lots WHERE flower_id=$1",[key])).rows[0];
    const current=(await read(flower)).state, archived=await read(sold);
    expect((await read(id(6))).state.postHarvest?.cooling).toBeUndefined();
    expect(Date.parse(current.postHarvest!.cooling!.until)).toBe(start+hour);
    mock.session.mockResolvedValue({customerId:who});
    async function readApi(hours:number) {
      mock.rpc.mockResolvedValueOnce({data:{serverNow:at(hours),gameClockCutoverAt:new Date(cutover).toISOString(),
        lots:[{flowerId:flower,varietyName:"Témoin",harvestGrams:50,flowerStatus:"available",juryScore:7,state:(await read(flower)).state}]}});
      const response=await GET(new Request("http://localhost/api/arena/placard/storage"));
      expect(response.status).toBe(200);
      expect(mock.rpc).toHaveBeenLastCalledWith("rpc_kq_warehouse_storage_state",{p_user_id:who});
      return (await response.json()).lots[0].projection;
    }
    expect((await readApi(0)).postHarvest.climateQualityBonus).toBe(.25);
    expect((await readApi(1)).postHarvest.climateQualityBonus).toBe(0);
    const projected=await readApi(3);
    expect(projected.postHarvest.aromaRateFactor).toBe(75);
    expect(projected.postHarvest.dryingQualityBonus).toBe(.35);
    const check = async (before:KqStorageLot,hours:number) => {
      const expected=settleKqStorageLot(before,start+hours*hour,cutover);
      const result=(await db.query<{s:KqStorageLot;quality:{conditionScore:number}}>(
        "SELECT kq_storage_settle($1,$2) AS s, kq_storage_condition($1,7,$2) AS quality",[before,at(hours)])).rows[0];
      expect(result.s.exposure).toEqual(expected.exposure);
      expect(result.s.postHarvest).toEqual(expected.postHarvest);
      expect(result.quality.conditionScore).toBe(projectKqStorageLot(before,start+hours*hour,7,cutover).conditionScore);
      return result.s;
    };
    const bill = async (h:number) => {
      await db.query("UPDATE observed SET t=$1",[at(h)]);
      return (await db.query<{ b: unknown }>("SELECT kq_storage_climate_snapshot($1) AS b",[who])).rows[0].b;
    };
    expect(await bill(0)).toMatchObject({code,monthlyCostCents:300,monthlyKwh:12});
    expect(await bill(2)).toMatchObject({code,monthlyCostCents:0,monthlyKwh:0,accruedCents:7});
    const first=await check(current,1);
    const three=await check(first,3);
    expect(three).toEqual(await check(current,3));
    expect(three.exposure.aromaWeightedMs).toBe(3*hour*(57+2*75));
    expect(three.postHarvest!.curingBonusWeightedMs).toBe(3*hour*(55+2*30));
    expect((await read(flower)).state).toEqual(current);
    // A replacement restores only future cooling and opens a new power
    // window. Roll back this branch and compare to the repair path below.
    const service = migration("20261214063400"), activation = migration("20261214064000");
    await db.exec(definition("20261214063400","kq_postharvest_meter_key"));
    await db.exec(service.slice(service.indexOf("CREATE FUNCTION public.kq_postharvest_active_config"),service.indexOf("CREATE FUNCTION public.kq_postharvest_service_layout_edge")));
    await db.exec("CREATE FUNCTION public.kq_dryer_service_checkpoint() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;");
    await db.exec(activation.slice(0,activation.indexOf("-- Same catalogue"))+"COMMIT;");
    await db.exec("BEGIN");
    await db.query("INSERT INTO public.kq_postharvest_assets(user_id,id,code,paid_cents,purchase_request,unit_ordinal,acquired_at) VALUES($1,$2,$3,57900,$4,1,$5)",
      [who,id(11),code,id(12),at(3)]);
    await db.query("UPDATE public.kq_postharvest_assets SET bound_slot=NULL,parked_at=$4,replaced_by=$3 WHERE user_id=$1 AND id=$2",[who,asset,id(11),at(3)]);
    const swapped=await read(flower);
    expect(swapped.state.exposure).toEqual(three.exposure);
    expect(swapped.state.postHarvest!.curingBonusWeightedMs).toBe(three.postHarvest!.curingBonusWeightedMs);
    expect(Date.parse(swapped.state.postHarvest!.cooling!.until)).toBe(start+3*hour+10512000*1000/3);
    expect(await read(sold)).toEqual(archived);
    expect(await bill(4)).toMatchObject({code,monthlyCostCents:300,monthlyKwh:12,accruedCents:15});
    await db.exec("ROLLBACK");
    const repair=async (h:number,key:string) => db.query("INSERT INTO kq_postharvest_repairs VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[who,asset,at(h),key]);
    await repair(3,id(7)); await repair(3,id(7));
    const repaired=await read(flower);
    expect(repaired.revision).toBe(2);
    expect(await bill(4)).toMatchObject({code,monthlyCostCents:300,monthlyKwh:12,accruedCents:15});
    expect(repaired.state.exposure).toEqual(three.exposure);
    expect(repaired.state.postHarvest!.curingBonusWeightedMs).toBe(three.postHarvest!.curingBonusWeightedMs);
    expect(Date.parse(repaired.state.postHarvest!.cooling!.until)).toBe(start+3*hour+2628000*1000/3);
    expect((await readApi(3)).postHarvest.climateQualityBonus).toBe(.25);
    expect((await readApi(3)).conditionScore).toBe(projected.conditionScore);
    const matured=await check(repaired.state,4);
    expect(matured.postHarvest!.curingBonusWeightedMs).toBe(3*hour*(55*2+30*2));
    expect((await check(repaired.state,250)).postHarvest!.curingBonusWeightedMs).toBe(matured.postHarvest!.curingBonusWeightedMs);
    expect(await read(sold)).toEqual(archived);
    // Catch-up in one call after repair: 38 of the first 40 real hours were powered.
    await db.query("SELECT kq_storage_climate_settle_until($1,$2)",[who,at(40)]);
    await db.query("SELECT kq_storage_climate_settle_until($1,$2)",[who,at(40)]);
    expect((await db.query("SELECT amount_cents FROM kq_storage_climate_invoices")).rows).toEqual([{amount_cents:285}]);
    await repair(250,id(8));
    expect((await db.query("SELECT kq_storage_powered_seconds($1,$2,$3,$4)::int AS s",[who,at(0),at(251),new Date(cutover).toISOString()])).rows[0]).toEqual({s:2628000+21600});
    for (const role of ["anon","authenticated","service_role"]) {
      expect((await db.query("SELECT has_function_privilege($1,'public.kq_storage_settle(jsonb,timestamptz)','execute') AS allowed",[role])).rows[0]).toEqual({allowed:false});
    }
  } finally { await db.close(); }
},45000);
