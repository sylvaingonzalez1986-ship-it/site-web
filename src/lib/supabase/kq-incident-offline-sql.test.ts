import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { startKqGame, type KqGameState } from "../kanab-quest-game";
import { applyKqCareProduct, KQ_CARE_PRODUCTS } from "../kanab-quest-care";
import { hasKqCareDelivery } from "../kq-care-delivery";
import { kqQueueRunCare } from "../kanab-quest-incident-treatment";
import { advanceKqIncidents, createKqIncidentState, isKqIncidentState, seedKqIncident } from "../kanab-quest-incidents";
import { kqSettledIncidentRuns } from "../kanab-quest-incident-schedule";
import { kqIncidentSector, publicKqIncidentRun } from "../kanab-quest-incident-run";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";
import { projectKqBedPbi } from "../kq-bed-pbi-reading";
import { encodeKqSave, parseKqGameSave } from "../kanab-quest-persistence";
import { createKqWarehouseStarter, getKqWarehouseRunSnapshot, getKqWarehouseQuote } from "../kanab-quest-warehouse";

const testBoundary = vi.hoisted(() => ({ session: vi.fn(), client: vi.fn(), clock: vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend: testBoundary.session }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqGameRequestEnabled: () => true }));
vi.mock("@/lib/security-rate-limit", () => ({
  getRequestIp: () => "127.0.0.1", hitRateLimit: async () => ({ allowed: true }), logRateLimitRejection: vi.fn(),
}));
vi.mock("./admin", () => ({ createSupabaseServiceClient: testBoundary.client }));
vi.mock("./kanab-quest-culture-cycle-backend", () => ({ settleKqCultureCycles: testBoundary.clock }));
vi.mock("./kanab-quest-staff-backend", () => ({ settleKqStaffIfAvailable: async () => null }));

import { GET as getRuns } from "@/app/api/arena/placard/runs/route";
import { POST as postIncident } from "@/app/api/arena/placard/runs/[runId]/incidents/route";
import { POST as postCare } from "@/app/api/arena/placard/runs/[runId]/care/route";
import { kqDay } from "../kanab-quest-incident-run";

const owner = "72000000-0000-4000-8000-000000000001";
const ids = ["72000000-0000-4000-8000-000000000010", "72000000-0000-4000-8000-000000000011"];
const version = "2024-01-01T10:00:00.123456Z";
const otherAccount = "72000000-0000-4000-8000-000000000002";

const sql = (name: string) => readFile(new URL(`../../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
function extract(body: string, start: string, end: string) {
  const offset = body.indexOf(start), finish = body.indexOf(end, offset);
  if (offset < 0 || finish < 0) throw new Error(`Fixture SQL : ${start}`);
  return body.slice(offset, finish + end.length);
}
async function installIncidentCare(db: PGlite) {
  await installWarehouseCareFixture(db, { network: true, cleaning: true });
  const load = async (file: string, name: string) => {
    const body = await sql(file);
    const start = body.includes(`CREATE OR REPLACE FUNCTION public.${name}(`) ? "CREATE OR REPLACE FUNCTION" : "CREATE FUNCTION";
    await db.exec(extract(body, `${start} public.${name}(`, "$$;"));
  };
  await db.exec(`CREATE TABLE public.kq_care_interventions(user_id uuid NOT NULL,request_key uuid NOT NULL,
    run_id uuid NOT NULL REFERENCES public.kq_runs(id),product_code text,stage_index smallint NOT NULL,
    charged_cents int NOT NULL,area_m2 int,pricing_units int,PRIMARY KEY(user_id,request_key));
    CREATE FUNCTION public.rpc_kq_ensure_equipment_profile(uuid) RETURNS void LANGUAGE plpgsql AS $$
    BEGIN IF NOT EXISTS(SELECT FROM public.kq_equipment_wallets WHERE user_id=$1) THEN RAISE EXCEPTION 'test_wallet_required'; END IF; END $$;`);
  await load("20261010001000_kq_paid_basic_care", "kq_basic_care_price");
  await db.exec("DROP FUNCTION public.kq_care_pricing(jsonb)");
  await load("20261108000900_kq_care_surface_and_purchase_register", "kq_care_pricing");
  await load("20261010000600_kq_care_explicit_problems", "kq_care_state_valid");
  await load("20261013000200_kq_shared_campaigns", "kq_campaign_assert_leader");
  await load("20261010001000_kq_paid_basic_care", "rpc_kq_apply_care");
  await load("20261107000500_kq_player_workday", "kq_player_work_cost");
  const work = await sql("20261107000500_kq_player_workday");
  await db.exec(extract(work, "CREATE FUNCTION pg_temp.kq_player_work_wrap(", "END $installer$;") +
    extract(work, "SELECT pg_temp.kq_player_work_wrap('public.rpc_kq_apply_care(", ");"));

  const sectors = await sql("20261118000100_kq_care_sectors");
  for (const name of ["kq_care_crop_zones", "kq_care_sector_shape", "kq_care_pbi_pests", "kq_care_inventory_for_run",
    "rpc_kq_care_intervention_receipt", "kq_work_inner_apply_care"]) await load("20261118000100_kq_care_sectors", name);
  await db.exec(extract(sectors, "ALTER TABLE public.kq_care_interventions ADD COLUMN target", "IS NOT DISTINCT FROM 1));"));
  await db.exec(await sql("20261118000400_kq_care_input_sectors"));

  // Reuse the production stock/receipt rewiring; the unrelated shop/purchase
  // functions are not installed because this scenario begins with stock.
  const provisions = await sql("20261121001300_kq_warehouse_care_provisions");
  const consumption = extract(provisions, "DO $migration$", "END;\n$migration$;");
  await db.exec(consumption.slice(0, consumption.indexOf("  body:=pg_get_functiondef('public.rpc_kq_care_shop_v2")) + "\nEND;\n$migration$;");
  const supply = await sql("20261122000500_kq_warehouse_supply_packs");
  await load("20261122000200_kq_warehouse_retail_supplies", "kq_warehouse_retail_supply_price");
  await db.exec("ALTER FUNCTION public.kq_warehouse_retail_supply_price(text) RENAME TO kq_retail_supply_price_before_packs;");
  await db.exec("ALTER FUNCTION public.kq_warehouse_preparation_catalog() RENAME TO kq_warehouse_preparation_descriptions;");
  await load("20261122000500_kq_warehouse_supply_packs", "kq_warehouse_retail_supply_price");
  await load("20261122000500_kq_warehouse_supply_packs", "kq_warehouse_preparation_catalog");
  await load("20261122000500_kq_warehouse_supply_packs", "kq_warehouse_care_inventory");
  await load("20261122000200_kq_warehouse_retail_supplies", "kq_care_price");
  await db.exec(extract(supply, "CREATE FUNCTION pg_temp.kq_supply_patch(", "END $$;"));
  await db.exec(extract(supply, "SELECT pg_temp.kq_supply_patch('public.kq_work_inner_apply_care(", "$body$);"));
  await db.exec(await sql("20261122001500_kq_distinct_culture_inputs"));

  const incidents = await sql("20261204000100_kq_incident_persistence");
  const end = incidents.indexOf("-- The single-zone harvest RPC");
  expect(end).toBeGreaterThan(0);
  await db.exec(incidents.slice(0, end) + "\nCOMMIT;");
  await db.exec(await sql("20261207000200_kq_incident_clock_cutover"));
  await db.exec(await sql("20261212075458_kq_incident_snapshot_integrity"));
}

// Called inside the rolled-back all-packs scenario, after the stock RPC.
// Companion growth has its own integration tests. Only its output is fixed
// here, to exercise payment, release, server attestation and receipt replay.
async function verifyOriusFlowers(db:PGlite,initial:KqGameState) {
  await db.exec(`
    CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,active_run uuid,companion_state jsonb);
    CREATE FUNCTION public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)
      RETURNS jsonb LANGUAGE sql AS $$ SELECT $1 $$;`);
  const patch=await sql("20261223182000_kq_orius_companion_flowers");
  await db.exec(patch.replace(/^BEGIN;/,"").replace(/COMMIT;\s*$/,""));
  await db.exec(patch.replace(/^BEGIN;/,"").replace(/COMMIT;\s*$/,""));
  const body=(await db.query<{s:string}>(`SELECT pg_get_functiondef(
    'public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)'::regprocedure) AS s`)).rows[0].s;
  expect(body.split("public.kq_orius_flowers_v1(")).toHaveLength(2);
  expect((await db.query(`SELECT has_function_privilege('authenticated',
    'public.kq_orius_flowers_v1(public.kq_runs,uuid,jsonb,timestamptz)','execute') AS allowed`)).rows[0]).toEqual({allowed:false});
  await db.query(`INSERT INTO kq_living_beds VALUES($1,'A',$2,jsonb_build_object('at',now()-interval '1 hour',
    'plants',jsonb_build_array(jsonb_build_object('stage','flowering','biomass',80,'flowers',90,
    'container','pot','plantedAt',now()-interval '3 days'))))`,[owner,ids[0]]);
  const code="CARE-ORIUS", key=randomUUID();
  const day=(await db.query<{d:number}>(`SELECT 1+floor(kq_game_elapsed_seconds(created_at,clock_timestamp(),
    rpc_kq_incident_clock_cutover())/14400)::int AS d FROM kq_equipment_wallets WHERE user_id=$1`,[owner])).rows[0].d;
  const state={...initial,incidentSimulation:seedKqIncident(createKqIncidentState(day),
    {id:"thrips",zoneId:"A",cause:"THRIPS",day})};
  await db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[state,ids[0]]);
  const target=kqIncidentSector(state,"thrips")!;
  const queued=kqQueueRunCare(state,code,key,target)!;
  const next=applyKqCareProduct(state,code,target);
  const submit=async()=> (await db.query<{data:{replayed:boolean;state:KqGameState}}>(
    "SELECT rpc_kq_apply_incident_care($1,$2,$3,$4,$5,$6,$7) data",[owner,ids[0],code,key,version,next,queued])).rows[0].data;
  const first=await submit();
  expect(first).toMatchObject({replayed:false,state:{incidentSimulation:{pbiCohorts:[{receipt:key,companionFlowers:true}]}}});
  const sim=first.state.incidentSimulation!;
  const recheck=async(s:typeof sim)=> (await db.query<{s:typeof sim}>(
    "SELECT kq_orius_flowers_v1(r,$2,$3,now()) AS s FROM kq_runs r WHERE r.id=$1",[ids[0],key,s])).rows[0].s;
  expect((await recheck({...sim,day:day-1,pbiCohorts:sim.pbiCohorts!.map(c=>({...c,day:day-1}))})).pbiCohorts![0].companionFlowers).toBeUndefined();
  await db.query("UPDATE kq_living_beds SET user_id=$1",[otherAccount]);
  expect(await recheck(sim)).toEqual(queued);
  await db.query("UPDATE kq_living_beds SET user_id=$1,active_run=$2",[owner,ids[1]]);
  expect(await recheck(sim)).toEqual(queued);
  await db.query("UPDATE kq_living_beds SET active_run=$1,companion_state=jsonb_set(companion_state,'{plants,0,flowers}','0')",[ids[0]]);
  expect(await recheck(sim)).toEqual(queued);
  const replay=await submit();
  expect(replay.replayed).toBe(true);
  expect(replay.state.incidentSimulation).toEqual(sim);
  expect(projectKqBedPbi(ids[0],"A",replay.state.incidentSimulation,true,1)).toMatchObject({
    releases:[{life:{flowerSupportUntil:day+2}}]});
  expect((await db.query("SELECT consumed FROM kq_warehouse_run_inputs WHERE run_id=$1 AND code=$2",[ids[0],code])).rows).toEqual([{consumed:1}]);
}

describe("bilan persistant du soin après une absence", () => {
  it.each([
    {code:"CARE-STRATIOLAELAPS",cause:"SCIARIDS",price:1490,charges:5,expires:true,due:11},
    {code:"CARE-TERRALBA-EPSOM",cause:"MAGNESIUM",price:320,charges:10,expires:false,due:10},
    {code:"CARE-ORGANIC-FEED",cause:"NITROGEN",price:590,charges:100,expires:false,due:10},
  ] as const)("réserve $code pendant 48 h de jeu et ne débite qu’une fois", async ({code,cause,price,charges,expires,due}) => {
    const db = new PGlite();
    try {
      await installIncidentCare(db);
      const prep = await sql("20261122000500_kq_warehouse_supply_packs");
      const eco = await sql("20261205001600_kq_culture_play_windows");
      await db.exec(extract(eco, "CREATE TABLE public.kq_game_clock_policy", "TO service_role;"));
      for (const name of ["kq_retime_culture_deadline","kq_game_elapsed_seconds","kq_game_elapsed_deadline"])
        await db.exec(extract(eco, "CREATE FUNCTION public."+name+"(", "$$;"));
      await db.exec("ALTER FUNCTION public.kq_preparations_before_live_batches(uuid) RENAME TO kq_preparations_before_packs;");
      await db.exec(extract(prep, "CREATE FUNCTION public.rpc_kq_warehouse_preparations(", "$$;")
        .replace("public.rpc_kq_warehouse_preparations(", "public.kq_preparations_before_live_batches("));
      await db.exec(extract(prep, "CREATE OR REPLACE FUNCTION public.rpc_kq_purchase_care_v2(", "END $$;"));
      for (const name of ["20261208000300_kq_terralba_first_pack","20261208000600_kq_terralba_targeted_corrections","20261208001800_kq_terralba_frass","20261210225000_kq_sciarid_auxiliary","20261212135000_kq_deficiency_supply_delivery","20261215082803_kq_inputs_delivery"])
        await db.exec(await sql(name));

      const delivery = (await db.query<{trigger:string; stock:string}>(
        "SELECT pg_get_functiondef('public.kq_warehouse_record_live_batch()'::regprocedure) AS trigger, pg_get_functiondef('public.kq_supply_run_stock(uuid)'::regprocedure) AS stock"
      )).rows[0];
      const delayedCodes = delivery.trigger.match(/delayed_input boolean:=NEW.code IN \(([\s\S]*?)\);/)?.[1].match(/CARE-[A-Z0-9-]+/g) ?? [];
      expect(delayedCodes.sort()).toEqual(KQ_CARE_PRODUCTS.filter(item => item.kind === "input" && hasKqCareDelivery(item.code)).map(item => item.code).sort());
      for (const code of delayedCodes) expect(delivery.stock).toContain(`'${code}'`);
      expect(delayedCodes).toHaveLength(10);
      await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,20000),($2,15000)",[owner, otherAccount]);
      const base = createKqWarehouseStarter();
      const zones = ["A","B"].map((id,i)=>({...base.zones[0],id,name:id,x:i+1,y:1,width:1,height:1}));
      const plan = getKqWarehouseQuote({...base,zones}).nextState;
      const runs = zones.map(({id}) => {
        const initial = createKqIncidentState(9);
        let sim = id === "A" ? seedKqIncident(initial,{id:"problem-a",zoneId:id,cause,day:9}) : initial;
        // A persistent compatible focus permits witnessing a full cycle in the
        // paid Stratiolaelaps scenario; never overwrite pressure afterward.
        if (id==="A"&&code==="CARE-STRATIOLAELAPS") {
          sim = {...sim,incidents:sim.incidents.map(focus=>({...focus,pressure:97}))};
        }
        return {...startKqGame(442,{warehouse:getKqWarehouseRunSnapshot(plan,0,id,2,2,2,undefined,2),careInvestigations:true,varietyCode:"HH2026-002"}),
          incidentVersion:1 as const,incidentSimulation:sim,
          warehousePreparations:{[id]:{used:{},vacuum:false,mop:false,hygieneM2:0,irrigatedM2:0}}};
      });
      for(const [i,state] of runs.entries()) await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,updated_at) VALUES($1,$2,$3,$4,'2024-01-01T00:00:00Z',$5)",
        [ids[i],owner,zones[i].id,state,version]);
      if (process.env.KQ_SCIARID_PREVIEW_SEED) {
        const dump = await db.dumpDataDir("gzip");
        await writeFile(process.env.KQ_SCIARID_PREVIEW_SEED, Buffer.from(await dump.arrayBuffer()));
      }
      const orderKey=randomUUID(), careKey=randomUUID();
      const purchase = (quoted:number=price) => db.query<{receipt: {cashCents:number; replayed:boolean; inventory:Array<{productCode:string;quantity:number;deliveryAt?:string}>}}>(
        "SELECT rpc_kq_purchase_care_v2($1,$2,1,$3,NULL,$4) receipt",[owner,code,orderKey,quoted]);
      await expect(purchase(price-1)).rejects.toThrow("kq_care_price_changed");
      const bought=(await purchase()).rows[0].receipt;
      expect(bought).toMatchObject({cashCents:20000-price,replayed:false});
      expect(bought.inventory.find(item=>item.productCode===code)).toMatchObject({quantity:0,deliveryAt:expect.any(String)});
      expect((await purchase()).rows[0].receipt).toMatchObject({cashCents:20000-price,replayed:true});
      const warehouse = await db.query<{snapshot:{items:Array<{code:string;deliveryAt?:string;availableQuantity:number}>}}>(
        "SELECT rpc_kq_warehouse_preparations($1) snapshot",[owner]);
      expect(warehouse.rows[0].snapshot.items.find(item=>item.code===code)).toMatchObject({availableQuantity:0,deliveryAt:expect.any(String)});
      const boundary = (await db.query<{seconds:number|string}>("SELECT use_by-available_from shelf_life, extract(epoch FROM available_from-clock_timestamp()) seconds FROM kq_warehouse_live_batches WHERE code=$1",[code])).rows[0];
      expect(Number(boundary.seconds)).toBeGreaterThan(9590);
      expect(Number(boundary.seconds)).toBeLessThanOrEqual(9600.01);
      const freeAt = (offset: string, user=owner) => db.query<{ free:number }>(
        "SELECT public.kq_supply_count((SELECT units FROM kq_supply_free($1,(SELECT available_from+$3::interval FROM kq_warehouse_live_batches WHERE user_id=$4 AND code=$2)) WHERE code=$2))::int free",
        [user,code,offset,owner]);
      expect((await freeAt("-1 ms")).rows[0].free).toBe(0);
      expect((await freeAt("0 ms")).rows[0].free).toBe(charges);
      expect((await freeAt("48 hours")).rows[0].free).toBe(expires?0:charges);
      expect((await freeAt("0 ms",otherAccount)).rows[0].free).toBe(0);
      const target = kqIncidentSector(runs[0],"problem-a")!;
      const application = applyKqCareProduct(runs[0],code,target);
      const origin=code==="CARE-STRATIOLAELAPS"?{medium:"soil" as const,x:740,y:186,at:"2024-01-02T12:00:00Z"}:undefined;
      const queued = kqQueueRunCare(runs[0],code,careKey,target,undefined,origin);
      const confirm = () => db.query<{data:{replayed:boolean;chargedCents:number;state:KqGameState}}>(
        "SELECT rpc_kq_apply_incident_care($1,$2,$3,$4,$5,$6,$7) data",[owner,ids[0],code,careKey,version,application,queued]);
      await expect(confirm()).rejects.toThrow();
      expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions")).rows[0]).toEqual({count:0});
      // Fixture clock only: move the batch to just after its arrival.
      await db.query("UPDATE kq_warehouse_live_batches SET available_from=clock_timestamp()-interval '1 second',use_by=clock_timestamp()+interval '48 hours' WHERE user_id=$1",[owner]);
      if(code==="CARE-TERRALBA-EPSOM") {
        await db.exec("BEGIN");
        try {
          // The production predecessor exists on all live databases.
          for(const name of ["20261219180000_kq_pbi_zone_release","20261225170000_kq_input_zone_care"]){
            await db.exec((await sql(name)).replace(/^BEGIN;/,"").replace(/COMMIT;\s*$/,""));
          }
          expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_apply_input_zone(uuid,uuid,text,uuid,timestamptz,jsonb,integer,jsonb)','execute') AS allowed")).rows[0]).toEqual({allowed:false});
          const prepare=async(area:number)=>{
            const state=structuredClone(runs[0]);state.warehouse!.activeAreaM2=area;
            const zone=state.warehouse!.zones.find(z=>z.id==="A")!;
            zone.width=5;zone.height=area/5;
            await db.query("UPDATE kq_runs SET state=$1,updated_at=$2 WHERE id=$3",[state,version,ids[0]]);
            let current:KqGameState=state;
            const steps=Array.from({length:area},(_,i)=>{
              const target={zoneId:"A",x:i%5,y:Math.floor(i/5)},key=i===0?careKey:randomUUID();
              const simulation=kqQueueRunCare(current,code,key,target)!;
              const next=applyKqCareProduct(current,code,target);
              current={...next,incidentSimulation:simulation};
              return {target,key,care:next.care,simulation};
            });
            return {state,steps,submit:(count=area,submitted=steps,user=owner)=>db.query<{data:{inputCoverage:number;replayed:boolean;chargedCents:number;state:KqGameState;inventory:{productCode:string;quantity:number}[]}}>(
              "SELECT rpc_kq_apply_input_zone($1,$2,$3,$4,$5,$6,$7,$8) data",
              [user,ids[0],code,careKey,version,steps[0].target,count,submitted])};
          };
          const failed=await prepare(15);
          await db.exec("SAVEPOINT insufficient");
          await expect(failed.submit()).rejects.toThrow();
          await db.exec("ROLLBACK TO insufficient");
          expect((await db.query("SELECT state FROM kq_runs WHERE id=$1",[ids[0]])).rows[0]).toEqual({state:failed.state});
          expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions")).rows[0]).toEqual({count:0});
          expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:10});
          await db.exec("SAVEPOINT exact_stock");
          const ten=await prepare(10);
          const entire=(await ten.submit()).rows[0].data;
          expect(entire).toMatchObject({inputCoverage:10,replayed:false,chargedCents:0});
          expect(entire.state.care).toEqual(ten.steps[9].care);
          expect(entire.state.incidentSimulation).toEqual(ten.steps[9].simulation);
          expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:0});
          await db.exec("ROLLBACK TO exact_stock");
          const planned=await prepare(5);
          const invalid=async(count:number,steps=planned.steps,user=owner)=>{
            await db.exec("SAVEPOINT invalid_zone");
            await expect(planned.submit(count,steps,user)).rejects.toThrow();
            await db.exec("ROLLBACK TO invalid_zone");
          };
          await invalid(4);
          await invalid(5,planned.steps,otherAccount);
          await invalid(5,planned.steps.map((item,i)=>i===4?{...item,target:planned.steps[0].target}:item));
          expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions")).rows[0]).toEqual({count:0});
          const result=(await planned.submit()).rows[0].data;
          expect(result).toMatchObject({inputCoverage:5,replayed:false,chargedCents:0});
          expect(result.state.care!.applications.map(a=>a.target)).toEqual(planned.steps.map(step=>step.target));
          expect((await planned.submit()).rows[0].data).toMatchObject({inputCoverage:5,replayed:true});
          await invalid(4);
          expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions")).rows[0]).toEqual({count:5});
          expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:5});
          expect((await db.query("SELECT state FROM kq_runs WHERE id=$1",[ids[1]])).rows[0]).toEqual({state:runs[1]});
          expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1",[owner])).rows[0]).toEqual({cash_cents:20000-price});
        } finally {await db.exec("ROLLBACK");}
      }
      if (code==="CARE-STRATIOLAELAPS"&&origin) {
        // A newly bought pack must be usable from the bed, including on an
        // existing run which had no stock at sowing. Exercise the exact shop
        // command, its receipt, the prior filter and the updated SQL together.
        const patch=await sql("20261219180000_kq_pbi_zone_release");
        await db.exec("BEGIN");
        try {
          const products=["CARE-APHIDIUS","CARE-PHYTOSEIULUS","CARE-SWIRSKII","CARE-ORIUS","CARE-CHRYSOPERLA","CARE-COCCINELLA","WAREHOUSE-PBI"];
          const packs=(await db.query<{code:string;charges:number;pack_price:number}>(
            "SELECT code,charges,pack_price FROM kq_supply_packs() WHERE code=ANY($1::text[]) ORDER BY code",[products])).rows;
          expect(packs).toHaveLength(7);
          await db.query("UPDATE kq_equipment_wallets SET cash_cents=100000 WHERE user_id=$1",[owner]);
          let wallet=100000;
          for(const pack of packs){
            const requestKey=randomUUID(), command={action:"purchasePack",code:pack.code,quantity:1,expectedCents:pack.pack_price,requestKey};
            for(let attempt=0;attempt<2;attempt++)
              await db.query("SELECT rpc_kq_warehouse_preparation_command($1,$2,$3)", [owner,requestKey,command]);
            wallet-=pack.pack_price;
          }
          expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1",[owner])).rows[0]).toEqual({cash_cents:wallet});
          const available=async()=> (await db.query<{available:number}>(
            "SELECT available FROM kq_supply_run_stock($1) WHERE run_id=$2 AND code=ANY($3::text[]) ORDER BY code",
            [owner,ids[0],products])).rows.map(p=>p.available);
          expect(await available()).toEqual(packs.map(()=>0));
          await db.exec(patch.replace(/^BEGIN;/,"").replace(/COMMIT;\s*$/,""));
          expect(await available()).toEqual(packs.map(p=>p.code==="WAREHOUSE-PBI"?1:p.charges));
          await verifyOriusFlowers(db,runs[0]);
          const coccinelles="CARE-COCCINELLA";
          await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,held_units) VALUES($1,$2,1,0,'{[0,1)}')",[ids[1],coccinelles]);
          const counts=async()=> (await db.query<{available:number}>(
            "SELECT available FROM kq_supply_run_stock($1) WHERE code=$2 ORDER BY zone_id",[owner,coccinelles])).rows.map(p=>p.available);
          expect(await counts()).toEqual([4,5]);
          await db.query("SELECT kq_warehouse_consume_inputs($1,$2,$3)",[owner,ids[0],{[coccinelles]:4}]);
          expect(await counts()).toEqual([0,1]);
          await db.query("UPDATE kq_warehouse_live_batches SET use_by=clock_timestamp()-interval '1 second' WHERE user_id=$1 AND code=$2",[owner,coccinelles]);
          expect(await counts()).toEqual([0,0]);
        } finally {await db.exec("ROLLBACK");}
        await db.exec(patch);
        expect((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_apply_pbi_zone(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)','execute') AS allowed")).rows[0]).toEqual({allowed:false});
        // Repeat the paid release with exactly five stock units. These checks
        // run in an isolated branch so the original single-cell test is intact.
        for (const area of [5,10]) {
          await db.exec("BEGIN");
          try {
            const state=structuredClone(runs[0]);
            state.warehouse!.activeAreaM2=area;
            const zone=state.warehouse!.zones.find(z=>z.id==="A")!;
            zone.width=5;zone.height=area/5;
            await db.query("UPDATE kq_runs SET state=$1 WHERE id=$2",[state,ids[0]]);
            const anchor={zoneId:"A",x:3,y:0};
            const next=applyKqCareProduct(state,code,anchor);
            const simulation=kqQueueRunCare(state,code,careKey,anchor,undefined,origin,area);
            const releaseZone=(quoted:number=area,submitted=simulation)=>db.query<{data:{pbiCoverage:number;replayed:boolean;inventory:{productCode:string;quantity:number}[]}}>(
              "SELECT rpc_kq_apply_pbi_zone($1,$2,$3,$4,$5,$6,$7,$8) data",
              [owner,ids[0],code,careKey,version,next,submitted,quoted]);
            const refused=async(quoted:number,reason:string,submitted=simulation)=>{
              await db.exec("SAVEPOINT before_release");
              await expect(releaseZone(quoted,submitted)).rejects.toThrow(reason);
              await db.exec("ROLLBACK TO before_release");
            };
            await refused(area-1,"kq_care_price_changed");
            await refused(area,"kq_care_invalid_target",queued);
            if(area===10){
              await refused(area,"kq_pbi_zone_stock");
              expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions")).rows[0]).toEqual({count:0});
              expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:5});
              expect((await db.query("SELECT state FROM kq_runs WHERE id=$1",[ids[0]])).rows[0]).toEqual({state});
              // This run was seeded with historic inventory. Without a seed
              // record the old charges must remain unavailable to this zone.
              await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,$2,0,0,'{}')",[ids[0],code]);
              await db.query("INSERT INTO kq_care_inventory(user_id,product_code,quantity,area_quantity) VALUES($1,$2,0,5)",[owner,code]);
            }
            const paid=(await releaseZone()).rows[0].data;
            expect(paid).toMatchObject({pbiCoverage:area,replayed:false});
            const persisted=(await db.query<{state:KqGameState}>("SELECT state FROM kq_runs WHERE id=$1",[ids[0]])).rows[0].state;
            expect(projectKqBedPbi(ids[0],"A",persisted.incidentSimulation,false,area)).toMatchObject({
              status:"current",population:{area,total:50*area},releases:[{origin,code,population:{initial:50*area}}]
            });
            expect(paid.inventory.find(p=>p.productCode===code)?.quantity??0).toBe(0);
            expect((await releaseZone()).rows[0].data).toMatchObject({pbiCoverage:area,replayed:true});
            await refused(area-1,"kq_care_request_mismatch");
            expect((await db.query("SELECT pbi_zone_units FROM kq_care_interventions")).rows).toEqual([{pbi_zone_units:area}]);
            expect((await db.query("SELECT consumed FROM kq_warehouse_run_inputs WHERE run_id=$1 AND code=$2",[ids[0],code])).rows[0]).toEqual({consumed:area});
            expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:0});
            expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1",[owner])).rows[0]).toEqual({cash_cents:20000-price});
          } finally {await db.exec("ROLLBACK");}
        }
      }
      const first=(await confirm()).rows[0].data;
      expect(first).toMatchObject({chargedCents:0,replayed:false});
      expect(first.state.incidentSimulation?.interventions[0]).toMatchObject({action:code,effect:"pending",dueDay:due});
      expect((await confirm()).rows[0].data.replayed).toBe(true);
      const stored = await db.query<{state:KqGameState;revision:string}>(
        "SELECT state, updated_at::text AS revision FROM kq_runs WHERE id=$1",[ids[0]]);
      const saved = stored.rows[0];
      const endDay=code==="CARE-STRATIOLAELAPS"?46:due;
      if(code==="CARE-STRATIOLAELAPS"){
        expect(saved.state.incidentSimulation?.pbiCohorts).toMatchObject([{receipt:careKey,code,version:2,energy:80,origin}]);
        const start=saved.state.incidentSimulation!;
        const checkpoints = [
          {day:9,stage:"adult",visible:true,parentPresent:false},
          {day:13,stage:"descendants",visible:true,parentPresent:true},
          {day:22,stage:"established",visible:true,parentPresent:true},
          {day:23,stage:"established",visible:true,parentPresent:true},
          {day:32,stage:"established",visible:true,parentPresent:false},
          {day:endDay,stage:"ended",visible:false,parentPresent:false},
        ] as const;
        const trace=[];
        const read = async (id:string) => (await db.query<{state:KqGameState;revision:string}>(
          "SELECT state, updated_at::text AS revision FROM kq_runs WHERE id=$1",[id])).rows[0];
        let lastDay=9;
        for (const {day,stage,visible,parentPresent} of checkpoints) {
          const left=await read(ids[0]),right=await read(ids[1]);
          const current=left.state.incidentSimulation!;
          if (day!==lastDay) {
            const batch=JSON.stringify([{id:ids[0],updatedAt:left.revision,simulation:advanceKqIncidents(current,day,[])},
              {id:ids[1],updatedAt:right.revision,simulation:advanceKqIncidents(right.state.incidentSimulation!,day,[])}]);
            const settle=()=>db.query<{ok:boolean}>("SELECT rpc_kq_settle_incidents($1,$2) ok",[owner,batch]);
            expect((await settle()).rows[0].ok).toBe(true);
            expect((await settle()).rows[0].ok).toBe(false); // stale retry cannot overwrite or accrue time twice
          }
          // Fresh database read, then the projection used by the cutaway.
          const persisted=(await read(ids[0])).state.incidentSimulation!;
          expect(isKqIncidentState(persisted)).toBe(true);
          expect(persisted).toEqual(advanceKqIncidents(start,day,[]));
          expect(persisted.pbiCohorts?.[0].origin).toEqual(origin);
          const projection=projectKqBedPbi(ids[0],"A",persisted);
          if(projection.status!=="current")throw new Error("Unreopenable PBI snapshot");
          expect(projection.releases).toMatchObject([{id:`pbi:${ids[0]}:${careKey}`,visible,life:{stage,parentPresent}}]);
          expect(projectKqBedPbi(ids[1],"B",(await read(ids[1])).state.incidentSimulation)).toEqual({status:"current",releases:[]});
          const {life}=projection.releases[0];
          const noRelay={...start,pbiCohorts:start.pbiCohorts?.map(c=>({...c,relayEnabled:undefined}))};
          const pressure=persisted.incidents[0].pressure;
          const controlPressure=advanceKqIncidents(noRelay,day,[]).incidents[0].pressure;
          expect(pressure).toBe(day>=23&&day<45?controlPressure-4:controlPressure);
          expect(life?.lastRelayDay).toBe(day<23?undefined:Math.min(day,44));
          trace.push({pressure,controlPressure,lastRelayDay:life?.lastRelayDay,day,stage,visible,parentPresent,scale:life?.scale,vitality:life?.vitality,endedDay:life?.endedDay,endReason:life?.endReason});
          lastDay=day;
        }
        expect(trace.at(-1)).toMatchObject({endedDay:45,endReason:"age"});
        // After the brood expires, pressure can catch up but the receipt is unchanged.
        const without={...start,pbiCohorts:undefined};
        const persisted=(await read(ids[0])).state.incidentSimulation!;
        const control=advanceKqIncidents(without,endDay,[]);
        expect(persisted.incidents).toEqual(control.incidents);
        expect(persisted.interventions).toEqual(control.interventions);
        if(process.env.KQ_PBI_CYCLE_WITNESS)await writeFile(process.env.KQ_PBI_CYCLE_WITNESS,JSON.stringify({species:code,trace,oneOrigin:true,
          oneDose:charges-((await db.query<{quantity:number}>("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0].quantity),
          sameAsCatchup:true,noCohortInSecondBed:true,noAdditionalTreatment:true},null,2)+"\n");
      }else expect(saved.state.incidentSimulation?.pbiCohorts).toBeUndefined();

      expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code=$2",[owner,code])).rows[0]).toEqual({quantity:charges-1});
      const sibling=code==="CARE-STRATIOLAELAPS"?{...runs[1],incidentSimulation:advanceKqIncidents(runs[1].incidentSimulation!,endDay,[])}:runs[1];
      expect((await db.query("SELECT state FROM kq_runs WHERE id=$1",[ids[1]])).rows[0]).toEqual({state:sibling});
      expect((await db.query("SELECT count(*)::int count FROM kq_care_interventions WHERE run_id=$1",[ids[0]])).rows[0]).toEqual({count:1});
      expect((await db.query("SELECT has_function_privilege('authenticated','public.kq_warehouse_next_live_delivery(uuid,text,timestamptz)','execute') AS helper")).rows[0]).toEqual({helper:false});
    } finally { await db.close(); }
  }, 90000);

  it("records the inspection and debits one care dose on confirmation, then reports its result after login", async () => {
    const db = new PGlite();
    try {
      await installIncidentCare(db);
      await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,20000)", [owner]);
      await db.query("INSERT INTO kq_warehouse_input_stock(user_id,code,quantity,issued,remaining_units) VALUES($1,'CARE-IRON',2,2,'{[0,2)}')", [owner]);

      const base = createKqWarehouseStarter();
      const zones = ["A", "B"].map((id, i) => ({ ...base.zones[0], id, name: id, width: 1, height: 1, x: i + 1, y: 1 }));
      const plan = getKqWarehouseQuote({ ...base, zones }).nextState;
      const runs = zones.map(({ id }, index) => {
        const game = startKqGame(442, { warehouse: getKqWarehouseRunSnapshot(plan, 0, id, 2, 2, 2, undefined, 2), careInvestigations: true, varietyCode: "HH2026-002" });
        const empty = createKqIncidentState(9);
        const simulation = id === "A" ? advanceKqIncidents(seedKqIncident(empty, { id: "sign-a", zoneId: "A", cause: "IRON", day: 9 }), 10, []) : {
          ...createKqIncidentState(10), seedKey:21, extendedSchedule:true as const, soilSchedule:true as const,
          nutritionNeedsEvidence:true as const,
        };
        const state: KqGameState = { ...game, incidentVersion: 1, incidentSimulation: simulation,
          warehousePreparations: { [id]: { used: {}, vacuum: false, mop: false, hygieneM2: 0, irrigatedM2: 0 } } };
        return { id: ids[index], state, updatedAt: version, simulation, plantedDay: 8 };
      });
      for (const [i, run] of runs.entries()) {
        await db.query("INSERT INTO kq_runs (id,user_id,status,started_at,updated_at,warehouse_zone_id,state) VALUES($1,$2,'active','2024-01-01T00:00:00Z',$3,$4,$5)", [run.id, owner, version, zones[i].id, run.state]);
        await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,'CARE-IRON',0,0,'{[0,2)}')", [run.id]);
      }

      const advanceBatch = (rows: typeof runs) => kqSettledIncidentRuns(rows, 13);
      const apply = async (batch: ReturnType<typeof advanceBatch>) => (await db.query<{ ok: boolean }>(
        "SELECT rpc_kq_settle_incidents($1,$2) ok", [owner, JSON.stringify(batch)],
      )).rows[0].ok;
      // Test-only PostgREST adapter: real player routes and SQL, with
      // fixture authentication and clock. No remote project is used.
      const clock = { businessStartedAt: "2024-01-01T00:00:00Z", serverNow: "2024-01-03T00:00:00Z" };
      expect(kqDay(clock.businessStartedAt, Date.parse(clock.serverNow))).toBe(13);
      const dayTen = { ...clock, serverNow: "2024-01-02T12:00:00Z" };
      expect(kqDay(dayTen.businessStartedAt, Date.parse(dayTen.serverNow))).toBe(10);
      testBoundary.clock.mockResolvedValue(dayTen);
      const writes: boolean[] = [];
      const observedWrites: boolean[] = [];
      const careErrors: string[] = [];
      testBoundary.client.mockReturnValue({
        async rpc(name: string, args?: {
          p_user_id: string; p_runs?: ReturnType<typeof advanceBatch>; p_run_id?: string;
          p_expected_updated_at?: string; p_simulation?: KqGameState["incidentSimulation"];
          p_product_code?: string; p_request_key?: string; p_target?: unknown; p_next_state?: KqGameState;
        }) {
          if (name === "rpc_kq_incident_clock_cutover") return { data: null, error: null };
          if (args && (name === "rpc_kq_care_intervention_receipt" || name === "rpc_kq_apply_incident_care")) {
            try {
              const { rows } = name === "rpc_kq_care_intervention_receipt"
                ? await db.query<{ data: unknown }>("SELECT rpc_kq_care_intervention_receipt($1,$2,$3,$4,$5) data",
                  [args.p_user_id, args.p_run_id, args.p_request_key, args.p_product_code, args.p_target ?? null])
                : await db.query<{ data: unknown }>("SELECT rpc_kq_apply_incident_care($1,$2,$3,$4,$5,$6,$7) data",
                  [args.p_user_id, args.p_run_id, args.p_product_code, args.p_request_key, args.p_expected_updated_at, args.p_next_state, args.p_simulation]);
              return { data: rows[0].data, error: null };
            } catch (error) {
              careErrors.push(error instanceof Error ? error.message : String(error));
              return { data: null, error: { message: error instanceof Error ? error.message : String(error) } };
            }
          }
          if (name === "rpc_kq_record_incident_action" && args?.p_user_id === owner) {
            const { rows } = await db.query<{ ok: boolean }>("SELECT rpc_kq_record_incident_action($1,$2,$3,$4) ok",
              [owner, args.p_run_id, args.p_expected_updated_at, args.p_simulation]);
            observedWrites.push(rows[0].ok);
            return { data: rows[0].ok, error: null };
          }
          if (name !== "rpc_kq_settle_incidents" || args?.p_user_id !== owner || !args.p_runs) throw new Error("Unexpected RPC");
          const data = await apply(args.p_runs);
          writes.push(data);
          return { data, error: null };
        },
        from(table: string) {
          const conditions = new Map<string, string>();
          let selectedIds: string[] | undefined;
          const rows = async () => {
            if (table === "kq_card_burn_receipts") return { data: [], error: null };
            if (table !== "kq_runs" || !conditions.has("user_id")) throw new Error("Unexpected run query");
            const result = await db.query<{
              id: string; state: KqGameState; status: string; started_at: string; updated_at: string;
            }>(`SELECT id,state,status,started_at::text,updated_at::text FROM kq_runs
              WHERE user_id=$1 AND status='active' ORDER BY started_at,id`, [conditions.get("user_id")]);
            return { data: result.rows.filter(row => (!selectedIds || selectedIds.includes(row.id))
              && (!conditions.has("id") || conditions.get("id") === row.id)), error: null };
          };
          const chain = {
            select() { return chain; }, eq(k: string, v: string) { conditions.set(k, v); return chain; },
            async maybeSingle() { const result = await rows(); return { data: result.data[0] ?? null, error: result.error }; },
            is() { return chain; }, limit: rows, in(_key: string, values: string[]) { selectedIds = values; return chain; },
            order() { return chain; }, then(onResult: (result: Awaited<ReturnType<typeof rows>>) => unknown) {
              return rows().then(onResult);
            },
          };
          return chain;
        },
      });
      const request = () => new Request(`http://localhost/api/arena/placard/runs?runId=${ids[0]}&zoneId=A`);
      const observation = (action: "inspect" | "isolate", runId = ids[0]) => postIncident(
        new Request(`http://localhost/api/arena/placard/runs/${runId}/incidents`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, id: "sign-a" }),
        }), { params: Promise.resolve({ runId }) });
      const read = async () => (await db.query<{ id: string; updatedAt: string; state: KqGameState }>(
        'SELECT id, updated_at::text AS "updatedAt", state FROM kq_runs ORDER BY id',
      )).rows;
      // Exercise the trust boundary independently of the scheduler. Nothing
      // in the batch (including updated_at) may change on a rejected write.
      const original = await read();
      const candidate = advanceBatch(runs);
      const invalid = async (edit: (batch: typeof candidate) => void) => {
        const batch = structuredClone(candidate);
        edit(batch);
        await expect(apply(batch)).rejects.toThrow("kq_incident_invalid_simulation");
        expect(await read()).toEqual(original);
      };
      await invalid(([a]) => { a.simulation.incidents.push(a.simulation.incidents[0]); });
      await invalid(([a]) => { a.simulation.incidents[0].lastDay--; });
      await invalid(([a]) => { a.simulation.incidents = []; });
      await invalid(([a]) => { a.simulation.incidents[0].appearedDay++; });
      await invalid(([a,b]) => { b.simulation.incidents = [{ ...a.simulation.incidents[0], zoneId: "B", appearedDay: 11 }]; });
      await invalid(([a,b]) => { b.simulation.incidents = [{ ...a.simulation.incidents[0], zoneId: "B", id: "late" }]; });
      await invalid(([, b]) => { b.simulation.day = 9; delete b.simulation.recapFrom; });
      await invalid(([, b]) => { b.simulation.day = 12; });
      await invalid(([a]) => {
        const receipt = { id: "inspect:sign-a", incidentId: "sign-a", action: "inspect", day: 13, dueDay: 13, effect: "effective" } as const;
        a.simulation.interventions = [receipt, receipt];
      });
      expect(await apply(candidate.slice(0, 1))).toBe(false);
      expect(await apply(candidate.map((entry, i) => i ? { ...entry, updatedAt: clock.serverNow } : entry))).toBe(false);
      expect(await read()).toEqual(original);
      testBoundary.session.mockResolvedValue(null);
      expect((await observation("inspect")).status).toBe(401);
      expect((await getRuns(request())).status).toBe(401);
      testBoundary.session.mockResolvedValue({ customerId: otherAccount });
      expect((await observation("inspect")).status).toBe(409);
      expect(observedWrites).toEqual([]);
      expect(writes).toEqual([]);

      testBoundary.session.mockResolvedValue({ customerId: owner });
      const before = await getRuns(request());
      expect(before.status).toBe(200);
      const firstSigns = (await before.json()).activeRun.state.incidentView.observations[0];
      expect(firstSigns.observedDay).toBeUndefined();
      expect((await observation("inspect", ids[1])).status).toBe(409);
      const inspected = await observation("inspect");
      expect(inspected.status).toBe(200);
      const inspectedState = (await inspected.json()).state;
      expect(inspectedState.incidentView.observations[0]).toMatchObject({ id: "sign-a", observedDay: 10 });
      expect(inspectedState.incidentView.observations[0].symptoms.length).toBeGreaterThan(firstSigns.symptoms.length);
      expect(inspectedState.incidentSimulation).toBeUndefined();
      expect((await observation("inspect")).status).toBe(200);
      expect(observedWrites).toEqual([true]);
      expect((await observation("isolate")).status).toBe(200);
      expect((await observation("isolate")).status).toBe(200);
      expect(observedWrites).toEqual([true, true]);
      const current = await read();
      const sector = kqIncidentSector(current[0].state, "sign-a");
      expect(sector).toMatchObject({ zoneId: "A" });
      const requestKey = randomUUID();
      const order = (runId: string, body: unknown) => postCare(new Request(
        `http://localhost/api/arena/placard/runs/${runId}/care`, {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
        }), { params: Promise.resolve({ runId }) });
      const body = { productCode: "CARE-IRON", target: sector, requestKey, expectedUpdatedAt: current[0].updatedAt };
      const charges = async () => (await db.query<{ quantity: number }>(
        "SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='CARE-IRON'", [owner])).rows[0].quantity;
      testBoundary.session.mockResolvedValue(null);
      expect((await order(ids[0], body)).status).toBe(401);
      testBoundary.session.mockResolvedValue({ customerId: otherAccount });
      expect((await order(ids[0], body)).status).toBe(409);
      testBoundary.session.mockResolvedValue({ customerId: owner });
      expect((await order(ids[1], body)).status).toBe(409);
      expect(await charges()).toBe(2);
      expect((await order(ids[0],{...body,placement:{medium:"soil",x:600,y:190}})).status).toBe(409);
      expect((await order(ids[0],{...body,placement:{medium:"canopy",x:9000,y:-92}})).status).toBe(400);
      expect(await charges()).toBe(2);

      const firstOrder = await order(ids[0], body);
      const appliedCare = await firstOrder.json();
      expect(appliedCare, JSON.stringify({ appliedCare, careErrors })).toMatchObject({ replayed: false, chargedCents: 0 });
      expect(firstOrder.status).toBe(200);
      expect(appliedCare.state.incidentView.pendingSectors).toEqual([sector]);
      expect(appliedCare.cashCents).toBe(20000);
      expect(appliedCare.inventory).toContainEqual(expect.objectContaining({ productCode: "CARE-IRON", quantity: 1 }));
      expect(appliedCare.state.incidentSimulation).toBeUndefined();
      expect(await charges()).toBe(1);
      expect((await (await order(ids[0], body)).json()).replayed).toBe(true);
      expect((await order(ids[0], { ...body, target: { ...sector, x:1 } })).status).toBe(409);
      expect(await charges()).toBe(1);
      const { rows: receipts } = await db.query("SELECT run_id,target FROM kq_care_interventions WHERE user_id=$1", [owner]);
      expect(receipts).toEqual([{ run_id: ids[0], target: sector }]);
      const { rows: hours } = await db.query<{ days: Record<string, unknown> }>("SELECT state#>'{playerWorkDays}' days FROM kq_staff_accounts WHERE user_id=$1", [owner]);
      expect(Object.values(hours[0].days)).toEqual([{ usedHours:0.5 }]);

      const savedBeforeLeaving = await read();
      expect(savedBeforeLeaving[0].state.incidentSimulation!.incidents[0].isolationUntil).toBeGreaterThan(10);
      expect(savedBeforeLeaving[1].state.incidentSimulation).toEqual(runs[1].simulation);

      testBoundary.session.mockResolvedValue(null);
      testBoundary.clock.mockResolvedValue(clock);
      expect((await getRuns(request())).status).toBe(401);
      expect(writes).toEqual([]);
      expect(await read()).toEqual(savedBeforeLeaving);
      const observed = savedBeforeLeaving.map(row => ({ ...row, simulation:row.state.incidentSimulation!, plantedDay:8 }));
      const reconnect = advanceBatch(observed);
      const daily = [11, 12, 13].reduce((snapshot, day) => {
        const progressed = kqSettledIncidentRuns(snapshot, day);
        return snapshot.map((r, i) => ({ ...r, simulation: progressed[i].simulation }));
      }, observed);
      testBoundary.session.mockResolvedValue({ customerId: owner });
      const response = await getRuns(request());
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("no-store");
      const payload = await response.json();
      expect(payload.activeRun.runId).toBe(ids[0]);
      expect(payload.activeRun.state.incidentView.catchup).toMatchObject({ days: 3 });
      expect(payload.activeRun.state.incidentView.recent.map((item: { status: string }) => item.status).sort()).toEqual(["contained", "effective"]);
      expect(payload.activeRun.state.incidentSimulation).toBeUndefined();
      expect(writes).toEqual([true]);
      const again = await getRuns(request());
      expect(await again.json()).toEqual(payload);
      expect(writes).toEqual([true]);
      const saved = await read();
      const lateRetry = await order(ids[0], body);
      expect(lateRetry.status).toBe(200);
      expect((await lateRetry.json()).replayed).toBe(true);
      expect(await charges()).toBe(1);
      expect(await read()).toEqual(saved);
      const reloaded = saved.map(r => {
        const state = parseKqGameSave(encodeKqSave(r.state));
        if (!state?.incidentSimulation) throw new Error("Saved game did not reload");
        const dailyRun = daily.find(d => d.id === r.id)!;
        expect(state.incidentSimulation).toMatchObject({
          day: 13, incidents: dailyRun.simulation.incidents, interventions: dailyRun.simulation.interventions,
        });
        return { ...r, state, simulation: state.incidentSimulation, plantedDay: 8 };
      });
      const publicA = publicKqIncidentRun(reloaded[0].state);
      expect(publicA.incidentSimulation).toBeUndefined();
      expect(publicA.incidentView?.pendingSectors).toEqual([]);
      expect(publicA.incidentView?.recent).toHaveLength(2);
      expect(publicA.incidentView?.recent.map(item => item.status).sort()).toEqual(["contained", "effective"]);
      expect(publicKqIncidentRun(reloaded[1].state).incidentView?.recent).toEqual([]);
      expect(reloaded[1].simulation.incidents).toEqual([]);
      expect(reloaded[1].simulation.nutritionNeedsEvidence).toBe(true);
      expect(kqSettledIncidentRuns(reloaded, 13)).toEqual([]);
      expect(await apply(reconnect)).toBe(false); // stale refresh cannot rewrite the care
      expect(await read()).toEqual(saved);
      const reopened = await PGlite.create({ loadDataDir: await db.dumpDataDir("gzip") });
      try {
        const { rows } = await reopened.query<{ id: string; updatedAt: string; state: KqGameState }>(
          'SELECT id, updated_at::text AS "updatedAt", state FROM kq_runs ORDER BY id');
        expect(rows).toEqual(saved);
      } finally { await reopened.close(); }
    } finally { await db.close(); }
  });
});
