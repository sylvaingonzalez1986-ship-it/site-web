import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { openPlacardIsolatedPostgres } from "../../../scripts/lib/placard-isolated-postgres.mjs";
import { isKqBedResources } from "../kq-bed-resources";

const migration = (name:string) => readFileSync(`supabase/migrations/${name}.sql`,"utf8");
const ledgerSql = migration("20261218091000_kq_bed_resource_ledger");
const actualFunctions = ["kq_resource_step","kq_resource_add","kq_resource_valid"].map(name => {
 const result = ledgerSql.match(new RegExp(`CREATE FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`));
 if (!result) throw new Error(`Fixture contract missing: ${name}`);
 return result[0];
});
let db: PGlite;
let native: Awaited<ReturnType<typeof openPlacardIsolatedPostgres>> | undefined;
const nativeEnabled=process.env.KQ_TEST_POSTGRES_NATIVE==="1";
const user = "00000000-0000-4000-8000-000000000221";
const at = "2026-12-10T00:00:00Z";
const day = (n:number) => new Date(Date.parse(at)+n*14_400_000).toISOString();
const zero = {n:0,p:0,k:0,mg:0};
const opening = {n:4,p:4,k:4,mg:4};
const initial = {version:1,legacy:false,available:opening,opening,slow:zero,inputs:zero,plant:zero,exports:zero,
 observed:{p:0,k:0},nextStep:0,mycoTakenP:0,savedN:0,surfaceTakenN:0,compostSteps:0};
const basil={id:"b",species:"basil",position:0,stage:"growing",container:"bed",biomass:20,delta:8};
const alyssum={...basil,id:"a",species:"alyssum",position:1};
const plants=[basil,alyssum,{...basil,id:"pot",container:"pot"},{...basil,id:"sleep",position:2,delta:0},
 {...basil,id:"old",position:3,stage:"senescent",delta:-2}];

beforeAll(async()=>{
 if(nativeEnabled){
  native=await openPlacardIsolatedPostgres({acceptJsonText:true});
  db=native.open() as unknown as PGlite;
 } else db=new PGlite();
 await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,active_run uuid,
    resource_ledger jsonb NOT NULL,companion_state jsonb,feed_ready_at timestamptz,feed_credit int,reserve int DEFAULT 1,
    revision int DEFAULT 1,cycles int DEFAULT 0,nitrogen_last_saved boolean,nitrogen_absorbed int,PRIMARY KEY(user_id,zone_id));
  ${actualFunctions.join("\n")}
  ALTER TABLE public.kq_living_beds ADD CONSTRAINT kq_resource_conservation CHECK(public.kq_resource_valid(resource_ledger));
  -- The clock and plant growth projector are controlled here. No fabricated
  -- habitat curve is represented as an end-to-end simulation in this recipe.
  CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE
    AS $$ SELECT '2026-12-01'::timestamptz $$;
  CREATE FUNCTION public.kq_game_elapsed_deadline(timestamptz,numeric,timestamptz) RETURNS timestamptz
    LANGUAGE sql IMMUTABLE AS $$ SELECT $1+make_interval(secs=>$2::double precision) $$;
  CREATE FUNCTION public.kq_bed_companion_project(state jsonb,t timestamptz,b public.kq_living_beds)
    RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT state||jsonb_build_object('at',t,'plants',
      (SELECT jsonb_agg(a||jsonb_build_object('biomass',(a->>'biomass')::int+(a->>'delta')::int))
       FROM jsonb_array_elements(state->'plants') a));
    $$;
 `);
 await db.exec(migration("20261220123806_kq_shared_mineral_rest"));
},60000);
afterAll(async()=>{if(native)await native.close();else await db?.close();});
async function seed(zone:string, enabled=true) {
 await db.query("INSERT INTO kq_living_beds(user_id,zone_id,resource_ledger,companion_state,companion_mineral_at) VALUES($1,$2,$3,$4,$5)",
  [user,zone,initial,{at,plants},enabled?at:null]);
}
async function settle(zone:string,n:number,limit=12,session=db) {
 const result=await session.query<{v:{status:string;ticks?:number}}>(
  "SELECT kq_settle_rest_companion_minerals_v1($1,$2,$3,$4) v",[user,zone,day(n),limit]);
 return result.rows[0].v;
}
async function outcome(zone:string) {
 const {rows:[result]}=await db.query<{ledger:typeof initial&{companionUptake?:typeof zero}; receipts:{plants:{id:string}[]}[]}>(
  `SELECT resource_ledger ledger, (SELECT jsonb_agg(receipt ORDER BY at_time)
  FROM kq_bed_companion_mineral_receipts r WHERE r.user_id=b.user_id AND r.zone_id=b.zone_id) receipts
  FROM kq_living_beds b WHERE user_id=$1 AND zone_id=$2`,[user,zone]);
 return result;
}

it("conserves N/P/K/Mg, names each shared withdrawal and leaves private pots aside",async()=>{
 await seed("materials");
 expect(await settle("materials",4)).toMatchObject({status:"ok",ticks:4});
 const result=await outcome("materials");
 expect(isKqBedResources(result.ledger)).toBe(true);
 expect(result.ledger.available.n).toBe(0);
 expect(result.ledger.companionUptake?.n).toBe(4);
 expect(result.receipts).toHaveLength(4);
 expect(new Set(result.receipts.flatMap(r=>r.plants.map(x=>x.id)))).toEqual(new Set(["a","b"]));
 expect(await settle("materials",4)).toMatchObject({status:"ok",ticks:0});
 expect(await outcome("materials")).toEqual(result);
 await expect(db.query(`UPDATE kq_living_beds SET resource_ledger =
  jsonb_set(resource_ledger,'{companionUptake,n}','9') WHERE zone_id='materials'`)).rejects.toThrow("kq_resource_conservation");
});

it("gives the same outcome after repeated visits, long absence and work budget continuation",async()=>{
 await seed("progressive"); await seed("absence"); await seed("bounded");
 for(let i=1;i<=6;i++) expect(await settle("progressive",i)).toMatchObject({ticks:1});
 expect(await settle("absence",6)).toMatchObject({ticks:6});
 expect(await settle("bounded",6,3)).toMatchObject({ticks:3});
 expect(await settle("bounded",6,3)).toMatchObject({ticks:3});
 expect(await outcome("progressive")).toEqual(await outcome("absence"));
 expect(await outcome("bounded")).toEqual(await outcome("absence"));
});

it("does not mutate disabled, active or discontinuous beds",async()=>{
 await seed("disabled",false); await seed("active"); await seed("missing");
 await db.query("UPDATE kq_living_beds SET active_run=$1 WHERE zone_id='active'",[user]);
 await db.query("UPDATE kq_living_beds SET companion_state=jsonb_set(companion_state,'{at}',to_jsonb($1::text)) WHERE zone_id='missing'",[day(1)]);
 for(const [zone,status] of [["disabled","disabled"],["active","active-crop"],["missing","unsealed-history"]]){
  expect(await settle(zone,3)).toEqual({status});
  expect(await outcome(zone)).toEqual({ledger:initial,receipts:null});
 }
 const {rows:[rights]}=await db.query(`SELECT
  has_table_privilege('authenticated','public.kq_bed_companion_mineral_receipts','SELECT') read,
  has_function_privilege('service_role','public.kq_settle_rest_companion_minerals_v1(uuid,text,timestamptz,integer)','EXECUTE') run`);
 expect(rights).toEqual({read:false,run:false});
});


it.skipIf(!nativeEnabled)("serializes two concurrent sessions with one receipt per tick",async()=>{
 await seed("race"); await seed("race-witness");
 const other=native!.open() as unknown as PGlite;
 const paired=await Promise.all([settle("race",5),settle("race",5,12,other)]);
 expect(paired.map(x=>x.ticks).sort()).toEqual([0,5]);
 await settle("race-witness",5);
 expect(await outcome("race")).toEqual(await outcome("race-witness"));
});

it("seals the active companion ticks before a root boundary, then rejects historical or multi-stage batches",async()=>{
 // Deliberately isolate the real trigger and settlement from the three
 // nutrient-specific readers. The complete recipe tests those real readers.
 await db.exec(`CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid,warehouse_zone_id text,
   status text,campaign_id uuid,state jsonb)`);
 const stageSql=migration("20261220131635_kq_companion_mineral_root_order").split("\nDO $verify$")[0];
 await db.exec(stageSql+"\nCOMMIT;");
 const id="00000000-0000-4000-8000-000000000240";
 await seed("shared-active");
 await db.query("UPDATE kq_living_beds SET active_run=$1 WHERE zone_id='shared-active'",[id]);
 const states=(first?:string,second?:string)=>({cultureCycle:{
  rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,
  events:[first?{status:"available",openedAt:first}:{status:"upcoming"},
   second?{status:"available",openedAt:second}:{status:"upcoming"},{status:"upcoming"},{status:"upcoming"},{status:"upcoming"}]
 }});
 await db.query("INSERT INTO kq_runs VALUES($1,$2,'shared-active','active',NULL,$3)",[id,user,states()]);
 const transition=(state:object,settling=true)=>db.query(`WITH guard AS MATERIALIZED
  (SELECT set_config('kq.culture_cycle_settling',$1::text,true))
  UPDATE kq_runs SET state=$2 FROM guard WHERE id=$3`,[settling?id:"",state,id]);
 await expect(transition(states(day(2),day(3)))).rejects.toThrow("kq_companion_mineral_stage_order");
 expect(await outcome("shared-active")).toEqual({ledger:initial,receipts:null});
 await transition(states(day(2)));
 const first=await outcome("shared-active");
 expect(first.receipts).toHaveLength(2);
 expect(first.ledger.available.n).toBeLessThan(initial.available.n);
 await expect(transition(states(day(2),day(1)))).rejects.toThrow("kq_companion_mineral_stage_order");
 expect(await outcome("shared-active")).toEqual(first);
 await transition(states(day(2),day(4)));
 const second=await outcome("shared-active");
 expect(second.receipts).toHaveLength(4);
 expect(isKqBedResources(second.ledger)).toBe(true);
 await transition(states(day(2),day(4)));
 expect(await outcome("shared-active")).toEqual(second);
 // An ordinary action that has compacted an unsettled growth sample must
 // never become an inferred zero or cause the previous receipt to be changed.
 await db.query("UPDATE kq_living_beds SET companion_state=jsonb_set(companion_state,'{at}',to_jsonb($1::text)) WHERE zone_id='shared-active'",[day(5)]);
 const advanceThird=states(day(2),day(4));
 advanceThird.cultureCycle.events[2]={status:"available",openedAt:day(6)};
 await expect(transition(advanceThird)).rejects.toThrow("kq_companion_mineral_checkpoint: unsealed-history");
 expect(await outcome("shared-active")).toEqual(second);
 // Use the real witness and consumer with controlled growth; the full suite
 // separately exercises the producer inside the physical growth projector.
 const traceSql=migration("20261220132025_kq_companion_mineral_retained_growth");
 await db.exec(traceSql.split("DO $projector$")[0]+"DO $settlement$"+traceSql.split("DO $settlement$")[1]);
 const before=[basil,{...basil,id:"pot",container:"pot"}];
 const after=before.map(p=>({...p,biomass:p.biomass+8}));
 await db.query(`UPDATE public.kq_living_beds SET companion_state=jsonb_build_object(
   'at',$2::timestamptz,'plants','[]'::jsonb,'mineralIntervals',
    jsonb_build_object(extract(epoch FROM $1::timestamptz)::text,kq_companion_growth_witness_v1($3,$4),
      extract(epoch FROM $2::timestamptz)::text,'[]'::jsonb)) WHERE zone_id='shared-active'`,[day(5),day(6),before,after]);
 await transition(advanceThird);
 const third=await outcome("shared-active");
 expect(third.receipts).toHaveLength(6);
 expect(third.receipts[4].plants.map(p=>p.id)).toEqual(["b"]);
 expect(third.receipts.slice(0,4)).toEqual(second.receipts);
 expect(isKqBedResources(third.ledger)).toBe(true);
 await transition(advanceThird);
 expect(await outcome("shared-active")).toEqual(third);


});

it("bounds the resting worker and leaves active or non-enrolled saves alone",async()=>{
 await db.exec(migration("20261220132208_kq_companion_minerals_rest_worker"));
 await db.exec("UPDATE kq_living_beds SET companion_mineral_at=NULL");
 await seed("worker-a"); await seed("worker-b"); await seed("worker-c"); await seed("worker-disabled",false);
 await db.query("UPDATE kq_living_beds SET companion_state=jsonb_set(companion_state,'{at}',to_jsonb($1::text)) WHERE zone_id='worker-b'",[day(1)]);
 await db.query("UPDATE kq_living_beds SET active_run=$1 WHERE zone_id='worker-c'",[user]);
 const {rows:[result]}=await db.query<{v:{processedBeds:number;blockedBeds:number;failedBeds:number;ticks:number}}>("SELECT rpc_kq_rest_companion_minerals_due(2) v");
 expect(result.v).toEqual({processedBeds:1,blockedBeds:1,failedBeds:0,ticks:4});
 expect((await outcome("worker-a")).receipts).toHaveLength(4);
 expect((await outcome("worker-b")).receipts).toBeNull();
 expect((await outcome("worker-c")).receipts).toBeNull();
 expect((await outcome("worker-disabled")).receipts).toBeNull();
 const {rows:[replay]}=await db.query<{v:{processedBeds:number;blockedBeds:number;failedBeds:number;ticks:number}}>("SELECT rpc_kq_rest_companion_minerals_due(2) v");
 expect(replay.v).toEqual({processedBeds:0,blockedBeds:0,failedBeds:0,ticks:0});
 await expect(db.query("SELECT rpc_kq_rest_companion_minerals_due(11)")).rejects.toThrow("kq_companion_mineral_worker_limit");
 const {rows:[privileges]}=await db.query(`SELECT
  has_function_privilege('authenticated','public.rpc_kq_rest_companion_minerals_due(integer)','EXECUTE') player,
  has_function_privilege('service_role','public.rpc_kq_rest_companion_minerals_due(integer)','EXECUTE') service`);
 expect(privileges).toEqual({player:false,service:true});
});

it("enrolls without spending old growth and defers a culture with a pending historical reading",async()=>{
 await db.exec(`CREATE FUNCTION public.kq_culture_event_window(p_cycle jsonb,p_index int)
  RETURNS TABLE(open_at timestamptz, close_at timestamptz) LANGUAGE sql STABLE AS $$
  SELECT (p_cycle#>>ARRAY['events',p_index::text,'opensAt'])::timestamptz,
         (p_cycle#>>ARRAY['events',p_index::text,'closesAt'])::timestamptz
  $$`);
 await db.exec(migration("20261220132816_kq_companion_mineral_cutover"));
 await seed("cutover-rest",false);
 await seed("cutover-overdue",false);
 await seed("cutover-active",false);
 const x="00000000-0000-4000-8000-000000000250",y="00000000-0000-4000-8000-000000000251";
 const cycleFor=(past:boolean)=>({stageIndex:1,cultureCycle:{
  spedUpAt:"2026-12-01T00:00:00Z",rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,
  events:Array.from({length:5},(_,i)=>({status:"upcoming", opensAt:new Date(Date.now()+(past?-1:1)*(i+1)*86_400_000).toISOString()}))
 }});
 await db.query("INSERT INTO kq_runs VALUES($1,$2,'cutover-overdue','active',NULL,$3),($4,$2,'cutover-active','active',NULL,$5)",
  [x,user,cycleFor(true),y,cycleFor(false)]);
 await db.query("UPDATE kq_living_beds SET active_run=$1 WHERE zone_id='cutover-overdue'",[x]);
 await db.query("UPDATE kq_living_beds SET active_run=$1 WHERE zone_id='cutover-active'",[y]);
 const enroll=async(zone:string,run:string|null)=> (await db.query<{v:boolean}>(
  "SELECT kq_try_start_companion_minerals_v1($1,$2,$3) v",[user,zone,run])).rows[0].v;
 expect(await enroll("cutover-rest",null)).toBe(false);
 await db.exec("INSERT INTO kq_companion_mineral_rollout(begins_at) VALUES(clock_timestamp()-interval '1 minute')");
 expect(await enroll("cutover-overdue",x)).toBe(false);
 expect(await enroll("cutover-active",y)).toBe(true);
 expect(await enroll("cutover-rest",null)).toBe(true);
 expect(await enroll("cutover-rest",null)).toBe(false);
 for(const zone of ["cutover-overdue","cutover-active","cutover-rest"]){
  expect(await outcome(zone)).toEqual({ledger:initial,receipts:null});
 }
 await db.exec("UPDATE kq_companion_mineral_rollout SET paused=true");
 const {rows:[paused]}=await db.query<{v:{processedBeds:number;blockedBeds:number;failedBeds:number;ticks:number}}>("SELECT rpc_kq_rest_companion_minerals_due(2) v");
 expect(paused.v).toEqual({processedBeds:0,blockedBeds:0,failedBeds:0,ticks:0});
 const {rows:[sealed]}=await db.query<{v:boolean}>(
  "SELECT kq_seal_companion_mineral_boundary_v1($1,'cutover-active',$2,now()) v",[user,y]);
 expect(sealed.v).toBe(false);
 expect(await outcome("cutover-active")).toEqual({ledger:initial,receipts:null});
 await db.exec("UPDATE kq_companion_mineral_rollout SET paused=false");
});

it("does not charge a fraction of a game day from before the cutover",async()=>{
 await seed("cutover-partial");
 await db.query("UPDATE kq_living_beds SET companion_mineral_started_at=$1 WHERE zone_id='cutover-partial'",
  [new Date(Date.parse(at)+7_200_000).toISOString()]);
 expect(await settle("cutover-partial",1)).toMatchObject({status:"ok",ticks:1});
 const first=await outcome("cutover-partial");
 expect(first.ledger.available).toEqual(initial.available);
 expect(first.ledger.companionUptake).toEqual(zero);
 expect(first.receipts[0].plants).toEqual([]);
 expect(await settle("cutover-partial",2)).toMatchObject({status:"ok",ticks:1});
 expect((await outcome("cutover-partial")).ledger.available.n).toBeLessThan(initial.available.n);
});

it("does not spend a credited refill before its effective date",async()=>{
 const transition=ledgerSql.match(/CREATE FUNCTION public\.kq_bed_resource_transition\(\)[\s\S]*?\$\$;/)?.[0];
 if(!transition)throw new Error("Missing actual resource transition");
 const dry={...initial,opening:zero,available:zero};
 await seed("credit-before-due");
 await db.query("UPDATE kq_living_beds SET resource_ledger=$1,feed_ready_at=$2,feed_credit=2 WHERE zone_id='credit-before-due'",[dry,day(2)]);
 await db.exec(transition);
 await db.exec("CREATE TRIGGER test_resource_transition BEFORE UPDATE OF feed_ready_at ON public.kq_living_beds FOR EACH ROW EXECUTE FUNCTION public.kq_bed_resource_transition()");
 await db.exec(migration("20261220132923_kq_companion_mineral_credit_order"));
 await db.query("UPDATE kq_living_beds SET reserve=3,feed_ready_at=NULL WHERE zone_id='credit-before-due'");
 const credited=await outcome("credit-before-due");
 expect(credited.ledger.available).toEqual({n:12,p:6,k:10,mg:4});
 expect(await settle("credit-before-due",1)).toMatchObject({status:"ok",ticks:1});
 const prior=await outcome("credit-before-due");
 expect(prior.ledger.available).toEqual(credited.ledger.available);
 expect(await settle("credit-before-due",2)).toMatchObject({status:"ok",ticks:1});
 const after=await outcome("credit-before-due");
 expect(after.ledger.available.n).toBeLessThan(prior.ledger.available.n);
 expect(after.ledger.available.n+after.ledger.companionUptake!.n).toBe(credited.ledger.available.n);
 expect(isKqBedResources(after.ledger)).toBe(true);
 expect(await settle("credit-before-due",2)).toMatchObject({status:"ok",ticks:0});
 expect(await outcome("credit-before-due")).toEqual(after);
});
