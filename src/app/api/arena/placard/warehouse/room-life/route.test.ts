import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { makeRoomLifeDb } from "../../../../../../../scripts/fixtures/warehouse-room-life-db.mjs";

const mocks = vi.hoisted(() => ({ identity:vi.fn(), allowed:vi.fn(), rpc:vi.fn(), limit:vi.fn(), logRejection:vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:mocks.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:mocks.allowed }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp:() => "127.0.0.1", hitRateLimit:mocks.limit, logRateLimitRejection:mocks.logRejection }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient:() => ({rpc:mocks.rpc}) }));
import { GET, POST } from "./route";

const url = "https://recette.example/api/arena/placard/warehouse/room-life";
const owner = "0ea2b178-b949-4058-8ff0-01a0ce9eaa8f";
const other = "7eec822d-9888-4b9d-9f22-39f8bbb8ec30";
const repair = {assetId:"a",revision:0,expectedCostCents:0,requestKey:"1955cd5e-e87d-4c36-ab8e-0897feed07f7"};
const req = (body:unknown,origin="https://recette.example") =>
  new Request(url,{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
const identity = (customerId=owner) => ({customerId, customer:{email:"tester@example.com"}});
afterEach(() => {vi.unstubAllEnvs();vi.resetAllMocks();});

it("n’accède jamais à la base si l’environnement est fermé ou si l’identité n’est pas admise",async()=>{
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","0");
  vi.stubEnv("VERCEL_ENV","preview");
  expect((await GET(new Request(url+"?asset=a"))).status).toBe(404);
  expect(mocks.identity).not.toHaveBeenCalled();
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  mocks.identity.mockResolvedValue(identity());
  mocks.allowed.mockResolvedValue(false);
  expect((await POST(req(repair))).status).toBe(404);
  mocks.allowed.mockResolvedValue(true);
  expect((await POST(req(repair,"https://ailleurs.example"))).status).toBe(403);
  mocks.limit.mockResolvedValue({allowed:true});
  expect((await POST(req({...repair,userId:other}))).status).toBe(400);
  expect((await POST(req({...repair,assetId:"x".repeat(2200)}))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("freine les réparations répétées avant toute écriture et annonce le délai",async()=>{
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  vi.stubEnv("VERCEL_ENV","preview");
  mocks.identity.mockResolvedValue(identity());
  mocks.allowed.mockResolvedValue(true);
  mocks.limit.mockResolvedValue({allowed:false,retryAfterSeconds:28});
  const result = await POST(req(repair));
  expect(result.status).toBe(429);
  expect(result.headers.get("Retry-After")).toBe("28");
  expect(mocks.logRejection).toHaveBeenCalledExactlyOnceWith({
    endpoint:"POST /api/arena/placard/warehouse/room-life",key:`kq_room_life:${owner}:127.0.0.1`,ip:"127.0.0.1",
    retryAfterSeconds:28,maxHits:20,windowSeconds:60,
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("en production, valide la session et l’accès au jeu pour un joueur ordinaire", async()=>{
  vi.stubEnv("VERCEL_ENV","production");
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","0");
  vi.stubEnv("KQ_ROOM_LIFE_ADMIN_ROLLOUT","0");
  vi.stubEnv("KQ_GAME_MAINTENANCE","false");
  expect((await GET(new Request(url+"?asset=a"))).status).toBe(404);
  expect(mocks.allowed).not.toHaveBeenCalled();
  mocks.identity.mockResolvedValue(identity());
  mocks.allowed.mockResolvedValue(false);
  expect((await GET(new Request(url+"?asset=a"))).status).toBe(404);
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.allowed.mockResolvedValue(true);
  mocks.rpc.mockResolvedValue({data:{assetId:"a",revision:0,usedSeconds:0,remainingSeconds:10512000,usableSeconds:10512000,operational:true,repairCents:0,cashCents:10000},error:null});
  expect((await GET(new Request(url+"?asset=a"))).status).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_room_life_read",{p_user_id:owner,p_asset_id:"a"});
});

it("exécute les routes du jeu sur une copie de la migration, avec des comptes fictifs isolés",async()=>{
  const db = await makeRoomLifeDb();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL DEFAULT '{}');");
    await db.exec(readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8"));
    await db.exec("CREATE TABLE public.room_life_test_time(t timestamptz NOT NULL); CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT t FROM public.room_life_test_time $$;");
    await db.query("INSERT INTO public.room_life_test_time VALUES('2026-01-01T00:00:00Z')");
    const plan = {floor:{columns:10,rows:10},zones:[{id:"north",x:1,y:0,width:1,height:1}],roomEquipment:[{id:"device",assetId:"a",code:"SIM-CLIMATE-UNIT-01",x:1,y:1},{id:"backup",assetId:"b",code:"SIM-CLIMATE-UNIT-01",x:2,y:1}]};
    const assets = ["a","b"].map(id=>({id,quantity:1,kind:"option",code:"SIM-CLIMATE-UNIT-01",zoneId:null,wearPercent:0,purchaseUnitCents: id === 'a' ? 28999 : null}));
    for (const [user,strength] of [[owner,"handyperson"],[other,"merchant"]]) {
      await db.query("INSERT INTO auth.users VALUES($1)",[user]);
      await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[user]);
      await db.query("INSERT INTO public.kq_commerce_accounts VALUES($1)",[user]);
      await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey',$2)",[user,strength]);
      await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,$3)",[user,JSON.stringify(plan),JSON.stringify(assets)]);
      if(user===owner) await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[user]);
      await db.query("INSERT INTO public.kq_runs(id,user_id,warehouse_zone_id,status) VALUES(gen_random_uuid(),$1,'north','active')",[user]);
    }
    await db.query("UPDATE public.room_life_test_time SET t=t+interval '10512000 seconds'");
    vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");vi.stubEnv("VERCEL_ENV","preview");
    mocks.identity.mockResolvedValue(identity());
    mocks.allowed.mockResolvedValue(true);
    mocks.limit.mockResolvedValue({allowed:true});
    mocks.rpc.mockImplementation(async (op,args) => {
      const reading = op === "rpc_kq_room_life_read";
      await db.exec("SET ROLE service_role");
      try {const params = [args.p_user_id,args.p_asset_id];
        if (!reading) params.push(args.p_revision,args.p_expected_cost_cents,args.p_request_key);
        const result = await db.query<{r:unknown}>(reading ?
          "SELECT public.rpc_kq_room_life_read($1,$2) r" :
          "SELECT public.rpc_kq_room_life_repair($1,$2,$3,$4,$5) r",params);
        return {data:result.rows[0].r};
      } catch (e) {return {error:{message:e instanceof Error?e.message:String(e)}};}
      finally {await db.exec("RESET ROLE");}
    });
    const first = await GET(new Request(url+"?asset=a"));
    expect(first.headers.get("Cache-Control")).toBe("no-store");
    expect(await first.json()).toMatchObject({assetId:"a",operational:false,usableSeconds:10512000,repairCents:0});
    await db.query("UPDATE public.room_life_test_time SET t=t+interval '80 seconds'");
    const backupBeforeRepair = await GET(new Request(url+"?asset=b"));
    expect(await backupBeforeRepair.json()).toMatchObject({assetId:"b",usedSeconds:80,operational:true});
    expect((await db.query("SELECT count(*)::int AS n FROM public.kq_room_life_service_history")).rows).toEqual([{n:0}]);
    mocks.identity.mockResolvedValue(identity(other));
    expect((await POST(req(repair))).status).toBe(404);
    mocks.identity.mockResolvedValue(identity());
    expect(await (await POST(req(repair))).json()).toMatchObject({assetId:"a",usedSeconds:0,remainingSeconds:2628000,paidCents:0,operational:true,replayed:false});
    expect(await (await POST(req(repair))).json()).toMatchObject({assetId:"a",paidCents:0,replayed:true});
    expect(await (await GET(new Request(url+"?asset=b"))).json()).toMatchObject({assetId:"b",usedSeconds:80,operational:true});
    expect((await db.query("SELECT user_id FROM public.kq_room_life_repair_actions")).rows).toEqual([{user_id:owner}]);
    expect((await db.query("SELECT user_id FROM public.kq_room_life_cursor")).rows).toEqual([{user_id:owner}]);
    await db.query("INSERT INTO public.kq_room_life_preview_accounts VALUES($1)",[other]);
    await db.query("UPDATE public.kq_runs SET status='completed' WHERE user_id=$1",[other]);
    await db.query("INSERT INTO public.kq_runs(id,user_id,warehouse_zone_id,status) VALUES(gen_random_uuid(),$1,'north','active')",[other]);
    await db.query("UPDATE public.room_life_test_time SET t=t+interval '10512000 seconds'");
    mocks.identity.mockResolvedValue(identity(other));
    const paidQuote = await (await GET(new Request(url+"?asset=a"))).json();
    expect(paidQuote).toMatchObject({assetId:"a",operational:false,repairCents:9666,cashCents:100000});
    const paid={...repair,revision:paidQuote.revision,expectedCostCents:paidQuote.repairCents};
    expect((await POST(req({...paid,expectedCostCents:0}))).status).toBe(409);
    await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=9665 WHERE user_id=$1",[other]);
    expect((await POST(req(paid))).status).toBe(402);
    expect(await (await GET(new Request(url+"?asset=a"))).json()).toMatchObject({operational:false,cashCents:9665});
    await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=10000 WHERE user_id=$1",[other]);
    await db.exec("ALTER TABLE public.kq_treasury_journal ADD CONSTRAINT temporary_failure CHECK(kind<>'maintenance')");
    expect((await POST(req(paid))).status).toBe(503);
    expect(await (await GET(new Request(url+"?asset=a"))).json()).toMatchObject({operational:false,cashCents:10000});
    await db.exec("ALTER TABLE public.kq_treasury_journal DROP CONSTRAINT temporary_failure");
    expect(await (await POST(req(paid))).json()).toMatchObject({assetId:"a",operational:true,remainingSeconds:2628000,paidCents:9666,cashCents:334,replayed:false});
    expect(await (await POST(req(paid))).json()).toMatchObject({paidCents:9666,cashCents:334,replayed:true});
    expect((await POST(req({...paid,expectedCostCents:0}))).status).toBe(409);
    expect((await db.query("SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1",[other])).rows).toEqual([{cash_cents:334}]);
    expect((await db.query("SELECT revision::int FROM public.kq_commerce_accounts WHERE user_id=$1",[other])).rows).toEqual([{revision:1}]);
    expect((await db.query("SELECT account,balance_cents::int FROM public.kq_treasury_balances WHERE user_id=$1 ORDER BY account",[other])).rows)
      .toEqual([{account:"expense_maintenance",balance_cents:9666},{account:"suspense",balance_cents:-9666}]);
    expect(await (await GET(new Request(url+"?asset=b"))).json()).toMatchObject({repairCents:null});
    await db.query("UPDATE public.room_life_test_time SET t=t+interval '2627999 seconds'");
    expect(await (await GET(new Request(url+"?asset=a"))).json()).toMatchObject({operational:true,remainingSeconds:1});
    await db.query("UPDATE public.room_life_test_time SET t=t+interval '1 second'");
    expect(await (await GET(new Request(url+"?asset=a"))).json()).toMatchObject({operational:false,remainingSeconds:0,usableSeconds:2628000});
    for (const role of ["anon","authenticated"]) {
      expect((await db.query("SELECT has_function_privilege($1,'public.rpc_kq_room_life_repair(uuid,text,integer,integer,uuid)','execute') AS allowed",[role])).rows).toEqual([{allowed:false}]);
    }
    expect((await db.query("SELECT has_table_privilege('service_role','public.kq_room_life_repair_actions','INSERT') AS allowed")).rows).toEqual([{allowed:false}]);
  } finally {await db.close();}
},30_000);

it("ouvre le suivi aux anciens et nouveaux entrepôts sans modifier leur solde",async()=>{
  const db = await makeRoomLifeDb();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,status text NOT NULL,state jsonb NOT NULL DEFAULT '{}');");
    await db.exec(readFileSync("supabase/migrations/20261214063000_kq_room_life_preview.sql","utf8"));
    await db.exec("CREATE FUNCTION public.kq_postharvest_sync_config(uuid,jsonb,timestamptz) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;");
    for (const id of [owner,other]) {
      await db.query("INSERT INTO auth.users VALUES($1)",[id]);
      await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[id]);
    }
    const add = "INSERT INTO public.kq_warehouse_layouts(user_id,state,culture_assets) VALUES($1,'{\"zones\":[]}','[]')";
    await db.query(add,[owner]);
    await db.exec(readFileSync("supabase/migrations/20261219143000_kq_equipment_players.sql","utf8"));
    await db.query(add,[other]);
    expect((await db.query("SELECT count(*)::int AS n FROM public.kq_room_life_preview_accounts JOIN public.kq_room_life_cursor USING(user_id) JOIN public.kq_equipment_wallets USING(user_id) WHERE cash_cents=100000")).rows).toEqual([{n:2}]);
  } finally {await db.close();}
},30_000);
