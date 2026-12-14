import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { makeRoomLifeDb } from "../../scripts/fixtures/warehouse-room-life-db.mjs";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { createKqWarehouseEmpty, getKqWarehouseQuote, getKqWarehouseRunSnapshot } from "./kanab-quest-warehouse";
import { projectKqRoomCropAdjustment } from "./kq-room-life-crop";
import { advanceKqStage, resolveKqStage, startKqGame } from "./kanab-quest-game";
import { getKqWarehouseRemovalQuote, removeKqWarehouseZone, type KqLightResaleQuote } from "./kanab-quest-warehouse-condition";
import { quoteKqWarehouseEnergy } from "./kanab-quest-warehouse-run";
import { createKqCultureCycle } from "./kanab-quest-culture-cycle";
import { KQ_LEGACY_GAME_DAY_MS, KQ_FAST_GAME_DAY_MS } from "./kanab-quest-game-clock";

const clock = Date.UTC(2026, 0, 1);
const user = "24ff626a-97fc-4cca-9e2d-aa7b322105aa";
const other = "77f06fc2-95e3-4f4b-9fed-e7af20642f84";
const run = "920eb9e9-9b1b-444e-9ef4-67f3a12de590";
const run2 = "b61426ed-060e-49f4-a47e-87e10528e0cf";
const at = (hours: number, dayMs = KQ_LEGACY_GAME_DAY_MS) =>
  new Date(clock + hours * dayMs / 24).toISOString();
const profile = (n: number) => getKqBuddieCultivationProfile(`HH2026-${String(n).padStart(3, "0")}`, 2);
const cycle = (n: number, accelerated = false) => createKqCultureCycle({
  profile: profile(n), businessStartedAt: at(0), plantedAt: clock, accelerated,
});
const code = "MH-TS1000", zone = "north";
const lamp = (id: string, area: string | null, meter = true) => ({
  id, kind: "device" as const, code, quantity: 1, zoneId: area, wearPercent: 0, purchaseUnitCents: 15999,
  ...(meter ? { lightMeter: 1 as const } : {}),
});
const plan = { floor: { columns: 10, rows: 10 }, zones: [
  { id: zone, name: "Nord", x: 0, y: 0, width: 3, height: 2, active: true, lightingCode: code, airCode: "SJ-DF16E350" },
  { id: "south", name: "Sud", x: 0, y: 3, width: 1, height: 1, active: true, lightingCode: code, airCode: "SJ-DF16E350" },
] };
const state = (n: number, extra: object = {}, accelerated = false) => ({
  cultivationProfile: profile(n), cultureCycle: cycle(n, accelerated),
  warehouse: { version: 2, zoneId: zone }, stageIndex: 0, ...extra,
});
let db: PGlite;
const removalFunction = "pg_get_functiondef('public.kq_work_inner_warehouse_remove_zone(uuid,uuid,jsonb,integer,jsonb,jsonb,jsonb,jsonb,integer)'::regprocedure)";
let originalRemovalFunction: string;
beforeAll(async () => {
  db = await makeRoomLifeDb({ irrigationRemovalGuard: true });
  originalRemovalFunction = String(await scalar(removalFunction));
  await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL);");
  await db.exec(readFileSync(new URL("../../supabase/migrations/20261214063000_kq_room_life_preview.sql", import.meta.url), "utf8"));
  await db.exec(`CREATE TABLE public.light_clock(t timestamptz NOT NULL); INSERT INTO public.light_clock VALUES ('${at(0)}');
   CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz VOLATILE LANGUAGE sql SET search_path='' AS $$ SELECT t FROM public.light_clock $$;`);
  for (const who of [user, other]) {
    await db.query("INSERT INTO auth.users VALUES($1)", [who]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)", [who]);
  }
}, 30_000);
afterAll(async () => { if (db) await db.close(); });

it("conserve le contrôle de placement d'irrigation déjà en service", async () => {
  const price = "floor((a->>'purchaseUnitCents')::NUMERIC*(a->>'quantity')::NUMERIC*(100-(a->>'wearPercent')::NUMERIC)/100)";
  const next = String(await scalar(removalFunction));
  expect(originalRemovalFunction).toContain("OR p_next_state->'stationPlacements' IS DISTINCT FROM (CASE");
  expect(originalRemovalFunction).toContain("WHERE link IS DISTINCT FROM to_jsonb(removed_zone->>'id')");
  expect(next).toBe(originalRemovalFunction.replace(price,
    "coalesce((public.kq_light_resale_condition(p_user_id,a,public.kq_room_life_now())->>'resaleCents')::numeric,\n  "+price+")"));
});

async function scalar(sql: string, ...args: unknown[]) {
  return (await db.query<{ value: string | boolean | null }>(`select ${sql} as value`, args)).rows[0].value;
}
async function hours(landmark: string, id = "a", who = user) {
  const x = await scalar("public.kq_light_meter_observe($1,$2,$3)",who,id,landmark);
  return x === null ? null : Number(x) / 600;
}
async function time(h: number) { await db.query("UPDATE public.light_clock SET t=$1",[at(h)]); }

it("intègre les calendriers du moteur, y compris accélération et intervalles fractionnaires", async () => {
  for (const [n, expected] of [[11,1392],[1,1698]]) {
    for (const accelerated of [false,true]) {
      const c = cycle(n,accelerated);
      const args = [c.plantedAt,c.events[2].opensAt,c.plantedAt,c.events[4].opensAt,c.spedUpAt ?? null];
      expect(Number(await scalar("public.kq_light_on_seconds($1,$2,$3,$4,$5)", ...args))/600).toBe(expected);
    }
  }
  const ageCycle = cycle(3, true);
  expect(profile(3).development.flowering).toBe("age");
  expect(Number(await scalar("public.kq_light_on_seconds($1,$2,$3,$4,$5,$6)",
    ageCycle.plantedAt,ageCycle.events[2].opensAt,ageCycle.plantedAt,ageCycle.events[4].opensAt,ageCycle.spedUpAt,18))/600).toBe(1386);
  expect(Number(await scalar("public.kq_light_on_seconds($1,$2,$3,$4,$5)",
    at(0),at(44*24,KQ_FAST_GAME_DAY_MS),at(17,KQ_FAST_GAME_DAY_MS),at(19,KQ_FAST_GAME_DAY_MS),at(0)))/600).toBe(1);
  // One phase transition through the global clock speed change.
  const transition = at(12 + (44*24-12)/3), end = at(12 + (94*24-12)/3);
  const x = await scalar("public.kq_light_on_seconds($1,$2,$3,$4,$5)",at(0),transition,at(0),end,at(12));
  expect(Number(x)/600).toBeCloseTo(1392,4);
  expect(await scalar("public.kq_light_on_seconds($1,$2,$3,$4,$5)",at(0),null,at(0),at(24),null)).toBeNull();
});

it("suit les exemplaires depuis les écritures du jeu, sans ouverture d'écran, et s'arrête hors service", async () => {
  const assets = [lamp("a",zone),lamp("b",zone),lamp("c","south"),lamp("ancien",zone,false)];
  await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)", [user, JSON.stringify(plan),JSON.stringify(assets)]);
  await db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,'active',$4)", [run,user,zone,JSON.stringify(state(11))]);
  const late = at(94*24);
  expect(await hours(late)).toBe(1392);
  expect(await hours(late,"b")).toBe(1392);
  expect(await hours(late,"c")).toBe(0);
  expect(await hours(late,"ancien")).toBeNull();
  expect(await hours(late,"a",other)).toBeNull();
  expect(Number(await scalar("(select used_seconds from public.kq_light_meter_trial where user_id=$1 and asset_id='a')",user))).toBe(0);
  await time(14);
  await db.query("UPDATE public.kq_runs SET state=state||'{\"powerOutage\":true}' WHERE id=$1",[run]);
  expect(await hours(at(40))).toBe(14);
  await time(22);
  await db.query("UPDATE public.kq_runs SET state=state||'{\"powerOutage\":false}' WHERE id=$1",[run]);
  await time(29);
  await db.query("UPDATE public.kq_warehouse_layouts SET culture_assets=$2 WHERE user_id=$1",[user,JSON.stringify([lamp("a",null),...assets.slice(1)])]);
  expect(await hours(at(45))).toBe(19);
  expect(await hours(at(45),"b")).toBe(32);
  await time(32);
  await db.query("UPDATE public.kq_warehouse_layouts SET culture_assets=$2 WHERE user_id=$1",[user,JSON.stringify(assets)]);
  expect(await hours(at(45))).toBe(29);
  await time(54);
  const before = await hours(at(54));
  await db.query("UPDATE public.kq_runs SET state=state||'{\"stageIndex\":5}' WHERE id=$1",[run]);
  expect(await hours(at(94*24))).toBe(before);
  await db.query("UPDATE public.kq_runs SET state=state||'{\"stageIndex\":5}' WHERE id=$1",[run]);
  expect(await hours(at(94*24))).toBe(before);
  const ageStart = at(54);
  const c = createKqCultureCycle({profile:profile(3),businessStartedAt:at(0),plantedAt:Date.parse(ageStart)});
  await db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,'active',$4)",[run2,user,zone,JSON.stringify(state(3,{cultureCycle:c}))]);
  expect(await hours(ageStart)).toBe(before);
  await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds-3600 WHERE user_id=$1 AND asset_id='b'",[user]);
  await db.query("UPDATE public.light_clock SET t=$1",[c.events[4].opensAt]);
  await db.query("UPDATE public.kq_runs SET state=state||'{\"stageIndex\":5}' WHERE id=$1",[run2]);
  expect(await hours(at(94*24))).toBe(before!+1386);
  expect(await scalar("public.rpc_kq_room_life_crop_service($1,$2)",user,run2))
    .toMatchObject({lighting:{zoneId:zone,plannedSeconds:1386*600*3,missingSeconds:1380*600}});
  expect(await scalar("(select state#>>'{cultureCycle,events,4,opensAt}' from public.kq_runs where id=$1)",run2))
    .toBe(c.events[4].opensAt);
  expect(await scalar("has_table_privilege('authenticated','public.kq_light_meter_trial','select')")).toBe(false);
  expect(await scalar("has_function_privilege('service_role','public.kq_light_meter_edge(uuid,timestamptz)','execute')")).toBe(false);
}, 30_000);

it("passe en panne exactement au seuil puis répare une seule lampe et un seul débit", async () => {
  const who = "97a27dc3-4948-45a6-8886-709a0c9cc5eb";
  const runId = "73fbca53-3519-4360-8073-6cd058bd8079";
  const key = "0be9336d-d1e9-4c62-9aa4-cfd33cf33520";
  const key2 = "a580da46-00b1-42ae-bcd1-4cc7d9ae520c";
  await time(0);
  await db.query("INSERT INTO auth.users VALUES($1)",[who]);
  await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[who]);
  await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[who]);
  await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey','merchant')",[who]);
  await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)", [who, JSON.stringify(plan),JSON.stringify([lamp("a",zone),lamp("b",zone)])]);
  await db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,'active',$4)",[runId,who,zone,JSON.stringify(state(11))]);
  const read = (id: string) => scalar("public.rpc_kq_room_life_read($1,$2)",who,id);
  const repair = (id: string, rev: number, price: number, request: string) =>
    scalar("public.rpc_kq_room_life_repair($1,$2,$3,$4,$5)",who,id,rev,price,request);
  expect(await read("a")).toMatchObject({ usableSeconds:10512000,remainingSeconds:10512000,repairCents:5333,operational:true });
  await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds-1200 WHERE user_id=$1 AND asset_id='a'",[who]);
  await time(2 - 1/600);
  expect(await read("a")).toMatchObject({ remainingSeconds:1,operational:true });
  await expect(repair("a",0,5333,key)).rejects.toThrow("room_life_still_operational");
  await time(2);
  expect(await read("a")).toMatchObject({ remainingSeconds:0,operational:false });
  expect(await read("b")).toMatchObject({ remainingSeconds:10510800,operational:true });
  await expect(repair("a",0,1,key)).rejects.toThrow("room_life_price_changed");
  await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=5332 WHERE user_id=$1",[who]);
  await expect(repair("a",0,5333,key)).rejects.toThrow("room_life_insufficient_cash");
  expect(await read("a")).toMatchObject({ remainingSeconds:0,operational:false });
  await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=100000 WHERE user_id=$1",[who]);
  await time(5);
  await db.exec("ALTER TABLE public.kq_treasury_journal ADD CONSTRAINT fixture_force_posting_failure CHECK (kind<>'maintenance')");
  await expect(repair("a",0,5333,key)).rejects.toThrow("fixture_force_posting_failure");
  expect(await read("a")).toMatchObject({ remainingSeconds:0,operational:false,cashCents:100000,revision:0 });
  await db.exec("ALTER TABLE public.kq_treasury_journal DROP CONSTRAINT fixture_force_posting_failure");
  const r = await repair("a",0,5333,key);
  expect(r).toMatchObject({ usedSeconds:0,remainingSeconds:2628000,operational:true,revision:1,paidCents:5333,cashCents:94667 });
  expect(await repair("a",0,5333,key)).toMatchObject({ replayed:true,cashCents:94667,revision:1 });
  await expect(repair("b",0,5333,key)).rejects.toThrow("room_life_repair_mismatch");
  await time(8);
  expect(await read("a")).toMatchObject({ usedSeconds:1800,remainingSeconds:2626200 });
  expect(await read("b")).toMatchObject({ usedSeconds:4800,remainingSeconds:10507200 });
  expect(await scalar("(select count(*)::text from public.kq_treasury_journal where user_id=$1 and kind='maintenance')",who)).toBe("1");
  await db.query("UPDATE public.arena_chanvrier_profiles SET strength='handyperson' WHERE user_id=$1",[who]);
  await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds WHERE user_id=$1 AND asset_id='b'",[who]);
  expect(await repair("b",0,0,key2)).toMatchObject({ remainingSeconds:2628000,paidCents:0,cashCents:94667 });
  expect(await read("a")).toMatchObject({ remainingSeconds:2626200 });
}, 30_000);

it("retire les heures perdues de la récolte de cette zone, pas de la facture ni de l’usure des anciennes lampes", async () => {
  await db.exec(`CREATE TABLE public.kq_warehouse_wear_receipts(run_id uuid PRIMARY KEY,user_id uuid,equipment jsonb);
    CREATE TRIGGER kq_warehouse_wear_on_completion AFTER UPDATE OF status ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_wear_on_completion();`);
  const start = createKqWarehouseEmpty();
  const actualPlan = getKqWarehouseQuote({ ...start,zones:[{...plan.zones[0],width:2,height:1}] },start).nextState;
  const assets = [lamp("a",zone),lamp("b",zone,false)];
  const warehouse = getKqWarehouseRunSnapshot(actualPlan,1,zone,2,2,2);
  const energy = quoteKqWarehouseEnergy(warehouse);
  let game = startKqGame(300,{warehouse,energyMode:"balanced"});
  for(let stage=0; stage<=5; stage++) {
    game=resolveKqStage({...game,phase:"rolled",dice:[6,6,6]});
    if(stage<5) game=advanceKqStage(game);
  }
  game={...game,energy};
  const mature = 94*24;
  async function simulate(n:number, fail:boolean, repair:boolean) {
    const who = `b341902${n}-08c4-48b9-a54a-8d8ae6164b93`;
    const runId = `b441902${n}-08c4-48b9-a54a-8d8ae6164b93`;
    await time(0);
    await db.query("INSERT INTO auth.users VALUES($1)",[who]);
    await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[who]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[who]);
    await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey','handyperson')",[who]);
    await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)", [who, JSON.stringify(actualPlan),JSON.stringify(assets)]);
    const seed = state(11,{ warehouse:{...warehouse,wearVersion:1,cultureEquipment:{version:1,assets}} });
    await db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,'active',$4)",[runId,who,zone,JSON.stringify(seed)]);
    expect(await scalar("public.rpc_kq_room_life_crop_service($1,$2)",who,runId)).toBeNull();
    if (fail) await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds-7200 WHERE user_id=$1",[who]);
    if (repair) {
      await time(5*24);
      await scalar("public.rpc_kq_room_life_repair($1,'a',0,0,'fd977146-8af7-4e8d-a60c-d45c1067d799')",who);
    }
    await time(mature);
    await db.query("UPDATE public.kq_runs SET state=state||'{\"stageIndex\":5}' WHERE id=$1",[runId]);
    const delivery=await scalar("public.rpc_kq_room_life_crop_service($1,$2)",who,runId);
    expect(delivery).toMatchObject({lighting:{zoneId:zone,plannedSeconds:2784*600,missingSeconds:(fail?repair?78:1380:0)*600}});
    const adjusted=advanceKqStage(game,undefined,projectKqRoomCropAdjustment(warehouse,delivery) ?? undefined);
    expect(adjusted.warehouse).toBe(game.warehouse);
    expect(adjusted.warehouse).toEqual(warehouse);
    expect(adjusted.energy).toBe(energy);
    expect(adjusted.effectNotices?.some(message=>message.includes("service prévu perdu")) ?? false).toBe(fail);
    await time(mature+7*24);
    await db.query("UPDATE public.kq_runs SET status='completed' WHERE id=$1",[runId]);
    expect(await scalar("public.rpc_kq_room_life_crop_service($1,$2)",who,runId)).toEqual(delivery);
    await db.query("UPDATE public.kq_runs SET status='completed' WHERE id=$1",[runId]);
    expect(await scalar("(select culture_assets from public.kq_warehouse_layouts where user_id=$1)",who))
      .toEqual([assets[0],{...assets[1],wearPercent:5}]);
    expect(await scalar("(select equipment from public.kq_warehouse_wear_receipts where run_id=$1)",runId))
      .toEqual([{id:"b",wearBefore:0,wearAfter:5}]);
    return adjusted.harvestGrams!;
  }
  const control=await simulate(1,false,false);
  const fault=await simulate(2,true,false);
  const recovered=await simulate(3,true,true);
  expect(control).toBe(advanceKqStage(game).harvestGrams);
  expect(fault).toBeLessThan(recovered);
  expect(recovered).toBeLessThan(control);
  console.info("Light crop witness (grams):", {control,fault,recovered});
},30_000);

it("reprend un exemplaire au centime du devis, sans refaire un versement au rejeu", async () => {
  const who = "937a9bfe-9d65-4297-9524-79c0968107d4", key = "65784aa7-f5b4-43c6-b22c-cf30162cb257";
  const repairKey = "f7579c52-25aa-4190-8d74-c9eec7b78103";
  await time(0);
  // Geometry, service constraints and work-day are covered by warehouse SQL
  // suites. This fixture uses the real removal, receipt and treasury posting.
  await db.exec(`
   CREATE FUNCTION public.kq_warehouse_validate_busy_zones(uuid,jsonb,jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
   CREATE FUNCTION public.kq_warehouse_validate_floor(jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
   CREATE FUNCTION public.kq_warehouse_validate_service_change(uuid,jsonb,jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
   CREATE FUNCTION public.kq_warehouse_catalog_projection(jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
   CREATE FUNCTION public.kq_warehouse_options_projection(jsonb) RETURNS void LANGUAGE sql AS 'SELECT';
   CREATE FUNCTION public.kq_warehouse_validate_assets(jsonb,jsonb) RETURNS void LANGUAGE sql AS 'SELECT';`);
  await db.query("INSERT INTO auth.users VALUES($1)",[who]);
  await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[who]);
  await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[who]);
  await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey','merchant')",[who]);
  const start = createKqWarehouseEmpty();
  const actualPlan = getKqWarehouseQuote({ ...start,airPlacements:[],zones:[{...plan.zones[0],width:2,height:1}] },start).nextState;
  const assets = [
    {...lamp("a",zone),purchaseUnitCents:24000,sourceAssetKey:"warehouse:purchase-a"},
    {...lamp("b",zone,false),purchaseUnitCents:20000,wearPercent:20,sourceAssetKey:"warehouse:purchase-b"},
  ];
  const condition={version:1 as const,assets};
  await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)", [who, JSON.stringify(actualPlan),JSON.stringify(assets)]);
  for (const asset of assets) await db.query("INSERT INTO public.kq_treasury_assets(user_id,source_key,cost_cents) VALUES($1,$2,$3)",[who,asset.sourceAssetKey,asset.purchaseUnitCents]);
  const next=removeKqWarehouseZone(actualPlan,condition,zone,true);
  async function quote() {
    const values=await db.query<{q:KqLightResaleQuote}>("SELECT public.rpc_kq_light_resale_quote($1,$2,1) q",[who,zone]);
    return getKqWarehouseRemovalQuote(actualPlan,condition,zone,1,values.rows[0].q);
  }
  async function sell(resaleCents:number) {
    return scalar("public.kq_work_inner_warehouse_remove_zone($1,$2,$3,1,$4,$5,$6,$7,$8)",
      who,key,JSON.stringify({action:"remove-zone",zoneId:zone,expectedRevision:1,resellEquipment:true,expectedResaleCents:resaleCents}),
      JSON.stringify(actualPlan),JSON.stringify(assets),JSON.stringify(next.state),JSON.stringify(next.condition.assets),resaleCents);
  }
  expect((await quote()).resaleCents).toBe(40000);
  await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds/2 WHERE user_id=$1 AND asset_id='a'",[who]);
  expect((await quote()).lines[0]).toMatchObject({resaleCents:12000,wearPercent:50});
  await db.query("UPDATE public.kq_light_meter_trial SET used_seconds=usable_seconds WHERE user_id=$1 AND asset_id='a'",[who]);
  expect((await quote()).lines).toMatchObject([{resaleCents:0,wearPercent:100,broken:true},{resaleCents:16000,wearPercent:20}]);
  await expect(sell(40000)).rejects.toThrow("warehouse_price_changed");
  expect(await scalar("(select cash_cents from public.kq_equipment_wallets where user_id=$1)",who)).toBe(100000);
  await scalar("public.rpc_kq_room_life_repair($1,'a',0,8000,$2)",who,repairKey);
  const repaired=await quote();
  expect(repaired.lines).toMatchObject([{resaleCents:6000,wearPercent:75},{resaleCents:16000,wearPercent:20}]);
  expect(repaired.resaleCents).toBe(22000);
  await expect(sell(16000)).rejects.toThrow("warehouse_price_changed");
  expect(await sell(repaired.resaleCents)).toMatchObject({receipt:{resaleCents:22000,soldCount:2,keptCount:0,replayed:false}});
  expect(await sell(repaired.resaleCents)).toMatchObject({receipt:{resaleCents:22000,replayed:true}});
  expect(await scalar("(select cash_cents from public.kq_equipment_wallets where user_id=$1)",who)).toBe(114000);
  expect(await scalar("(select count(*)::text from public.kq_treasury_journal where user_id=$1 and kind='warehouse-resale')",who)).toBe("1");
  expect(await scalar("(select count(*)::text from public.kq_treasury_assets where user_id=$1 and retired_at is not null)",who)).toBe("2");
  expect(await scalar("has_function_privilege('authenticated','public.rpc_kq_light_resale_quote(uuid,text,integer)','execute')")).toBe(false);
  await expect(scalar("public.rpc_kq_light_resale_quote($1,$2,1)",other,zone)).rejects.toThrow("warehouse_revision_changed");
},30_000);
