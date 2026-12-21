import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { makeRoomLifeDb } from "../../../../../../../scripts/fixtures/warehouse-room-life-db.mjs";

const mocks = vi.hoisted(() => ({ identity:vi.fn(), playerAccess:vi.fn(), rpc:vi.fn(), limit:vi.fn() }));
vi.mock("@/lib/customer-backend", () => ({ getCurrentCustomerSessionByBackend:mocks.identity }));
vi.mock("@/lib/kanab-quest-player-request-access", () => ({ isKqPlayerIdentityEnabled:mocks.playerAccess }));
vi.mock("@/lib/security-rate-limit", () => ({ getRequestIp:() => "127.0.0.1", hitRateLimit:mocks.limit }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient:() => ({rpc:mocks.rpc}) }));
import { GET, POST } from "./route";

const url = "https://recette.example/api/arena/placard/warehouse/room-life";
const owner = "0ea2b178-b949-4058-8ff0-01a0ce9eaa8f";
const other = "7eec822d-9888-4b9d-9f22-39f8bbb8ec30";
const req = (body:unknown,origin="https://recette.example") =>
  new Request(url,{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
const identity = (customerId=owner) => ({customerId, customer:{email:"tester@example.com"}});
afterEach(() => {vi.unstubAllEnvs();vi.resetAllMocks();});

const sql = (name:string) => readFileSync("supabase/migrations/"+name+".sql","utf8");
const definition = (file:string, name:string) => {
  const block = sql(file).match(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`))?.[0];
  if (!block) throw new Error(name);
  return block;
};
const id = (n:number) => "10000000-0000-4000-8000-"+String(n).padStart(12,"0");
const label = (n:number) => "postharvest:"+id(n);
const view = (n:number) => GET(new Request(url+"?asset="+label(n)));
const command = (n:number, key:number, price:number, revision=1) =>
  ({assetId:label(n),requestKey:id(key),expectedCostCents:price,revision});
const repair = (...args:Parameters<typeof command>) => POST(req(command(...args)));
function authorize() {
  vi.stubEnv("KQ_ROOM_LIFE_SANDBOX","1");
  vi.stubEnv("VERCEL_ENV","preview");
  mocks.identity.mockResolvedValue(identity());
  mocks.playerAccess.mockResolvedValue(true);
  mocks.limit.mockResolvedValue({allowed:true});
}

it.each(["anonyme","joueur sans accès"] as const)("refuse la lecture et la réparation : %s",async(profile)=>{
  authorize();
  const session = profile === "anonyme" ? null : identity();
  mocks.identity.mockResolvedValue(session);
  mocks.playerAccess.mockResolvedValue(false);
  expect((await view(12)).status).toBe(404);
  expect((await repair(12,101,9666)).status).toBe(404);
  if (session) {
    expect(mocks.playerAccess).toHaveBeenCalledTimes(2);
    expect(mocks.playerAccess).toHaveBeenCalledWith(session);
  } else expect(mocks.playerAccess).not.toHaveBeenCalled();
  expect(mocks.limit).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("refuse les identifiants invalides et ne confirme pas de reçu sans la bonne opération",async()=>{
  authorize();
  expect((await GET(new Request(url+"?asset=postharvest:foo"))).status).toBe(400);
  expect((await POST(req({...command(1,2,10),assetId:"postharvest:foo"}))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.rpc.mockResolvedValue({data:{assetId:label(1),revision:2,usedSeconds:0,remainingSeconds:2628000,
    usableSeconds:2628000,operational:true,paidCents:10,repairCents:10,cashCents:90,requestKey:id(3)}});
  expect((await repair(1,2,10)).status).toBe(503);
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("rpc_kq_postharvest_life_repair",{
    p_user_id:owner,p_asset_id:id(1),p_revision:1,p_expected_cost_cents:10,p_request_key:id(2),
  });
});

it("répare uniquement l’exemplaire installé, au prix payé, en atomisant compteur, reçu et journal",async()=>{
  const db = await makeRoomLifeDb();
  try {
    await db.exec("CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,campaign_id uuid,status text NOT NULL,state jsonb NOT NULL DEFAULT '{}');");
    await db.exec(sql("20261214063000_kq_room_life_preview"));
    await db.exec(`CREATE TABLE public.test_clock(t timestamptz NOT NULL);
      INSERT INTO public.test_clock VALUES('2026-01-01T00:00:00Z');
      CREATE OR REPLACE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT t FROM public.test_clock $$;`);
    await db.exec(definition("20261209000900_kq_dryer_extraction","kq_dryer_appliance"));
    await db.exec(definition("20261018000600_kq_postharvest_prices_and_climate_billing","kq_storage_climate_quote"));
    await db.exec(sql("20261214063400_kq_postharvest_service_preview"));
    // The full lot journal is covered by the dedicated drying tests. Import
    // the actual history and meter, not a constant failure or fictitious age.
    const life = sql("20261214063700_kq_dryer_service_segments");
    const table = life.match(/CREATE TABLE public\.kq_postharvest_repairs\([\s\S]*?FROM PUBLIC,anon,authenticated,service_role;/)?.[0];
    if (!table) throw new Error("Missing repair history");
    await db.exec(table);
    await db.exec(definition("20261214063700_kq_dryer_service_segments","kq_postharvest_life"));
    await db.exec(sql("20261214063900_kq_postharvest_life_repair"));
    await db.exec(definition("20261214063700_kq_dryer_service_segments","kq_dryer_outages"));
    await db.exec(definition("20261214063700_kq_dryer_service_segments","kq_dryer_failed_codes"));
    await db.exec(sql("20261214063950_kq_postharvest_life_report"));
    await db.exec(sql("20261219143000_kq_equipment_players"));
    const fan = "KQ-DRY-FAN", cooler = "SIM-STORAGE-CLIMATE-01";
    const plan = {floor:{columns:10,rows:10},zones:[],storageClimateCode:cooler,dryingApplianceLayout:1,
      dryingClimate:{airflow:true},serviceZones:[
        {id:"rack",kind:"storage",x:2,y:4,width:1,height:1},
        {id:"fan",kind:"drying",deviceCode:fan,x:3,y:4,width:1,height:1}]};
    for (const [user,strength,base] of [[owner,"merchant",10],[other,"handyperson",20]] as const) {
      await db.query("INSERT INTO auth.users VALUES($1)",[user]);
      await db.query("INSERT INTO public.kq_equipment_wallets VALUES($1)",[user]);
      await db.query("INSERT INTO public.kq_commerce_accounts VALUES($1)",[user]);
      await db.query("INSERT INTO public.arena_chanvrier_profiles(user_id,nickname,gender,clothing,skin,strength) VALUES($1,'temoin','male','teal','honey',$2)",[user,strength]);
      for(const [offset,code,paid] of [[1,fan,1999],[2,cooler,28999],[3,cooler,29999]] as const){
        await db.query(`INSERT INTO public.kq_postharvest_assets(user_id,id,code,paid_cents,purchase_request,unit_ordinal,acquired_at)
          VALUES($1,$2,$3,$4,$5,$6,public.kq_room_life_now())`,[user,id(base+offset),code,paid,id(100+base),offset]);
      }
      await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2,'[]')",[user,plan]);
    }
    expect((await db.query("SELECT user_id FROM public.kq_room_life_preview_accounts ORDER BY user_id")).rows)
      .toEqual([owner,other].sort().map(user_id => ({user_id})));
    const tick = (seconds:number) => db.query("UPDATE public.test_clock SET t=t+$1 * interval '1 second'",[seconds]);
    const roomReport = async () => (await db.query<{ report:unknown }>(
      "SELECT public.rpc_kq_postharvest_service_read($1) report",[owner])).rows[0].report;
    const counts = async () => (await db.query(`SELECT
       (SELECT count(*)::int FROM public.kq_postharvest_repairs) repairs,
       (SELECT count(*)::int FROM public.kq_room_life_repair_actions) receipts,
       (SELECT count(*)::int FROM public.kq_treasury_journal) entries,
       (SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=$1) cash`,[owner])).rows[0];
    authorize();
    mocks.rpc.mockImplementation(async (op,args) => {
      const reading = op === "rpc_kq_postharvest_life_read";
      const replace = op === "rpc_kq_postharvest_replace";
      if (!reading && !replace && op !== "rpc_kq_postharvest_life_repair") throw new Error("Wrong RPC");
      await db.exec("SET ROLE service_role");
      try {
        const params = [args.p_user_id,args.p_asset_id];
        if (!reading) params.push(args.p_revision,args.p_expected_cost_cents,args.p_request_key);
        if (replace) params.splice(4,0,args.p_expected_credit_cents);
        const result = await db.query<{r:unknown}>(replace ?
          "SELECT public.rpc_kq_postharvest_replace($1,$2,$3,$4,$5,$6) r" : reading ?
          "SELECT public.rpc_kq_postharvest_life_read($1,$2) r" :
          "SELECT public.rpc_kq_postharvest_life_repair($1,$2,$3,$4,$5) r",params);
        return { data:result.rows[0].r };
      } catch (e) {return {error:{message:e instanceof Error?e.message:String(e)}};}
      finally {await db.exec("RESET ROLE");}
    });
    await tick(10511999);
    await db.exec("BEGIN READ ONLY");
    expect(await (await view(12)).json()).toMatchObject({assetId:label(12),revision:1,repairCents:9666,operational:true,remainingSeconds:1});
    await db.exec("COMMIT");
    expect((await repair(12,101,9666)).status).toBe(409);
    await tick(1);
    expect(await (await view(12)).json()).toMatchObject({operational:false,remainingSeconds:0,usableSeconds:10512000});
    expect(await roomReport()).toMatchObject({assets:{
      "dry:fan":{assetId:id(11),failed:false,seconds:0,usableSeconds:10512000},
      "storage:SIM-STORAGE-CLIMATE-01":{assetId:id(12),failed:true,seconds:10512000,usableSeconds:10512000}
    }});
    expect(await (await view(11)).json()).toMatchObject({operational:true,usedSeconds:0});
    const movedPlan = {...plan,serviceZones:plan.serviceZones.map(zone =>
      zone.id === "fan" ? {...zone,x:5,y:2} : zone)};
    await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,movedPlan]);
    expect(await (await view(11)).json()).toMatchObject({assetId:label(11),revision:1,operational:true,usedSeconds:0});
    expect(await roomReport()).toMatchObject({assets:{"dry:fan":{assetId:id(11),failed:false,seconds:0}}});
    expect((await view(13)).status).toBe(404); // same model, in reserve
    expect((await view(22)).status).toBe(404); // another account
    expect((await repair(22,101,0)).status).toBe(404);
    expect((await repair(13,101,10000)).status).toBe(404);
    expect((await repair(12,101,0)).status).toBe(409);
    expect((await repair(12,101,9666,0)).status).toBe(409);
    await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=9665 WHERE user_id=$1",[owner]);
    expect((await repair(12,101,9666)).status).toBe(402);
    expect(await counts()).toEqual({repairs:0,receipts:0,entries:0,cash:9665});
    await db.query("UPDATE public.kq_equipment_wallets SET cash_cents=100000 WHERE user_id=$1",[owner]);
    await db.exec("ALTER TABLE public.kq_treasury_journal ADD CONSTRAINT force_failure CHECK(false)");
    expect((await repair(12,101,9666)).status).toBe(503);
    expect(await counts()).toEqual({repairs:0,receipts:0,entries:0,cash:100000});
    await db.exec("ALTER TABLE public.kq_treasury_journal DROP CONSTRAINT force_failure");
    expect(await (await repair(12,101,9666)).json()).toMatchObject({revision:2,paidCents:9666,operational:true,
       remainingSeconds:2628000,usedSeconds:0,cashCents:90334,replayed:false});
    expect(await roomReport()).toMatchObject({assets:{
      "dry:fan":{assetId:id(11),failed:false,seconds:0},
      "storage:SIM-STORAGE-CLIMATE-01":{assetId:id(12),failed:false,seconds:0,usableSeconds:2628000}
    }});
    expect(await (await repair(12,101,9666)).json()).toMatchObject({replayed:true,paidCents:9666,cashCents:90334});
    expect((await repair(11,101,666)).status).toBe(409);
    expect((await repair(12,101,9665)).status).toBe(409);
    expect((await repair(12,102,9666)).status).toBe(409);
    expect(await counts()).toEqual({repairs:1,receipts:1,entries:1,cash:90334});
    expect((await db.query("SELECT postings FROM public.kq_treasury_journal")).rows[0]).toMatchObject({
      postings:[{account:"expense_maintenance",deltaCents:9666},{account:"suspense",deltaCents:-9666}]});
    mocks.identity.mockResolvedValue(identity(other));
    expect(await (await repair(22,101,0)).json()).toMatchObject({paidCents:0,remainingSeconds:2628000,cashCents:100000});
    expect(await counts()).toEqual({repairs:2,receipts:2,entries:1,cash:90334});
    mocks.identity.mockResolvedValue(identity());
    await tick(2627999);
    expect(await (await view(12)).json()).toMatchObject({operational:true,remainingSeconds:1});
    await tick(1);
    expect(await (await view(12)).json()).toMatchObject({operational:false,remainingSeconds:0});
    expect((await repair(12,103,9666,1)).status).toBe(409);
    expect((await repair(12,103,9666,2)).status).toBe(200);
    await db.query(`INSERT INTO public.kq_postharvest_drying_windows(user_id,run_id,fixtures,starts_at,ends_at)
     SELECT $1,$2,'{"fan":"KQ-DRY-FAN"}',t,t+interval '11000000 seconds' FROM public.test_clock`,[owner,id(77)]);
    await tick(10512000);
    expect(await (await view(11)).json()).toMatchObject({remainingSeconds:0,repairCents:666});
    expect(await (await repair(11,104,666)).json()).toMatchObject({assetId:label(11),remainingSeconds:2628000,paidCents:666});
    expect(await (await view(12)).json()).toMatchObject({operational:false});
    expect(await counts()).toEqual({repairs:4,receipts:4,entries:3,cash:80002});
    expect((await db.query(`SELECT has_table_privilege('service_role','public.kq_postharvest_repairs','INSERT') AS direct,
      has_function_privilege('authenticated','public.rpc_kq_postharvest_life_repair(uuid,uuid,int,int,uuid)','EXECUTE') AS direct_rpc`)).rows[0]).toEqual({direct:false,direct_rpc:false});
    // A replacement is a warehouse investment, not a fictional repair. Run
    // the native wallet, pricing, journal, registration and save functions.
    await db.exec(`ALTER TABLE public.kq_warehouse_layouts ADD migration_credit_cents bigint NOT NULL DEFAULT 0;
      CREATE TABLE public.kq_treasury_accounts(user_id uuid PRIMARY KEY,started_at timestamptz);
      ALTER TABLE public.kq_treasury_assets ADD account text,ADD expense_account text,ADD equipment_code text,
       ADD starts_at timestamptz,ADD ends_at timestamptz,ADD recognized_at timestamptz,ADD UNIQUE(user_id,source_key);

      CREATE FUNCTION public.kq_storage_repaired_climate() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;`);
    await db.exec(definition("20260921000200_kq_treasury_accounting","kq_treasury_add_asset"));
    // Load the actual SQL catalogue chain. Storage climate has a kind and a
    // code but not the room property supplied by older browser fixtures.
    for(const [suffix,source] of [
      ["postharvest","20261018000500_kq_postharvest_quality"],
      ["climate_billing","20261018000600_kq_postharvest_prices_and_climate_billing"],
      ["retail","20261121002200_kq_warehouse_retail_prices"],
      ["dryer_appliances","20261209000800_kq_dryer_appliances"],
    ] as const){
      await db.exec("ALTER FUNCTION public.kq_warehouse_device(text) RENAME TO kq_warehouse_device_before_"+suffix);
      await db.exec(definition(source,"kq_warehouse_device"));
    }
    await db.exec(definition("20261012000100_kq_warehouse_layouts","rpc_kq_warehouse_save")
      .replace("public.rpc_kq_warehouse_save(","public.kq_warehouse_save_before_condition("));
    await db.exec(sql("20261214063500_kq_postharvest_purchase_identity_preview"));
    const journal = sql("20261210070000_kq_live_dryer_air_journal");
    await db.exec(journal.slice(0,journal.indexOf("CREATE FUNCTION public.kq_dryer_journal_now"))+"COMMIT;");
    await db.exec(definition("20261214063700_kq_dryer_service_segments","kq_dryer_service_checkpoint"));
    await db.exec(sql("20261214064000_kq_postharvest_replacement"));
    await db.query(`UPDATE public.kq_warehouse_layouts SET state=state||'{"version":1,"preparedAreaM2":1,"equipment":[{"code":"KQ-DRY-FAN","quantity":1},{"code":"SIM-STORAGE-CLIMATE-01","quantity":2}]}',
      migration_credit_cents=500 WHERE user_id=$1`,[owner]);
    const replace = (key:number,cost=4089,credit=500) => POST(req({...command(11,key,cost,2),operation:"replace",expectedCreditCents:credit}));
    expect((await replace(105)).status).toBe(409);
    await tick(2628000);
    // No demand after the first window: complete the remaining operating time.
    await db.query(`INSERT INTO public.kq_postharvest_drying_windows SELECT $1,$2,'{"fan":"KQ-DRY-FAN"}'::jsonb,t,t+interval '4000000 seconds' FROM public.test_clock`,[owner,id(79)]);
    await tick(2628000);
    await db.exec("BEGIN READ ONLY");
    expect(await (await view(11)).json()).toMatchObject({replacement:{deviceCents:3990,installationCents:599,priceCents:4589,creditCents:500,costCents:4089}});
    await db.exec("COMMIT");
    expect((await replace(105,4089,0)).status).toBe(409);
    expect((await replace(105,0)).status).toBe(409);
    expect((await replace(104)).status).toBe(409);
    await db.exec("ALTER TABLE public.kq_postharvest_assets ADD CONSTRAINT force_failure CHECK(replaced_by IS NULL)");
    expect((await replace(105)).status).toBe(503);
    expect(await counts()).toEqual({repairs:4,receipts:4,entries:3,cash:80002});
    expect((await db.query("SELECT * FROM public.kq_warehouse_receipts")).rows).toHaveLength(0);
    await db.exec("ALTER TABLE public.kq_postharvest_assets DROP CONSTRAINT force_failure");
    const bought = await (await replace(105)).json();
    expect(bought).toMatchObject({replacedAssetId:label(11),remainingSeconds:10512000,usedSeconds:0,repairCents:1185,paidCents:4089,creditCents:500,requestKey:id(105),replayed:false});
    expect(await (await replace(105)).json()).toEqual({...bought,replayed:true});
    expect((await replace(105,4089,499)).status).toBe(409);
    expect((await repair(11,105,4089,2)).status).toBe(409);
    expect((await replace(106)).status).toBe(404);
    expect(await counts()).toEqual({repairs:4,receipts:5,entries:4,cash:75913});
    expect((await db.query("SELECT state#>>'{equipment,0,quantity}' AS n FROM public.kq_warehouse_layouts WHERE user_id=$1",[owner])).rows).toEqual([{n:"2"}]);
    expect((await db.query("SELECT cost_cents::int AS paid FROM public.kq_treasury_assets")).rows).toEqual([{paid:4089}]);
    const uuid = bought.assetId.slice("postharvest:".length);
    expect((await db.query("SELECT id,paid_cents,bound_slot,replaced_by FROM public.kq_postharvest_assets WHERE user_id=$1 AND code=$2 ORDER BY acquired_at",[owner,fan])).rows)
      .toEqual([{id:id(11),paid_cents:1999,bound_slot:null,replaced_by:uuid},{id:uuid,paid_cents:3555,bound_slot:"dry:fan",replaced_by:null}]);
    const saved=(await db.query<{ state: unknown }>("SELECT state FROM public.kq_warehouse_layouts WHERE user_id=$1",[owner])).rows[0].state;
    await db.query("UPDATE public.kq_warehouse_layouts SET state=state-'serviceZones' WHERE user_id=$1",[owner]);
    await tick(10);
    await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,saved]);
    await tick(5);
    expect(await (await GET(new Request(url+"?asset="+bought.assetId))).json()).toMatchObject({usedSeconds:5,remainingSeconds:10511995});
    const quote = await (await view(12)).json();
    expect(quote).toMatchObject({replacement:{deviceCents:39500,installationCents:5925,priceCents:45425,costCents:45425,creditCents:0}});
    const freshClimate = await (await POST(req({...command(12,107,45425,quote.revision),operation:"replace",expectedCreditCents:0}))).json();
    expect(freshClimate).toMatchObject({replacedAssetId:label(12),paidCents:45425,repairCents:13167,remainingSeconds:10512000,cashCents:30488});
    expect(await counts()).toEqual({repairs:4,receipts:6,entries:5,cash:30488});
    expect((await db.query("SELECT paid_cents, bound_slot FROM public.kq_postharvest_assets WHERE user_id=$1 AND id=$2",[owner,freshClimate.assetId.slice("postharvest:".length)])).rows)
      .toEqual([{paid_cents:39500,bound_slot:"storage:"+cooler}]);
    // Verify purchases for all three models without granting a physical
    // identity to unrelated climate devices.
    await db.query(`SELECT public.kq_postharvest_register_purchase($1,$2,'{}'::jsonb,$3,100000,100000,public.kq_room_life_now())`,
      [owner,id(108),{equipment:[cooler,"SIM-STORAGE-CLIMATE-02","SIM-STORAGE-CLIMATE-03","SIM-CLIMATE-UNIT-01"].map(code=>({code,quantity:1}))}]);
    expect((await db.query("SELECT code,paid_cents FROM public.kq_postharvest_assets WHERE user_id=$1 AND purchase_request=$2 ORDER BY code",[owner,id(108)])).rows)
      .toEqual([{code:cooler,paid_cents:39500},{code:"SIM-STORAGE-CLIMATE-02",paid_cents:57900},{code:"SIM-STORAGE-CLIMATE-03",paid_cents:107900}]);
  } finally {await db.close();}
},30000);
