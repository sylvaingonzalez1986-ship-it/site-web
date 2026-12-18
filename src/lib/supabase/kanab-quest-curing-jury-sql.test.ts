import { PGlite } from "@electric-sql/pglite";
import { createKqHarvestMassReceipt, reconcileKqHarvestMass } from "../kq-harvest-mass-receipt";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyKqStorageToJury, projectKqStorageLot, type KqStorageLot } from "../kanab-quest-storage";
import { getKqBuddieCultivationProfile } from "../kanab-quest-buddie-cultivation";
import { getKqDryerRoomForecast } from "../kq-dryer-room-forecast";
import { projectKqDryerHumidity, type KqDryerHumidity } from "../kq-dryer-humidity";
import { createKqCultureCycle, type KqCultureCycle } from "../kanab-quest-culture-cycle";
import { assertKqCultureCycleAction, getKqCultureCycleBoundary, recordKqCultureCycleAction } from "../kanab-quest-culture-cycle-engine";
import { advanceKqStage, resolveKqStage, rollKqDice, startKqGame } from "../kanab-quest-game";
import { performKqBasicCare } from "../kanab-quest-care";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { advanceKqIncidents, createKqIncidentState, queueKqIncidentIntervention, seedKqIncident } from "../kanab-quest-incidents";
import { publicKqIncidentRun } from "../kanab-quest-incident-run";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot, type KqWarehouseState } from "../kanab-quest-warehouse";
import type { KqMediumSnapshot } from "../kq-medium-recipes";
import type { KqGameState } from "../kanab-quest-game";
import { createKqFlower, createKqOpponent, lockKqBattle, resolveKqBattle } from "../kanab-quest-battle";

import { GET as getMedium, POST as postMedium } from "@/app/api/arena/placard/warehouse/medium/route";
import { POST as postStorage } from "@/app/api/arena/placard/storage/route";
import { KQ_MEDIUM_ACCOUNT } from "../kq-medium-recipes";

const bridge = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: bridge.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: async () => true }));
vi.mock("@/lib/security-rate-limit", () => ({
  getRequestIp: () => "127.0.0.1",
  hitRateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
  logRateLimitRejection: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => ({ rpc: bridge.rpc }) }));

let db: PGlite;
let serial = 0;
const id = () => `11111111-1111-4111-8111-${String(++serial).padStart(12, "0")}`;
const stats = { appearance: 60, aroma: 60, vigor: 60, mastery: 60, regularity: 60, cannabinoids: 60 };
let historical: { user: string; flower: string; run: string };
let waiting: { user: string; flower: string; run: string };
let oldReady: { user: string; flower: string; run: string };
let oldState: KqStorageLot;
function definition(file: string, name: string) {
  const sql = readFileSync(`supabase/migrations/${file}.sql`, "utf8");
  const start = sql.search(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\(`));
  if (start < 0) throw new Error(`Missing SQL function ${name}`);
  return sql.slice(start, sql.indexOf("$$;", sql.indexOf("AS $$", start)) + 3);
}
async function fixture(status = "available", cycle?: Record<string, unknown>, grams = 100, owner?: string) {
  const user = owner ?? id(), flower = id(), run = id();
  await db.query("INSERT INTO public.kq_runs(id,user_id,state,status,completed_at) VALUES($1,$2,$3,'completed',now())", [run, user,
    { harvestGrams: grams, ...(cycle ? { cultureCycle: cycle } : {}), care: { terpenes: 60, cannabinoidExpression: 60, cannabinoidConversion: 5, cannabinoidOxidation: 0 } }]);
  await db.query(`INSERT INTO public.kq_flowers(id,owner_id,run_id,variety_code,variety_name,battle_stats,status,burned_at)
    VALUES($1,$2,$3,'KANAB-001','Test',$4,$5,CASE WHEN $5='burned' THEN now()-interval '2 days' ELSE NULL END)`, [flower, user, run, stats, status]);
  return { user, flower, run };
}
async function state(flower: string) {
  return (await db.query<{ state: KqStorageLot; revision: number }>("SELECT state,revision::INTEGER FROM public.kq_storage_lots WHERE flower_id=$1", [flower])).rows[0];
}
async function mature(flower: string, hours = 6) {
  await db.query(`UPDATE public.kq_storage_lots SET state=state||jsonb_build_object(
    'harvestedAt',date_trunc('milliseconds',now())-($2*interval '1 hour'),
    'curingStartedAt',date_trunc('milliseconds',now())-($2*interval '1 hour'),
    'lastSettledAt',date_trunc('milliseconds',now())-($2*interval '1 hour'),
    'readyAt',date_trunc('milliseconds',now())-($2*interval '1 hour')+interval '6 hours',
    'postHarvest','{"dryingQualityBonus":0.35,"storageQualityBonus":0.3,"climateQualityBonus":0.25,"containerQualityBonus":0,"aromaRateFactor":60,"chemistryRateFactor":60,"curingBonusWeightedMs":0}'::JSONB)
    WHERE flower_id=$1`, [flower, hours]);
}
async function prepare(user: string, flower: string) {
  return (await db.query<{ result: { battleStats: typeof stats } }>("SELECT public.rpc_kq_prepare_flower_jury($1,$2) AS result", [user, flower])).rows[0].result;
}

async function installStorageFixture(db: PGlite, livingSoil = false, seedHistory = !livingSoil) {
  if (livingSoil) {
    await db.exec("ALTER TABLE public.kq_runs ADD COLUMN completed_at timestamptz; ALTER TABLE public.kq_warehouse_layouts ADD COLUMN revision integer;");
  } else {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  }
  await db.exec(`
    CREATE TABLE IF NOT EXISTS public.kq_runs(id UUID PRIMARY KEY,user_id UUID,state JSONB,status TEXT,completed_at TIMESTAMPTZ,started_at TIMESTAMPTZ DEFAULT now(),warehouse_zone_id TEXT);
    CREATE TABLE public.kq_flowers(id UUID PRIMARY KEY,owner_id UUID,run_id UUID,variety_code TEXT,variety_name TEXT,battle_stats JSONB,status TEXT,created_at TIMESTAMPTZ DEFAULT now(),burned_at TIMESTAMPTZ,locked_at TIMESTAMPTZ,quality INTEGER DEFAULT 6);
    CREATE TABLE public.kq_storage_lots(flower_id UUID PRIMARY KEY,user_id UUID,state JSONB,revision BIGINT DEFAULT 1,original_units INTEGER DEFAULT 0,overflow_sold_units INTEGER DEFAULT 0);
    CREATE TABLE public.kq_storage_accounts(user_id UUID PRIMARY KEY,default_method_code TEXT DEFAULT 'STORAGE-GLASS',owned_method_codes TEXT[] DEFAULT ARRAY['STORAGE-GLASS'],capacity_initialized BOOLEAN DEFAULT false);
    CREATE TABLE public.kq_storage_containers(user_id UUID,container_code TEXT,quantity INTEGER,PRIMARY KEY(user_id,container_code));
    CREATE TABLE public.kq_market_lots(flower_id UUID,status TEXT,harvest_grams NUMERIC);
    CREATE TABLE public.kq_commerce_batches(flower_id UUID);
    CREATE TABLE public.kq_commerce_stock(id UUID,flower_id UUID,remaining_units INTEGER,equivalent_units INTEGER,initial_units INTEGER);
    CREATE TABLE IF NOT EXISTS public.kq_warehouse_layouts(user_id UUID,state JSONB,revision INTEGER);
    CREATE TABLE IF NOT EXISTS public.kq_equipment_wallets(user_id UUID,cash_cents INTEGER);
    CREATE TABLE public.kq_online_listings(user_id UUID,stock_id UUID,remaining_packets INTEGER,format_grams INTEGER);
    CREATE TABLE public.kq_random_battle_queue(flower_id UUID PRIMARY KEY,owner_id UUID UNIQUE,queued_at TIMESTAMPTZ DEFAULT now());
    CREATE TABLE public.kq_battles(id UUID DEFAULT gen_random_uuid(),player_one_id UUID,player_two_id UUID,flower_one_id UUID,flower_two_id UUID,seed INTEGER,status TEXT DEFAULT 'locked',locked_at TIMESTAMPTZ DEFAULT now());
    CREATE FUNCTION public.kq_warehouse_installed_containers(JSONB) RETURNS TABLE(container_code TEXT,quantity INTEGER) LANGUAGE sql AS $$SELECT key,value::INTEGER FROM jsonb_each_text(COALESCE($1->'installed','{}'::JSONB))$$;
    CREATE FUNCTION public.kq_warehouse_storage_capacity_units(UUID,JSONB DEFAULT NULL) RETURNS NUMERIC LANGUAGE sql AS $$SELECT COALESCE(sum(quantity*500),0) FROM public.kq_storage_containers WHERE user_id=$1$$;
    CREATE FUNCTION public.kq_business_sale_preview(UUID,INTEGER) RETURNS JSONB LANGUAGE sql AS $$SELECT jsonb_build_object('netPayoutCents',$2)$$;
    CREATE FUNCTION public.kq_storage_sell_overflow(p_flower UUID,p_automatic BOOLEAN) RETURNS JSONB LANGUAGE plpgsql AS $$
      DECLARE lot public.kq_storage_lots%ROWTYPE; BEGIN
       SELECT * INTO lot FROM public.kq_storage_lots WHERE flower_id=p_flower FOR UPDATE;
       IF NOT FOUND THEN RETURN NULL; END IF;
       RETURN jsonb_build_object('sold',true);
      END $$;
  `);
  for (const [file, names] of [
    ["20261010000200_storage_curing", ["kq_storage_method", "kq_storage_create_lot", "kq_storage_after_verdict"]],
    ["20261010000300_storage_capacity", ["kq_storage_container", "kq_storage_initialize", "kq_storage_remaining", "kq_storage_harvest_units", "kq_storage_allocate", "kq_storage_overflow_offer"]],
    ["20261012000300_kq_warehouse_storage", ["kq_is_warehouse_flower"]],
    ["20261012000500_kq_warehouse_service_zones", ["kq_warehouse_reserved_storage_units", "kq_warehouse_packed_stock_units", "kq_warehouse_pending_shortage_units", "kq_warehouse_validate_service_change", "kq_warehouse_sync_containers"]],
    ["20261018000500_kq_postharvest_quality", ["kq_storage_container_quality_bonus", "kq_storage_settle", "kq_storage_condition"]],
  ] as const) for (const name of names) await db.exec(definition(file, name));
  await db.exec("ALTER FUNCTION public.kq_storage_create_lot(UUID) RENAME TO kq_storage_create_lot_without_capacity");
  await db.exec(definition("20261010000300_storage_capacity", "kq_storage_create_lot"));
  await db.exec(readFileSync("supabase/migrations/20261010000700_storage_curing_six_hours.sql", "utf8"));
  await db.exec(definition("20261012000200_kq_warehouse_run_integration", "kq_validate_warehouse_run_start"));
  await db.exec("ALTER FUNCTION public.kq_validate_warehouse_run_start(UUID,UUID,JSONB) RENAME TO kq_validate_warehouse_run_start_v1");
  await db.exec(definition("20261013000100_kq_zone_cultures", "kq_validate_warehouse_run_start"));
  await db.exec(definition("20260906000200_kq_random_duel_open_matching", "rpc_kq_enqueue_random_battle"));
  // The production allocator already keeps warehouse overflow out of auto-sale.
  await db.exec(`DO $$ DECLARE body TEXT; fragment TEXT; BEGIN
    body:=pg_get_functiondef('public.kq_storage_allocate(uuid,text,boolean)'::REGPROCEDURE);
    fragment:='capacity:=jsonb_build_object(''totalUnits'',total,''allocations'',allocations,''overflowDeadlineAt'',deadline);';
    EXECUTE replace(body,fragment,fragment||' IF public.kq_is_warehouse_flower(p_flower) THEN capacity:=capacity||jsonb_build_object(''automaticOverflowSale'',false,''overflowDeadlineAt'',NULL); END IF;');
    END $$;
    CREATE TRIGGER kq_storage_after_verdict AFTER INSERT OR UPDATE OF status,burned_at ON public.kq_flowers
     FOR EACH ROW WHEN(NEW.status::TEXT='burned' AND NEW.burned_at IS NOT NULL) EXECUTE FUNCTION public.kq_storage_after_verdict();
  `);
  if (seedHistory) {
    historical = await fixture("burned");
    oldState = (await state(historical.flower)).state;
    waiting = await fixture("locked");
    oldReady = await fixture();
  }
  await db.exec(readFileSync("supabase/migrations/20261029000300_kq_curing_before_jury.sql", "utf8"));
  // The snapshot composition uses the exact production wrapper; this fixture
  // isolates the stock/jury transaction and doesn't carry the business mill.
  await db.exec(`ALTER TABLE public.kq_equipment_wallets ADD COLUMN IF NOT EXISTS created_at timestamptz;
    CREATE TABLE IF NOT EXISTS public.kq_commerce_accounts(user_id uuid, business_started_at timestamptz);
    CREATE FUNCTION public.kq_storage_prepare_state(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN END;$$;
    CREATE FUNCTION public.kq_storage_snapshot(uuid,boolean) RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;`);
  await db.exec(readFileSync("supabase/migrations/20261120000100_kq_village_calendar_origin.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/20261208001600_kq_drying_transfer.sql", "utf8"));
}

beforeAll(async () => {
  db = new PGlite();
  await installStorageFixture(db);
}, 30_000);
afterAll(async () => { await db?.close(); });

describe("SQL harvest → storage → jury lifecycle", () => {
  it("stores a harvested flower immediately, reserves real containers once and gates all status transitions until ready", async () => {
    const f = await fixture();
    const lot = (await state(f.flower)).state;
    expect(lot.preJury).toBe(true);
    expect(Date.parse(lot.readyAt) - Date.parse(lot.curingStartedAt)).toBe(6 * 3_600_000);
    expect(lot.capacity).toMatchObject({ totalUnits: 1000, allocations: [{ containerCode: "GLASS-1L", quantity: 2, storedUnits: 1000 }], automaticOverflowSale: false, overflowDeadlineAt: null });
    await expect(prepare(f.user, f.flower)).rejects.toThrow("kq_curing_required");
    await expect(db.query("UPDATE public.kq_flowers SET status='locked' WHERE id=$1", [f.flower])).rejects.toThrow("kq_curing_required");
    await expect(db.query("UPDATE public.kq_flowers SET status='burned',burned_at=now() WHERE id=$1", [f.flower])).rejects.toThrow("kq_curing_required");
    const shortage = await db.query<{ units: string }>("SELECT public.kq_warehouse_pending_shortage_units($1) AS units", [f.user]);
    expect(Number(shortage.rows[0].units)).toBe(0);
  });
  it("leaves new manual lots at the dryer, confirms full capacity and starts affinage only once", async () => {
    const owner = id();
    const cycle = { dryingClimate: { version: 2 }, dryingReadyAt: "2020-01-01T10:00:00Z" };
    const f = await fixture("available", cycle, 60, owner);
    const existing = await fixture("available", cycle, 10, owner);
    const second = await fixture("available", cycle, 60, owner);
    const early = await fixture("available", { ...cycle, dryingReadyAt: "2090-01-01T10:00:00Z" }, 60, owner);
    const move = async (flower: string, user = owner) => (await db.query<{ receipt: { flowerId: string; units: number; transferredAt: string } }>(
      "SELECT public.rpc_kq_transfer_dried_lot($1,$2) AS receipt", [user, flower])).rows[0].receipt;
    const pending = async () => (await db.query<{ pending: Array<{ flowerId: string; units: number }> }>(
      "SELECT public.rpc_kq_warehouse_storage_state($1)->'dryingTransfers' AS pending", [owner])).rows[0].pending;
    expect(await state(f.flower)).toBeUndefined();
    expect((await pending()).map(x => x.flowerId)).toEqual(expect.arrayContaining([f.flower, second.flower, early.flower]));
    await expect(prepare(owner, f.flower)).rejects.toThrow("kq_storage_required");
    await expect(move(early.flower)).rejects.toThrow("drying_transfer_not_ready");
    await expect(move(f.flower, id())).rejects.toThrow("drying_transfer_unavailable");
    await db.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true)", [owner]);
    await db.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',2)", [owner]);
    await move(existing.flower);
    const retained = await state(existing.flower);
    const capacity = (await db.query<{ total: number; used: number; reserved: number }>(`
      SELECT public.kq_warehouse_storage_capacity_units($1)::int AS total,
        (SELECT sum(original_units)::int FROM public.kq_storage_lots WHERE user_id=$1) AS used,
        public.kq_warehouse_reserved_storage_units($1)::int AS reserved`, [owner])).rows[0];
    expect(capacity).toEqual({total:1000,used:100,reserved:500});
    expect(capacity.total-capacity.reserved).toBe(500);
    await expect(move(f.flower)).rejects.toThrow("drying_transfer_no_space");
    expect(await state(f.flower)).toBeUndefined();
    await db.query("UPDATE kq_storage_containers SET quantity=3 WHERE user_id=$1", [owner]);
    const receipt = await move(f.flower);
    expect(receipt).toMatchObject({ flowerId: f.flower, units: 600 });
    const inStorage = await state(f.flower);
    expect(inStorage.state.dryingTransfer).toEqual(receipt);
    expect(receipt.transferredAt).toBe(inStorage.state.curingStartedAt);
    expect(inStorage.state.capacity).toMatchObject({ totalUnits: 600, allocations: [{ storedUnits: 600, quantity: 2 }] });
    expect(await move(f.flower)).toEqual(receipt);
    expect(await state(f.flower)).toEqual(inStorage);
    expect(await state(existing.flower)).toEqual(retained);
    await expect(move(second.flower)).rejects.toThrow("drying_transfer_no_space");
    expect(await state(second.flower)).toBeUndefined();
    expect((await pending()).map(x => x.flowerId)).not.toContain(f.flower);
    expect((await pending()).map(x => x.flowerId)).toContain(second.flower);
    await expect(prepare(owner, f.flower)).rejects.toThrow("kq_curing_required");
    const roles = (await db.query<{ name: string; allowed: boolean }>(`SELECT name,has_function_privilege(name,
      'public.rpc_kq_transfer_dried_lot(uuid,uuid)','EXECUTE') AS allowed
      FROM unnest(ARRAY['anon','authenticated','service_role']) name`)).rows;
    expect(roles.map(role => role.allowed)).toEqual([false,false,true]);
  });
  it("incorporates the exact same acquired quality as TypeScript once, preserving the original harvest and six-hour clock", async () => {
    const f = await fixture();
    await mature(f.flower);
    const original = (await state(f.flower)).state;
    const prepared = await prepare(f.user, f.flower);
    const lot = (await state(f.flower)).state;
    const expected = applyKqStorageToJury(original, stats, Date.parse(lot.juryApplied!.at));
    expect(prepared.battleStats).toEqual(expected.stats);
    expect({ ...lot.juryApplied, at: new Date(lot.juryApplied!.at).toISOString() }).toEqual(expected.lot.juryApplied);
    expect(lot.baseline).toEqual(original.baseline);
    expect(lot.readyAt).toBe(original.readyAt);
    expect(await prepare(f.user, f.flower)).toEqual(prepared);
    expect((await state(f.flower)).state).toEqual(lot);
    await db.query("UPDATE public.kq_flowers SET status='locked' WHERE id=$1", [f.flower]);
    expect((await state(f.flower)).state).toEqual(lot);
  });
  it("gates the actual queue RPC before consuming its queue slot and freezes its jury evidence at entry", async () => {
    const f = await fixture();
    await expect(db.query("SELECT public.rpc_kq_enqueue_random_battle($1,$2)", [f.user, f.flower])).rejects.toThrow("kq_curing_required");
    expect((await db.query("SELECT * FROM public.kq_random_battle_queue WHERE owner_id=$1", [f.user])).rows).toEqual([]);
    await mature(f.flower);
    const result = (await db.query<{ result: { matchStatus: string } }>("SELECT public.rpc_kq_enqueue_random_battle($1,$2) AS result", [f.user, f.flower])).rows[0].result;
    expect(result.matchStatus).toBe("queued");
    expect((await state(f.flower)).state.juryApplied?.stats).toEqual(Object.fromEntries(Object.keys(stats).map(key => [key, 69])));
    expect((await db.query<{ result: { availableFlowerCount: number; curingFlowerCount: number } }>("SELECT public.rpc_kq_jury_readiness($1) AS result", [f.user])).rows[0].result)
      .toEqual({ availableFlowerCount: 0, curingFlowerCount: 0 });
  });
  it("keeps the final jury score authoritative for trade, without curing twice or starting another wait", async () => {
    const f = await fixture();
    await mature(f.flower);
    await prepare(f.user, f.flower);
    const original = (await state(f.flower)).state;
    await db.query("UPDATE public.kq_flowers SET status='burned',burned_at=now() WHERE id=$1", [f.flower]);
    const lot = (await state(f.flower)).state;
    const projection = (await db.query<{ result: { stage: string; qualityDelta: number; conditionScore: number }; time: string }>(
      "SELECT public.kq_storage_condition($1,7.2,date_trunc('milliseconds',now())) AS result,date_trunc('milliseconds',now())::TEXT AS time", [lot])).rows[0];
    expect(projection.result).toMatchObject({ stage: "ready", qualityDelta: 0, conditionScore: 7.2 });
    expect(projectKqStorageLot(lot, Date.parse(projection.time), 7.2).conditionScore).toBe(7.2);
    expect(lot.readyAt).toBe(original.readyAt);
    expect(lot.curingStartedAt).toBe(original.curingStartedAt);
    expect(lot.capacity?.automaticOverflowSale).toBe(true);
    expect(Date.parse(lot.capacity!.overflowDeadlineAt!) - Date.parse(projection.time)).toBeGreaterThan(3_590_000);
  });
  it("blocks both manual and automatic surplus sales before the jury and exposes no premature offer", async () => {
    const f = await fixture();
    await mature(f.flower);
    await db.query("UPDATE public.kq_storage_lots SET state=jsonb_set(state,'{capacity,allocations}','[]') WHERE flower_id=$1", [f.flower]);
    await expect(db.query("SELECT public.kq_storage_sell_overflow($1,false)", [f.flower])).rejects.toThrow("storage_jury_required");
    expect((await db.query<{ result: null }>("SELECT public.kq_storage_sell_overflow($1,true) AS result", [f.flower])).rows[0].result).toBeNull();
    expect((await db.query<{ result: null }>("SELECT public.kq_storage_overflow_offer($1,state,0) AS result FROM public.kq_storage_lots WHERE flower_id=$2", [f.user, f.flower])).rows[0].result).toBeNull();
  });
  it("preserves archived storage, lets already locked historical duels finish and starts available backfill without inventing past exposure", async () => {
    expect((await state(historical.flower)).state).toEqual(oldState);
    expect(await state(waiting.flower)).toBeUndefined();
    await db.query("UPDATE public.kq_flowers SET status='burned',burned_at=now() WHERE id=$1", [waiting.flower]);
    expect((await state(waiting.flower)).state.preJury).toBe(false);
    expect((await state(oldReady.flower)).state).toMatchObject({ preJury: true, exposure: { aromaWeightedMs: 0, chemistryWeightedMs: 0 } });
  });
  it("uses the server maturity clock for readiness and never exposes private preparation helpers", async () => {
    const f = await fixture();
    const readiness = async () => (await db.query<{ result: { availableFlowerCount: number; curingFlowerCount: number } }>("SELECT public.rpc_kq_jury_readiness($1) AS result", [f.user])).rows[0].result;
    expect(await readiness()).toEqual({ availableFlowerCount: 0, curingFlowerCount: 1 });
    await mature(f.flower);
    expect(await readiness()).toEqual({ availableFlowerCount: 1, curingFlowerCount: 0 });
    await expect(prepare(id(), f.flower)).rejects.toThrow("kq_flower_unavailable");
    for (const role of ["anon", "authenticated", "service_role"]) {
      const permission = (await db.query<{ entry: boolean; helper: boolean; readiness: boolean }>(`SELECT
        has_function_privilege($1,'public.rpc_kq_prepare_flower_jury(uuid,uuid)','EXECUTE') AS entry,
        has_function_privilege($1,'public.kq_storage_prepare_jury(uuid,jsonb)','EXECUTE') AS helper,
        has_function_privilege($1,'public.rpc_kq_jury_readiness(uuid)','EXECUTE') AS readiness`, [role])).rows[0];
      expect(permission).toEqual({ entry: role === "service_role", helper: false, readiness: role === "service_role" });
    }
  });

  it("carries the same timed crop through care, explicit harvest, drying, trim, jury and one weighed stock entry", async () => {
    const user = id(), flower = id(), run = id();
    const origin = "2026-01-02T03:04:05.000Z";
    const profile = getKqBuddieCultivationProfile("HH2026-022", 2);
    const cycle = createKqCultureCycle({ profile, businessStartedAt: origin, plantedAt: Date.parse(origin) });
    let game = startKqGame(901, { varietyCode: profile.buddieCode, startingXp: 12, cultivationProfile: profile, cultureCycle: cycle });
    for (const [index, event] of cycle.events.entries()) {
      const now = Date.parse(event.opensAt);
      if (index < 4) game = performKqBasicCare(game);
      game = getKqCultureCycleBoundary(game, now)!.state;
      assertKqCultureCycleAction(game, "roll", now);
      const rolled = rollKqDice(game);
      game = recordKqCultureCycleAction(rolled, resolveKqStage(rolled), "resolve", now);
      expect(game.cultureCycle?.events[index].status).toBe("resolved");
    }
    expect(game.harvestGrams).toBeUndefined();
    expect(game.care?.history.some(event => event.kind === "intervention")).toBe(true);
    const harvestAt = Date.parse(cycle.events[4].opensAt);
    game = recordKqCultureCycleAction(game, advanceKqStage(game), "advance", harvestAt);
    const driedAt = Date.parse(game.cultureCycle!.dryingReadyAt!);
    expect(() => assertKqCultureCycleAction(game, "roll", driedAt - 1)).toThrow("séchoir");
    assertKqCultureCycleAction(game, "roll", driedAt);
    game = advanceKqStage(resolveKqStage(rollKqDice(game)));
    expect(game.phase).toBe("complete");
    expect(game.harvestGrams).toBeGreaterThan(0);
    const harvested = createKqFlower(game);

    const trimFile = "20261107000200_kq_staff_trim";
    const trimSql = readFileSync(`supabase/migrations/${trimFile}.sql`, "utf8");
    await db.exec("CREATE SCHEMA auth; CREATE TABLE auth.users(id UUID PRIMARY KEY);");
    await db.exec(trimSql.slice(trimSql.indexOf("CREATE TABLE public.kq_staff_trim_lots"), trimSql.indexOf("CREATE FUNCTION public.kq_staff_trim_after_harvest")));
    for (const name of ["kq_staff_trim_after_harvest", "kq_staff_apply_trim", "kq_staff_assert_trim"] as const) {
      await db.exec(definition(trimFile, name));
    }
    await db.exec("CREATE TRIGGER aaa_kq_staff_trim_after_harvest AFTER INSERT ON public.kq_flowers FOR EACH ROW EXECUTE FUNCTION public.kq_staff_trim_after_harvest();");
    await db.query("INSERT INTO auth.users VALUES($1)", [user]);
    await db.query("INSERT INTO public.kq_runs(id,user_id,state,status,completed_at) VALUES($1,$2,$3,'completed',now())", [run, user, game]);
    await db.query(`INSERT INTO public.kq_flowers(id,owner_id,run_id,variety_code,variety_name,battle_stats,status,quality)
      VALUES($1,$2,$3,$4,$5,$6,'available',$7)`, [flower, user, run, game.varietyCode, game.varietyName, harvested.stats, game.quality]);
    const stock = async () => (await db.query<{ rows: number; units: number }>(`SELECT count(*)::int AS rows,
      sum(original_units)::int AS units FROM public.kq_storage_lots WHERE flower_id=$1`, [flower])).rows[0];
    const mass = Math.round(game.harvestGrams! * 10);
    expect(await stock()).toEqual({ rows: 1, units: mass });
    await expect(prepare(user, flower)).rejects.toThrow("kq_curing_required");
    await db.query("SELECT public.kq_staff_apply_trim($1,$2,'{}')", [user, { flowerId: flower, work: 6, qualityDelta: 1, mode: "manual" }]);
    await db.query("SELECT public.kq_staff_assert_trim($1)", [flower]);
    await mature(flower);
    const { battleStats } = await prepare(user, flower);
    const contestant = { ...harvested, stats: battleStats };
    const jury = resolveKqBattle(lockKqBattle(contestant, createKqOpponent(703, { rulesVersion: 3 }), 703), 703);
    expect(jury.rounds.length).toBeGreaterThan(0);
    await db.query("UPDATE public.kq_flowers SET status='burned',burned_at=now() WHERE id=$1", [flower]);
    await db.query("SELECT public.kq_storage_create_lot($1)", [flower]);
    expect(await stock()).toEqual({ rows: 1, units: mass });
  });
});

// One account, bed, run and flower throughout. The engine is driven with
// explicit clock instants. SQL uses an isolated fixture, not the HTTP/auth layer.
it("replays one new bed from empty through incident, drying, one stock transfer and the next sowing", async () => {
  const farm = new PGlite();
  const read = (file: string) => readFileSync(`supabase/migrations/${file}.sql`, "utf8");
  const user = id(), run = id(), flower = id(), nextRun = id();
  const zone = "bac";
  try {
    await installWarehouseCareFixture(farm, { cleaning: true, network: true });
    const calendar = read("20261205001600_kq_culture_play_windows");
    for (const fn of ["kq_retime_culture_deadline", "kq_game_elapsed_deadline"]) {
      const sql = calendar.match(new RegExp(`CREATE FUNCTION public\\.${fn}\\([\\s\\S]*?\\$\\$;`))?.[0];
      if (!sql) throw new Error(`Missing ${fn}`);
      await farm.exec(sql);
    }
    await farm.exec("CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$");
    for (const file of ["20261208000700_kq_medium_recipes", "20261208000400_kq_tco_workbench", "20261208000800_kq_seed_kit_recipes",
      "20261208000900_kq_passive_olla", "20261208001100_kq_terralba_containers", "20261208001700_kq_terralba_biochar",
      "20261209000100_kq_living_beds", "20261209000200_kq_living_bed_blends", "20261209000300_kq_bed_capacity_guidance",
      "20261209000400_kq_jardiflo_and_retire_fabric_pots", "20261209000500_kq_require_prepared_new_living_beds"]) await farm.exec(read(file));
    await installStorageFixture(farm, true);
    // The test fixes the independently provisioned rack's capacity at 1 kg.
    await farm.exec("CREATE FUNCTION public.kq_warehouse_drying_capacity_grams(jsonb) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT 1000';");
    // Install drying's real state-freezing trigger. The fixture lacks the
    // app-facing run RPC and the commercial post-harvest quality trigger.
    await farm.exec(read("20261208001400_kq_drying_climate").split("-- Carry the frozen quality adjustment")[0] + "COMMIT;");
    await farm.exec(read("20261208001500_kq_drying_load"));

    const plan = createKqWarehouseStarter();
    const plot = plan.zones[0];
    plan.optionInventory = [{ code: "SIM-SUBSTRATE-01", quantity: 1 }];
    Object.assign(plot, { id: zone, name: "Zone 01", active: true, x: 3, y: 4, width: 1, height: 1, optionCodes: ["SIM-SUBSTRATE-01"] });
    const profile = getKqBuddieCultivationProfile("HH2026-022", 2);
    const warehouse = getKqWarehouseRunSnapshot(plan, 1, zone);
    const origin = "2024-01-02T03:04:05.000Z";
    const cycle = createKqCultureCycle({ profile, businessStartedAt: origin, plantedAt: Date.parse(origin) });
    const initial = startKqGame(901, { warehouse, varietyCode: profile.buddieCode, startingXp: 12, cultivationProfile: profile, cultureCycle: cycle });
    const settings = { heat: false, dehumidify: false, airflow: true };
    await farm.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,108065)", [user]);
    await farm.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)", [user, { ...plan, zones: [plot], postHarvestLayout: 1, serviceZones: plan.serviceZones, dryingClimate: settings }]);
    await farm.query("INSERT INTO kq_medium_ingredient_stock VALUES($1,'TERREAUH10',125000)", [user]);

    // Call the actual Next route handlers; replace only identity, limits
    // and the Supabase transport. The two whitelisted RPCs execute in this DB.
    bridge.session.mockResolvedValue({ customerId: user, customer: { email: "fixture@example.test" } });
    bridge.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      try {
        const result = name === "rpc_kq_medium"
          ? await farm.query<{ data: unknown }>("SELECT rpc_kq_medium($1,$2,$3) data", [args.p_user_id, args.p_request_key, args.p_command])
          : name === "rpc_kq_transfer_dried_lot"
            ? await farm.query<{ data: unknown }>("SELECT rpc_kq_transfer_dried_lot($1,$2) data", [args.p_user_id, args.p_flower_id])
            : null;
        if (!result) throw new Error(`Unexpected fixture RPC: ${name}`);
        return { data: result.rows[0].data, error: null };
      } catch (error) { return { data: null, error: { message: (error as Error).message } }; }
    });
    const post = (path: string, body: object, account = user) => new Request(`http://localhost/api/arena/placard/${path}`, {
      method: "POST", headers: { "content-type": "application/json", [KQ_MEDIUM_ACCOUNT]: account }, body: JSON.stringify(body),
    });
    const medium = async (command?: object, key = command ? id() : null) => {
      const response = command ? await postMedium(post("warehouse/medium", { ...command, requestKey: key })) : await getMedium(new Request("https://example.test/api/arena/placard/warehouse/medium"));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("no-store");
      return await response.json() as KqMediumSnapshot;
    };
    const sow = async (runId: string, seed: KqGameState) => (await farm.query<{ state: KqGameState }>(`INSERT INTO kq_runs
      (id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
      VALUES($1,$2,$3,$4,now(),75,now()) RETURNING state`, [runId, user, zone, seed])).rows[0].state;
    const save = async (game: KqGameState, status = "active") => (await farm.query<{ state: KqGameState }>(
      "UPDATE kq_runs SET state=$2,status=$3 WHERE id=$1 RETURNING state", [run, game, status])).rows[0].state;

    await expect(sow(run, initial)).rejects.toThrow("kq_bed_unfilled");
    const fill = { action: "bed-fill", zoneId: zone, expectedArea: 1, expectedCents: 6450 };
    const command = id();
    const wrongAccount = await postMedium(post("warehouse/medium", { ...fill, requestKey: command }, id()));
    expect(wrongAccount.status).toBe(409);
    expect((await medium()).cashCents).toBe(108065);
    const [filled, replay] = await Promise.all([medium(fill, command), medium(fill, command)]);
    expect(filled.cashCents).toBe(101615);
    expect(replay.cashCents).toBe(filled.cashCents);
    expect(replay.livingSoil!.beds.bac).toMatchObject({ volumeMl: 250000, cycles: 0 });
    let game = await sow(run, initial);
    await expect(sow(nextRun, initial)).rejects.toThrow("kq_bed_needs_care");

    const incident = seedKqIncident(createKqIncidentState(0), { id: "fixture-incident", zoneId: zone, cause: "MITES", day: 0 });
    const pressured = advanceKqIncidents(incident, 5, []);
    const treated = advanceKqIncidents(queueKqIncidentIntervention(pressured, {
      id: "fixture-response", incidentId: "fixture-incident", action: "CARE-PHYTOSEIULUS", roll: "critical",
    }), 9, []);
    game = await save({ ...game, incidentSimulation: treated });
    const observed = publicKqIncidentRun(game).incidentView;
    expect(observed!.recent).toHaveLength(1);
    expect(observed!.impact.yieldLoss).toBeGreaterThan(0);

    for (const event of cycle.events) {
      const at = Date.parse(event.opensAt);
      game = getKqCultureCycleBoundary(game, at)!.state;
      assertKqCultureCycleAction(game, "roll", at);
      const rolled = rollKqDice(game);
      game = await save(recordKqCultureCycleAction(rolled, resolveKqStage(rolled), "resolve", at));
    }
    expect(game.harvestGrams).toBeUndefined();
    const harvestAt = Date.parse(cycle.events[4].opensAt);
    game = await save(recordKqCultureCycleAction(game, advanceKqStage(game), "advance", harvestAt));
    expect(game.cultureCycle!.dryingClimate).toMatchObject({ version: 2, ...settings });
    const dryingReadyAt = Date.parse(game.cultureCycle!.dryingReadyAt!);
    expect(dryingReadyAt).toBeGreaterThan(harvestAt);
    expect(() => assertKqCultureCycleAction(game, "roll", dryingReadyAt - 1)).toThrow("séchoir");
    assertKqCultureCycleAction(game, "roll", dryingReadyAt);
    const finalRoll = rollKqDice(game);
    const withoutIncident = advanceKqStage(resolveKqStage({ ...finalRoll, incidentSimulation: undefined }));
    game = await save(advanceKqStage(resolveKqStage(finalRoll)), "completed");
    expect(game.harvestGrams).toBeGreaterThan(0);
    expect(game.harvestGrams).toBeLessThan(withoutIncident.harvestGrams!);
    const earned = createKqFlower(game);
    await farm.query(`INSERT INTO kq_flowers(id,owner_id,run_id,variety_code,variety_name,battle_stats,status,quality)
       VALUES($1,$2,$3,$4,$5,$6,'available',$7)`, [flower, user, run, game.varietyCode, game.varietyName, earned.stats, game.quality]);

    const pending = async () => (await farm.query<{ lots: { flowerId: string }[] }>(
      "SELECT public.rpc_kq_warehouse_storage_state($1)->'dryingTransfers' AS lots", [user])).rows[0].lots;
    const requestMove = () => postStorage(post("storage", { action: "transfer-dried", flowerId: flower }));
    const move = async () => {
      const response = await requestMove();
      expect(response.status).toBe(200);
      return await response.json() as { flowerId: string; units: number; transferredAt: string };
    };
    expect(await pending()).toMatchObject([{ flowerId: flower }]);
    await farm.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true)", [user]);
    const denied = await requestMove();
    expect(denied.status).toBe(400);
    expect(await denied.json()).toMatchObject({ error: expect.stringContaining("Il reste au Séchoir") });
    expect(await pending()).toMatchObject([{ flowerId: flower }]);
    await farm.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',20)", [user]);
    const [moved, same] = await Promise.all([move(), move()]);
    expect(same).toEqual(moved);
    expect(moved).toMatchObject({ flowerId: flower, units: Math.round(game.harvestGrams! * 10) });
    expect(await pending()).toEqual([]);
    const stock = await farm.query<{ lot: KqStorageLot }>("SELECT state AS lot FROM kq_storage_lots WHERE user_id=$1 AND flower_id=$2", [user, flower]);
    expect(stock.rows).toHaveLength(1);
    expect(stock.rows[0].lot.curingStartedAt).toBe(moved.transferredAt);

    await expect(sow(nextRun, initial)).rejects.toThrow("kq_bed_needs_care");
    const afterHarvest = await medium();
    const bed = afterHarvest.livingSoil!.beds.bac;
    expect(bed).toMatchObject({ cycles: 1, reserve: 2, careDue: true, volumeMl: 250000 });
    const maintained = await medium({ action: "bed-tidy", zoneId: zone, expectedRevision: bed.revision, cover: true });
    expect(maintained.cashCents).toBe(filled.cashCents);
    expect(maintained.inventory.TERREAUH10).toBe(filled.inventory.TERREAUH10);
    expect((await sow(nextRun, initial)).varietyCode).toBe(initial.varietyCode);
    expect((await medium()).livingSoil!.beds.bac).toMatchObject({ cycles: 1, reserve: 2, careDue: false, volumeMl: 250000 });
    if (process.env.KQ_REHEARSAL_REPORT === "1") {
      process.stdout.write(JSON.stringify({ cashCents: filled.cashCents, volumeMl: bed.volumeMl, harvestGrams: game.harvestGrams,
        sameFinalDiceWithoutIncidentGrams: withoutIncident.harvestGrams, incidentLossPercent: observed!.impact.yieldLoss,
        dryingMinutes: (dryingReadyAt - harvestAt) / 60000, storedUnits: moved.units, cycles: 1, reseeded: true }) + "\n");
    }
  } finally {
    bridge.session.mockReset();
    bridge.rpc.mockReset();
    await farm.close();
  }
}, 30_000);

it("queues newly completed campaign members independently without moving old lots or bypassing the shared room", async () => {
  const owner = id(), campaign = id(), first = id(), second = id();
  const earlyFlower = id(), lateFlower = id();
  // This bench uses the actual migration functions and the existing storage
  // allocator. The fixture fixes the installed sizes and baseline quality.
  await db.exec(`ALTER TABLE public.kq_runs ADD COLUMN campaign_id uuid;
    CREATE TABLE public.kq_staff_accounts(user_id uuid PRIMARY KEY,state jsonb);
    CREATE TABLE public.kq_player_equipment(user_id uuid,equipment_code text,level integer);
    CREATE FUNCTION public.kq_warehouse_drying_capacity_grams(jsonb) RETURNS numeric LANGUAGE sql IMMUTABLE AS 'SELECT 1000';
    CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$;
    CREATE FUNCTION public.kq_processing_machine_before_production(uuid,text[]) RETURNS timestamp with time zone LANGUAGE sql AS $$SELECT now()$$;
    CREATE FUNCTION public.kq_warehouse_stock_units(uuid) RETURNS numeric LANGUAGE sql AS $$SELECT 0::numeric$$;
    CREATE FUNCTION public.kq_warehouse_postharvest_profile(jsonb,jsonb DEFAULT NULL) RETURNS jsonb
      LANGUAGE sql AS $$SELECT '{"dryingQualityBonus":0,"storageQualityBonus":0,"containerQualityBonus":0,"climateQualityBonus":0,"aromaRateFactor":60,"chemistryRateFactor":60,"curingBonusWeightedMs":0}'::jsonb$$;
    CREATE FUNCTION public.kq_warehouse_postharvest_profile_v1(jsonb) RETURNS jsonb
      LANGUAGE sql AS $$SELECT public.kq_warehouse_postharvest_profile($1)$$;
    `);
  const gameClock = "20261205001600_kq_culture_play_windows";
  for (const fn of ["kq_retime_culture_deadline", "kq_game_elapsed_deadline"])
    await db.exec(definition(gameClock, fn));
  await db.exec(definition("20261013000100_kq_zone_cultures", "kq_zone_reserved_harvest"));
  await db.exec("ALTER FUNCTION public.kq_warehouse_reserved_storage_units(uuid,uuid) RENAME TO kq_warehouse_reserved_storage_before_production;");
  for (const fn of ["kq_staff_production_reservation", "kq_staff_production_run_guard", "kq_staff_production_facility"])
    await db.exec(definition("20261110000100_kq_staff_production", fn).replace("public.kq_processing_machine_available(p_user,", "public.kq_processing_machine_before_production(p_user,"));
  await db.exec("ALTER FUNCTION public.kq_staff_production_facility(uuid) RENAME TO kq_staff_production_facility_before_equipment;");
  await db.exec(definition("20261110000100_kq_staff_production", "kq_warehouse_reserved_storage_units"));
  await db.exec(definition("20261018000700_kq_postharvest_quality_tiers", "kq_storage_postharvest_lot"));
  const dryClimate = readFileSync("supabase/migrations/20261208001400_kq_drying_climate.sql", "utf8");
  await db.exec(dryClimate.split("-- Carry the frozen quality adjustment")[0] + "COMMIT;");
  const qualityPatch = dryClimate.slice(dryClimate.indexOf(" body:=pg_get_functiondef('public.kq_storage_postharvest_lot()'"), dryClimate.indexOf("REVOKE ALL ON FUNCTION"));
  await db.exec("DO $migration$ DECLARE body text; anchor text; BEGIN " + qualityPatch);
  await db.exec("CREATE TRIGGER kq_storage_postharvest_lot BEFORE INSERT OR UPDATE OF state ON public.kq_storage_lots FOR EACH ROW EXECUTE FUNCTION public.kq_storage_postharvest_lot();");
  await db.exec(readFileSync("supabase/migrations/20261208001500_kq_drying_load.sql", "utf8"));
  const historicalBefore = await state(historical.flower);
  await db.exec(readFileSync("supabase/migrations/20261209000600_kq_shared_postharvest_routes.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/20261213141000_kq_harvest_origin.sql", "utf8"));
  expect(await state(historical.flower)).toEqual(historicalBefore);

  await db.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)", [owner, { floor: {}, postHarvestLayout: 1,
    serviceZones: [{ kind: "drying" }], dryingClimate: { heat: false, dehumidify: false, airflow: true } }]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,10000)", [owner]);
  await db.exec("CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users(id UUID PRIMARY KEY);");
  await db.query("INSERT INTO auth.users VALUES($1)", [owner]);
  const complete = async (run: string, flower: string, grams: number) => {
    const zone=run===first?"est":"ouest";
    const area=run===first?1:2;
    const base = { phase: "resolved", stageIndex: 5, campaign: { id: campaign },
      warehouse: { zoneId:zone, activeAreaM2:area, zones:[{id:zone,name:zone==="est"?"Bac Est":"Bac Ouest"}],
        estimatedHarvestGrams: grams, sourceState: {} },
      livingBedFlowerProfile:{ zoneId:"est",area:1,terpenes:6,cannabinoids:4 } };
    await db.query("INSERT INTO kq_runs(id,user_id,campaign_id,state,status,warehouse_zone_id) VALUES($1,$2,$3,$4,'active',$5)", [run, owner, campaign, base, zone]);
    const frozen = (await db.query<{ state: { campaignDrying: { climate: { load: { estimatedDryGrams: number }; baseMinutes: number }; harvestedAt: string; readyAt: string } } }>(
      "UPDATE kq_runs SET state=$2,status='completed',completed_at=now() WHERE id=$1 RETURNING state",
      [run, { ...base, phase: "complete", harvestGrams: grams }])).rows[0].state.campaignDrying;
    await db.query("INSERT INTO kq_flowers(id,owner_id,run_id,variety_code,variety_name,battle_stats,status) VALUES($1,$2,$3,'KQ','Campagne',$4,'available')",
      [flower, owner, run, stats]);
    return frozen;
  };
  // Keep the actual shared-queue effect and jury gate; advance only fixture clocks.
  const sharedTrim = "20261108000100_kq_shared_trim";
  const sharedTrimSql = readFileSync(`supabase/migrations/${sharedTrim}.sql`, "utf8");
  await db.exec(sharedTrimSql.slice(sharedTrimSql.indexOf("ALTER TABLE public.kq_staff_trim_lots"), sharedTrimSql.indexOf("CREATE OR REPLACE FUNCTION")));
  await db.exec(definition(sharedTrim, "kq_staff_apply_trim"));
  await db.exec(definition(sharedTrim, "kq_staff_trim_after_harvest"));
  const trimGuard = readFileSync("supabase/migrations/20261107000200_kq_staff_trim.sql", "utf8");
  const trimPatch = trimGuard.slice(trimGuard.indexOf("CREATE FUNCTION pg_temp.kq_staff_trim_patch"), trimGuard.indexOf("SELECT pg_temp.kq_staff_trim_patch"));
  await db.exec(trimPatch.replace("CREATE FUNCTION", "CREATE OR REPLACE FUNCTION"));
  await db.exec(trimGuard.slice(trimGuard.indexOf("SELECT pg_temp.kq_staff_trim_patch('public.kq_storage_prepare_jury"), trimGuard.indexOf("CREATE OR REPLACE FUNCTION public.rpc_kq_jury_readiness")));
  const small = await complete(first, earlyFlower, 60), large = await complete(second, lateFlower, 850);
  expect(small.climate).toMatchObject({ load: { estimatedDryGrams: 60 }, baseMinutes: 360 });
  expect(large.climate).toMatchObject({ load: { estimatedDryGrams: 850 }, baseMinutes: 450 });
  await db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{dryingClimate,heat}','true')||$2 WHERE user_id=$1", [owner,{
   activeZoneId:"ouest",zones:[{id:"est",name:"Zone renommée"},{id:"ouest",name:"Zone récente"}],
  }]);
  await db.query("UPDATE kq_runs SET state=state-'campaignDrying' WHERE id=$1", [first]);
  expect((await db.query("SELECT state->'campaignDrying' AS drying FROM kq_runs WHERE id=$1", [first])).rows[0]).toEqual({ drying: small });
  const queued = async () => (await db.query<{ pending: { flowerId: string; units: number; source: string }[] }>("SELECT public.kq_drying_pending_transfers($1) AS pending", [owner])).rows[0].pending;
  const occupied = async () => (await db.query<{ grams: number }>("SELECT public.kq_staff_shared_drying_grams($1)::int AS grams", [owner])).rows[0].grams;
  expect(await queued()).toEqual(expect.arrayContaining([
    expect.objectContaining({ flowerId: earlyFlower, units: 600, source: "campaign",origin:{source:"campaign",zoneId:"est",zoneName:"Bac Est",areaM2:1} }),
    expect.objectContaining({ flowerId: lateFlower, units: 8500, source: "campaign",origin:{source:"campaign",zoneId:"ouest",zoneName:"Bac Ouest",areaM2:2} }),
  ]));
  expect(await state(earlyFlower)).toBeUndefined();
  expect(await occupied()).toBe(910);
  const moveCampaign = async () => (await db.query<{ receipt: { flowerId: string; units: number; transferredAt: string } }>("SELECT rpc_kq_transfer_dried_lot($1,$2) AS receipt", [owner, earlyFlower])).rows[0].receipt;
  await expect(moveCampaign()).rejects.toThrow("drying_transfer_not_ready");
  // Move only the first member's persisted deadline in the fixture, standing
  // in for the passage of time without bypassing the transfer guard itself.
  await db.exec("ALTER TABLE kq_runs DISABLE TRIGGER kq_freeze_campaign_drying;");
  await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{campaignDrying,readyAt}',to_jsonb(now()-interval '1 minute')) WHERE id=$1", [first]);
  await db.exec("ALTER TABLE kq_runs ENABLE TRIGGER kq_freeze_campaign_drying;");
  await db.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true)", [owner]);
  await db.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',1)", [owner]);
  await expect(moveCampaign()).rejects.toThrow("drying_transfer_no_space");
  await db.query("UPDATE kq_storage_containers SET quantity=2 WHERE user_id=$1", [owner]);
  const receipt = await moveCampaign();
  expect(receipt).toMatchObject({ flowerId: earlyFlower, units: 600 });
  const result = await state(earlyFlower);
  expect(result.state.postHarvest?.dryingQualityBonus).toBe(.15);
  expect(result.state.origin).toEqual({source:"campaign",zoneId:"est",zoneName:"Bac Est",areaM2:1});
  expect(Date.parse(result.state.harvestedAt)).toBe(Date.parse(small.harvestedAt));
  expect(await moveCampaign()).toEqual(receipt);
  expect(await state(earlyFlower)).toEqual(result);
  expect(await state(lateFlower)).toBeUndefined();
  expect(await occupied()).toBe(850);
  expect((await db.query<{ grams: number }>("SELECT (public.kq_staff_production_facility_before_equipment($1)->>'reservedDryingGrams')::numeric::int AS grams", [owner])).rows[0].grams).toBe(850);

  await db.query("INSERT INTO kq_staff_accounts VALUES($1,$2)", [owner, { production: {
    facility: { dryingCapacityGrams: 80, storageCapacityGrams: 15, zoneId: "staff" }, settings: { enabled: true },
  } }]);
  await expect(db.query("UPDATE kq_warehouse_layouts SET state=jsonb_set(state,'{dryingClimate,heat}','false') WHERE user_id=$1", [owner]))
    .rejects.toThrow("staff_production_occupied");
  await db.exec("CREATE TRIGGER aaa_staff_production_run_guard BEFORE INSERT OR UPDATE OF status ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_staff_production_run_guard();");
  await expect(db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,status) VALUES($1,$2,'another',$3,'active')", [id(), owner, { warehouse: { estimatedHarvestGrams: 71 } }]))
    .rejects.toThrow("staff_production_capacity");
  const moveSecondMember = () => db.query<{ receipt: { flowerId: string; units: number; transferredAt: string } }>(
    "SELECT rpc_kq_transfer_dried_lot($1,$2) AS receipt", [owner, lateFlower]).then(result => result.rows[0].receipt);
  await expect(moveSecondMember()).rejects.toThrow("drying_transfer_not_ready");
  await db.exec("ALTER TABLE kq_runs DISABLE TRIGGER kq_freeze_campaign_drying;");
  await db.query("UPDATE kq_runs SET state=jsonb_set(state,'{campaignDrying,readyAt}',to_jsonb(now()-interval '1 minute')) WHERE id=$1", [second]);
  await db.exec("ALTER TABLE kq_runs ENABLE TRIGGER kq_freeze_campaign_drying;");
  await db.query("UPDATE kq_storage_containers SET quantity=19 WHERE user_id=$1", [owner]);
  await expect(moveSecondMember()).rejects.toThrow("drying_transfer_no_space");
  await db.query("UPDATE kq_storage_containers SET quantity=20 WHERE user_id=$1", [owner]);
  const secondReceipt = await moveSecondMember();
  expect(secondReceipt).toMatchObject({ flowerId: lateFlower, units: 8500 });
  expect(await moveSecondMember()).toEqual(secondReceipt);
  expect(await state(earlyFlower)).toEqual(result);
  expect((await state(lateFlower)).state.curingStartedAt).toBe(secondReceipt.transferredAt);
  expect((await state(lateFlower)).state.origin).toEqual({source:"campaign",zoneId:"ouest",zoneName:"Bac Ouest",areaM2:2});
  expect(await queued()).toEqual([]);
  expect(await occupied()).toBe(0);
  expect((await db.query("SELECT COUNT(*)::int AS count FROM kq_storage_lots WHERE user_id=$1", [owner])).rows[0]).toEqual({ count: 2 });

  const finishSomeTrim = (flowerId: string, work: number) => db.query(
    "SELECT public.kq_staff_apply_trim($1,$2,'{}')", [owner, { flowerId, work, qualityDelta: 1, mode: "manual", unit: "g" }]);
  const trimGrams = async (flowerId: string) => (await db.query<{ completed: number }>(
    "SELECT completed_grams::float8 AS completed FROM public.kq_staff_trim_lots WHERE flower_id=$1", [flowerId])).rows[0].completed;
  const setCuringElapsed = (flowerId: string) => db.query(
    "UPDATE public.kq_storage_lots SET state=jsonb_set(state,'{readyAt}',to_jsonb(now()-interval '1 minute')) WHERE flower_id=$1", [flowerId]);
  // One finishes trim first; the other finishes affinage first.
  await finishSomeTrim(earlyFlower, 60);
  await expect(prepare(owner, earlyFlower)).rejects.toThrow("kq_curing_required");
  expect(await trimGrams(lateFlower)).toBe(0);
  await setCuringElapsed(lateFlower);
  await expect(prepare(owner, lateFlower)).rejects.toThrow("staff_trim_required");
  await finishSomeTrim(lateFlower, 50);
  await expect(prepare(owner, lateFlower)).rejects.toThrow("staff_trim_required");
  expect(await trimGrams(earlyFlower)).toBe(60);
  await setCuringElapsed(earlyFlower);
  const earlyEvidence = await prepare(owner, earlyFlower);
  expect(earlyEvidence.battleStats.appearance).toBeGreaterThan(0);
  await expect(prepare(id(), earlyFlower)).rejects.toThrow();
  await finishSomeTrim(lateFlower, 800);
  expect(await trimGrams(lateFlower)).toBe(850);
  expect((await prepare(owner, lateFlower)).battleStats.appearance).toBeGreaterThan(0);
  expect(await prepare(owner, earlyFlower)).toEqual(earlyEvidence);
  expect((await state(earlyFlower)).state.dryingTransfer).toEqual(receipt);
  expect((await state(lateFlower)).state.dryingTransfer).toEqual(secondReceipt);
  expect((await db.query("SELECT sum(original_units)::int AS units FROM kq_storage_lots WHERE user_id=$1", [owner])).rows[0]).toEqual({ units: 9100 });


}, 30_000);

it("keeps a net and a rack distinct across absence, trim and transfer to storage", async () => {
  const dir = mkdtempSync(join(tmpdir(), "kq-mixed-dryer-"));
  let bench = new PGlite(dir);
  const migration = (name: string) => readFileSync(`supabase/migrations/${name}.sql`, "utf8");
  const owner = id();
  const net = { run: id(), flower: id(), method: "net-dry-trim", grams: 800 };
  const rack = { run: id(), flower: id(), method: "rack-wet-trim", grams: 1000 };
  const startAt = Date.parse("2026-01-10T08:00:00Z");
  const iso = (ms: number) => new Date(ms).toISOString();
  const msHour = 3600000;
  const tick = (ms: number) => bench.query("UPDATE public.test_dryer_clock SET now_at=$1", [iso(ms)]);
  const value = async <T>(sql: string, args: unknown[] = []) =>
    (await bench.query<{value: T}>(sql, args)).rows[0].value;
  const launch = async (lot: typeof net, ms: number) => {
    const old = {stageIndex:4, phase:"resolved", warehouse:{estimatedHarvestGrams:lot.grams}};
    await bench.query("INSERT INTO kq_runs(id,user_id,state,status,warehouse_zone_id) VALUES($1,$2,$3,'active','bac')", [lot.run, owner, old]);
    return value<{dryingReadyAt: string; dryingMethod: {preparationMinutes:number}; dryingAir:{stillCells:number}}>(
      "UPDATE kq_runs SET state=$2 WHERE id=$1 RETURNING state->'cultureCycle' AS value",
      [lot.run, {...old, stageIndex:5, phase:"prepare", requestedDryingMethod:lot.method,
        ...(lot.run === net.run ? { rulesVersion:3, farmObservationVersion:1, harvestMassReceiptPending:1, varietyCode:"KQ" } : {}),
        cultureCycle:{harvestedAt:iso(ms), spedUpAt:iso(ms), dryingReadyAt:iso(ms+2*msHour)}}]);
  };
  const read = (run: string) => value<{changes:number; incurredLostGrams:number; projectedLostGrams:number; profile:{stillCells:number;humidity:KqDryerHumidity;ambientHumidity?:KqDryerHumidity}}>(
    "SELECT rpc_kq_dryer_journal_preview($1,$2) AS value", [owner, run]);
  const settle = (lot: typeof net, lost: number) => bench.transaction(async tx => {
    await tx.query(`UPDATE kq_runs SET status='completed', completed_at=now(),
      state=jsonb_set(state||jsonb_build_object('phase','complete','harvestGrams',$2::numeric),
      '{cultureCycle,spoiledDryGrams}',to_jsonb($3::numeric)) WHERE id=$1`,
    [lot.run, Math.round((lot.grams-lost)*10)/10, lost]);
    await tx.query(`INSERT INTO kq_flowers(id,owner_id,run_id,variety_code,variety_name,battle_stats,status)
      VALUES($1,$2,$3,'KQ','Lot mixte',$4,'available')`, [lot.flower, owner, lot.run, stats]);
  });
  const queued = () => value<{flowerId:string;units:number}[]>(
    "SELECT public.kq_drying_pending_transfers($1) AS value", [owner]);
  const move = (flower: string) => value<{flowerId:string;units:number;transferredAt:string}>(
    "SELECT public.rpc_kq_transfer_dried_lot($1,$2) AS value", [owner, flower]);
  const trim = (flower: string) => value<{grams:number;ready:boolean}>(
    "SELECT jsonb_build_object('grams',completed_grams,'ready',completed_at IS NOT NULL) AS value FROM kq_staff_trim_lots WHERE flower_id=$1", [flower]);
  try {
    await installStorageFixture(bench, false, false);
    await bench.exec(`ALTER TABLE kq_runs ADD COLUMN campaign_id uuid, ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
      CREATE TABLE public.test_dryer_clock(now_at timestamptz NOT NULL);
      INSERT INTO public.test_dryer_clock VALUES('2026-01-10T08:00:00Z');
      CREATE TABLE public.kq_staff_trim_lots(flower_id uuid PRIMARY KEY,user_id uuid,total_grams numeric,
        completed_grams numeric,completed_work numeric,mode text,completed_at timestamptz);
      CREATE FUNCTION public.kq_staff_production_reservation(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT null::jsonb';
      CREATE FUNCTION public.kq_warehouse_device(code text) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
        SELECT jsonb_build_object('kind','drying','zoneLayout',jsonb_build_object('unitsPerM2',1,'capacityGramsPerUnit',
          CASE code WHEN 'SJ-DRYIT90' THEN 1000 WHEN 'SIM-DRYING-02' THEN 2500 ELSE 0 END))
      $$;`);
    const pull = (file: string, name: string) => bench.exec(definition(file, name));
    const fixtureFns = [
      ["20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_drying_capacity_grams"],
      ["20261108000100_kq_shared_trim", "kq_staff_trim_after_harvest"],
      ["20261209000600_kq_shared_postharvest_routes", "kq_freeze_campaign_drying"],
      ["20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_catalog_projection"],
      ["20261012000900_kq_warehouse_equipment_tiers", "kq_warehouse_validate_catalog_change"],
    ];
    for (const [file, name] of fixtureFns) await pull(file, name);
    await bench.exec(`CREATE TRIGGER kq_trim_receipt AFTER INSERT ON public.kq_flowers
      FOR EACH ROW EXECUTE FUNCTION public.kq_staff_trim_after_harvest();`);
    const climate = migration("20261208001400_kq_drying_climate");
    await bench.exec(climate.split("-- Carry the frozen quality adjustment")[0] + "COMMIT;");
    await bench.exec(migration("20261208001500_kq_drying_load"));
    // Same transfer-function edit as the shared routes migration, omitting unrelated staff functions.
    await bench.exec(definition("20261208001600_kq_drying_transfer", "rpc_kq_transfer_dried_lot")
      .replace("CREATE FUNCTION", "CREATE OR REPLACE FUNCTION")
      .replace("(source#>>'{cultureCycle,dryingReadyAt}')::timestamptz", "public.kq_drying_transfer_ready_at(source)::timestamptz"));
    for (const name of ["kq_drying_transfer_ready_at", "kq_drying_requires_transfer", "kq_drying_pending_transfers"])
      await pull("20261209000600_kq_shared_postharvest_routes", name);
    for (const file of [
      "20261209000700_kq_manual_drying_methods", "20261209000800_kq_dryer_appliances",
      "20261209000900_kq_dryer_extraction", "20261209001000_kq_dryer_spatial_airflow",
      "20261209001200_kq_dryer_thermostat", "20261209001300_kq_dryer_humidity_curve",
    ]) await bench.exec(migration(file));
    await pull("20261209001100_kq_dryer_extension", "kq_dryer_extension_bays");
    await bench.exec(migration("20261209001400_kq_dryer_local_heat"));
    await bench.exec(migration("20261209183000_kq_dryer_heat_humidity"));
    await bench.exec(migration("20261210070000_kq_live_dryer_air_journal"));
    await bench.exec(migration("20261218121000_kq_harvest_mass_receipt"));
    await bench.exec(`CREATE OR REPLACE FUNCTION public.kq_dryer_journal_now() RETURNS timestamptz
      LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT now_at FROM public.test_dryer_clock $$;`);
    const layout = {postHarvestLayout:1, dryingApplianceLayout:1, floor:{columns:10,rows:10},
      dryingClimate:{temperatureC:18, heat:false, airflow:true, dehumidify:false},
      equipment:[{code:"SJ-DRYIT90",quantity:1},{code:"SIM-DRYING-02",quantity:1},{code:"KQ-DRY-FAN",quantity:1}],
      serviceZones:[
        {id:"net",kind:"drying",deviceCode:"SJ-DRYIT90",width:1,height:1,x:2,y:2},
        {id:"rack",kind:"drying",deviceCode:"SIM-DRYING-02",width:1,height:1,x:5,y:2},
        {id:"fan",kind:"drying",deviceCode:"KQ-DRY-FAN",width:1,height:1,x:7,y:3},
      ]};
    await bench.query("INSERT INTO kq_warehouse_layouts(user_id,state) VALUES($1,$2)", [owner, layout]);
    await bench.query("INSERT INTO kq_storage_accounts(user_id,capacity_initialized) VALUES($1,true)", [owner]);
    await bench.query("INSERT INTO kq_storage_containers VALUES($1,'GLASS-1L',40)", [owner]);
    const netCycle = await launch(net, startAt);
    const mass = createKqHarvestMassReceipt({lotId:net.run,zoneId:"bac",varietyCode:"KQ",harvestedAt:iso(startAt)},net.grams);
    const record = () => value("SELECT rpc_kq_record_harvest_mass_receipt($1,$2,(SELECT updated_at FROM kq_runs WHERE id=$2),$3) AS value", [owner,net.run,mass]);
    expect(await Promise.all([record(),record()])).toEqual([mass,mass]);
    const netAlone = await read(net.run);
    await tick(startAt + msHour/6);
    const rackCycle = await launch(rack, startAt + msHour/6);
    expect(netCycle).toMatchObject({dryingMethod:{preparationMinutes:0},dryingAir:{stillCells:1}});
    expect(rackCycle).toMatchObject({dryingMethod:{preparationMinutes:30},dryingAir:{stillCells:0}});
    const netReady = Date.parse(netCycle.dryingReadyAt), rackReady = Date.parse(rackCycle.dryingReadyAt);
    expect(rackReady).toBeLessThan(netReady);
    const tryLoad = (lot: typeof net, grams: number, when = startAt+msHour) =>
      launch({...lot,run:id(),flower:id(),grams}, when);
    await expect(tryLoad(net,201)).rejects.toThrow("kq_drying_method_no_space");
    await expect(tryLoad(rack,1501)).rejects.toThrow("kq_drying_method_no_space");
    // During the rack's 10 real minutes of wet-trim it reserves capacity
    // but does not yet contribute to this experimental room projection.
    const activeLoadAt = (at: number) => value<number>(`
      SELECT coalesce(sum((r.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::int),0)::int AS value
      FROM kq_dryer_air_journal j JOIN kq_runs r ON r.id=j.run_id AND r.user_id=j.user_id
      WHERE j.user_id=$1 AND j.drying_start<=$2 AND $2<j.drying_end AND r.status='active'`, [owner,iso(at)]);
    const installed = await value<number>(`
      SELECT (kq_drying_method_capacity(state,'net-dry-trim')
        +kq_drying_method_capacity(state,'rack-wet-trim'))::int AS value FROM kq_warehouse_layouts WHERE user_id=$1`, [owner]);
    const beforeRack = await activeLoadAt(startAt + msHour/6);
    expect(beforeRack).toBe(800);
    await tick(startAt + 8*msHour);
    const withRack = await activeLoadAt(startAt + 8*msHour);
    expect(withRack).toBe(1800);
    const netBesideRack = await read(net.run);
    expect(netBesideRack.profile).toEqual(netAlone.profile);
    expect(netBesideRack.projectedLostGrams).toBe(netAlone.projectedLostGrams);
    const rackBesideNet = await read(rack.run);
    expect(installed).toBe(3500);
    const volume = 250;
    const trial = async (grams: number, dehumidify = false, exhaust = false) => {
      const curve = await value<KqDryerHumidity>("SELECT kq_dryer_humidity_projection($1,$2,$3,$4,$5) AS value",
        [grams, installed, volume, dehumidify, exhaust]);
      expect(curve).toEqual(projectKqDryerHumidity(grams, installed, volume, dehumidify, exhaust));
      return curve;
    };
    const airTrial = {
      currentNetAlone: netAlone.profile.ambientHumidity ?? netAlone.profile.humidity,
      currentNetWithRack: netBesideRack.profile.ambientHumidity ?? netBesideRack.profile.humidity,
      currentRackWithNet: rackBesideNet.profile.ambientHumidity ?? rackBesideNet.profile.humidity,
      netOnly: await trial(beforeRack),
      mixed: await trial(withRack),
      fullRack: await trial(3200),
      exhaust: await trial(withRack, false, true),
      dehumidifier: await trial(withRack, true),
    };
    const plan: KqWarehouseState = { ...createKqWarehouseStarter(), ...layout,
      postHarvestLayout: 1, dryingApplianceLayout: 1, floor:{columns:10,rows:10},
      serviceZones: layout.serviceZones.map(zone => ({...zone, kind:"drying", name:zone.id})),
    };
    const manual = (cycle: unknown) => ({ stageIndex:5, phase:"prepare", cultureCycle:cycle as KqCultureCycle });
    const readForecast = (at: number, current = plan, runs = [manual(netCycle), manual(rackCycle)]) =>
      getKqDryerRoomForecast(current, runs, at);
    const rackStarts = startAt + msHour/3;
    expect(readForecast(rackStarts-1)).toMatchObject({status:"forecast", lots:1, grams:beforeRack, humidity:airTrial.netOnly});
    expect(readForecast(rackStarts)).toMatchObject({status:"forecast", lots:2, grams:withRack, humidity:airTrial.mixed});
    expect(readForecast(rackStarts, {...plan, dryingClimate:{...plan.dryingClimate!,exhaust:true}})).toEqual(readForecast(rackStarts));
    const withExtract = {...plan, dryingClimate:{...plan.dryingClimate!,exhaust:true},
      serviceZones:[...plan.serviceZones!,{id:"extract",name:"Extracteur",kind:"drying" as const,deviceCode:"KQ-DRY-EXTRACT",x:9,y:9,width:1,height:1}]};
    expect(readForecast(rackStarts, withExtract)).toMatchObject({status:"forecast", humidity:airTrial.exhaust});
    expect(readForecast(rackStarts, plan, [manual(netCycle), manual(undefined)])).toEqual({status:"unavailable"});
    expect(getKqDryerRoomForecast(plan, [{...manual(undefined),campaignId:"campaign"}],rackStarts)).toEqual({status:"empty"});
    const employee={id:"staff-confirmed",grams:175,stage:"drying" as const,route:"flower" as const,
      dryingStartedAt:new Date(rackStarts-1000).toISOString(),readyAt:new Date(rackStarts+1000).toISOString()};
    const legacy={...employee,id:"staff-no-confirmed-room",dryingStartedAt:undefined};
    expect(getKqDryerRoomForecast(plan,[manual(netCycle),manual(rackCycle)],rackStarts,[employee,employee,legacy]))
      .toMatchObject({status:"forecast",grams:withRack+175,lots:3,staffLots:1});
    expect(getKqDryerRoomForecast(plan,[],rackStarts+1000,[employee])).toEqual({status:"empty"});
    expect(airTrial.mixed.peak).toBeGreaterThan(airTrial.netOnly.peak);
    expect(airTrial.mixed.end).toBeGreaterThan(airTrial.netOnly.end);
    expect(airTrial.fullRack.peak).toBeGreaterThan(airTrial.mixed.peak);
    expect(airTrial.exhaust.peak).toBeLessThan(airTrial.mixed.peak);
    expect(airTrial.dehumidifier.end).toBeLessThan(airTrial.mixed.end);
    const moved = {...layout, serviceZones:layout.serviceZones.map(z=>z.id==="fan"?{...z,x:3}:z)};
    await bench.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [owner, moved]);
    await bench.query("UPDATE kq_warehouse_layouts SET state=$2 WHERE user_id=$1", [owner, moved]);
    const savedNet = await read(net.run), savedRack = await read(rack.run);
    expect(savedNet).toMatchObject({changes:1, profile:{stillCells:0}});
    expect(savedNet.projectedLostGrams).toBeGreaterThan(0);
    expect(savedNet.projectedLostGrams).toBe(savedNet.incurredLostGrams);
    expect(savedRack).toMatchObject({changes:0, projectedLostGrams:0, profile:{stillCells:0}});
    expect(await queued()).toEqual([]);
    await bench.close();
    bench = new PGlite(dir);
    // Closed game while both lots were drying; return as the rack becomes ready.
    await tick(rackReady);
    expect(await activeLoadAt(rackReady-1)).toBe(withRack);
    expect(await activeLoadAt(rackReady)).toBe(beforeRack);
    const savedCycles = await bench.query<{cycle:KqCultureCycle}>(
      "SELECT state->'cultureCycle' AS cycle FROM kq_runs WHERE user_id=$1 AND id IN($2,$3) AND status='active'",
      [owner,net.run,rack.run]);
    const afterReload = savedCycles.rows.map(({cycle})=>manual(cycle));
    expect(readForecast(rackReady-1, plan, afterReload)).toMatchObject({status:"forecast", lots:2, humidity:airTrial.mixed});
    const onlyNet = readForecast(rackReady, plan, afterReload);
    expect(onlyNet).toMatchObject({status:"forecast", lots:1, humidity:airTrial.netOnly});
    expect(await read(net.run)).toMatchObject({changes:1, projectedLostGrams:savedNet.projectedLostGrams});
    expect(await read(rack.run)).toMatchObject({...savedRack, elapsedPpm:1000000});
    await expect(settle(net, savedNet.projectedLostGrams)).rejects.toThrow("kq_cycle_drying");
    await settle(rack, 0);
    expect(await queued()).toEqual([expect.objectContaining({flowerId:rack.flower, units:10000})]);
    expect(await trim(rack.flower)).toEqual({grams:1000,ready:true});
    await expect(tryLoad(rack,1501,rackReady)).rejects.toThrow("kq_drying_method_no_space");
    const rackReceipt = await move(rack.flower);
    expect(rackReceipt).toMatchObject({flowerId:rack.flower,units:10000});
    expect(await move(rack.flower)).toEqual(rackReceipt);
    expect(readForecast(rackReady, plan, [manual(netCycle)])).toEqual(onlyNet);
    expect(await queued()).toEqual([]);
    await expect(tryLoad(rack,1501,rackReady)).resolves.toBeDefined();
    await expect(tryLoad(net,201,rackReady)).rejects.toThrow("kq_drying_method_no_space");

    await tick(netReady + 2*msHour);
    await expect(settle(net, 0)).rejects.toThrow("kq_dryer_spoilage_invalid");
    await settle(net, savedNet.projectedLostGrams);
    expect(await trim(net.flower)).toEqual({grams:0,ready:false});
    expect(await trim(rack.flower)).toEqual({grams:1000,ready:true});
    await expect(tryLoad(net,201,netReady)).rejects.toThrow("kq_drying_method_no_space");
    const netReceipt = await move(net.flower);
    expect(netReceipt).toMatchObject({flowerId:net.flower,units:Math.round((800-savedNet.projectedLostGrams)*10)});
    expect(await move(net.flower)).toEqual(netReceipt);
    const frozen = await value("SELECT state->'harvestMassReceipt' AS value FROM public.kq_runs WHERE id=$1", [net.run]);
    expect(frozen).toEqual(mass);
    const balance = reconcileKqHarvestMass(mass, savedNet.projectedLostGrams, netReceipt.units/10);
    expect(balance).toMatchObject({freshGrams:mass.initialFreshGrams, evaporatedWaterGrams:mass.initialWaterGrams,
      spoiledDryGrams:savedNet.projectedLostGrams, transferableDryGrams:netReceipt.units/10});
    expect(await queued()).toEqual([]);
    await expect(tryLoad(net,201,netReady)).resolves.toBeDefined();
    expect(await value<number>("SELECT count(*)::int AS value FROM kq_storage_lots WHERE user_id=$1", [owner])).toBe(2);
    if (process.env.KQ_MIXED_DRYER_EVIDENCE) {
      writeFileSync(process.env.KQ_MIXED_DRYER_EVIDENCE, JSON.stringify({
        netCycle, rackCycle, savedNet, savedRack, netReceipt, rackReceipt, airTrial,
        afterAbsence: iso(rackReady),
      }, null, 2));
    }
  } finally {
    await bench.close();
    rmSync(dir, {recursive:true,force:true});
  }
}, 30_000);

it("raccorde le jury individuel au lot passé par le vrai transfert et à la note de conservation",async()=>{
 await db.exec("CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users(id uuid PRIMARY KEY);");
 const hasTrim=(await db.query<{present:boolean}>("SELECT to_regclass('public.kq_staff_trim_lots') IS NOT NULL present")).rows[0].present;
 if(!hasTrim){
  const name="20261107000200_kq_staff_trim",sql=readFileSync(`supabase/migrations/${name}.sql`,"utf8");
  await db.exec(sql.slice(sql.indexOf("CREATE TABLE public.kq_staff_trim_lots"),sql.indexOf("CREATE FUNCTION public.kq_staff_trim_after_harvest")));
  for(const fn of ["kq_staff_trim_after_harvest","kq_staff_apply_trim","kq_staff_assert_trim"])await db.exec(definition(name,fn));
  await db.exec("CREATE TRIGGER aaa_kq_staff_trim_after_harvest AFTER INSERT ON public.kq_flowers FOR EACH ROW EXECUTE FUNCTION public.kq_staff_trim_after_harvest();");
 }
 const owner=id();
 await db.query("INSERT INTO auth.users VALUES($1)",[owner]);
 const next=await fixture("available",{dryingClimate:{version:2},dryingReadyAt:"2020-01-01T10:00:00Z"},60,owner);
 const other=await fixture("available",undefined,10,owner);
 await db.query("UPDATE public.kq_storage_containers SET quantity=4 WHERE user_id=$1",[owner]);
 await db.query("SELECT public.rpc_kq_transfer_dried_lot($1,$2)",[owner,next.flower]);
 const original=await state(next.flower),otherBefore=await state(other.flower);
 await db.exec(`CREATE SCHEMA IF NOT EXISTS auth; CREATE TABLE IF NOT EXISTS auth.users(id uuid PRIMARY KEY);
  CREATE FUNCTION public.rpc_kq_commerce_state(p_user_id uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{"rawFlowerIds":[]}''::jsonb';`);
 // Load the native prepare definition (its current schema is outside this fixture).
 await db.exec(definition("20260923001000_kq_production_expansion","rpc_kq_prepare_market_lot"));
 await db.exec(readFileSync("supabase/migrations/20261211173100_kq_individual_jury.sql","utf8"));
 const jury=async()=>(await db.query<{receipt:{units:number;score_tenths:number;stats:typeof stats}}>(
  "SELECT public.rpc_kq_confirm_individual_jury($1,$2) receipt",[owner,next.flower])).rows[0].receipt;
 await expect(jury()).rejects.toThrow("staff_trim_required");
 expect(await state(next.flower)).toEqual(original);
 await db.query("SELECT public.kq_staff_apply_trim($1,$2,'{}')",[owner,{flowerId:next.flower,work:6,qualityDelta:1,mode:"manual"}]);
 await expect(jury()).rejects.toThrow("kq_curing_required");
 await mature(next.flower);
 const matured=await state(next.flower);
 const receipt=await jury(),judged=await state(next.flower);
 expect(receipt.units).toBe(600);
 expect(receipt.stats).toEqual(applyKqStorageToJury(matured.state,{...stats,appearance:stats.appearance+1},Date.parse(judged.state.juryApplied!.at)).stats);
 expect(await jury()).toEqual(receipt);
 expect(await state(next.flower)).toEqual(judged);
 expect(await state(other.flower)).toEqual(otherBefore);
 expect(judged.state.capacity).toEqual(matured.state.capacity);
 expect((await db.query("SELECT status,burned_at FROM public.kq_flowers WHERE id=$1",[next.flower])).rows[0]).toEqual({status:"available",burned_at:null});
 expect((await db.query("SELECT public.rpc_kq_commerce_state($1)->'rawFlowerIds' ids",[owner])).rows[0]).toEqual({ids:[next.flower]});
},30_000);
