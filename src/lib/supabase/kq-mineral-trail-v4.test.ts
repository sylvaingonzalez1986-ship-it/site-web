import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {openPlacardIsolatedPostgres} from "../../../scripts/lib/placard-isolated-postgres.mjs";

type Db=Pick<PGlite,"query"|"exec"|"close">;
let db:Db, native:Awaited<ReturnType<typeof openPlacardIsolatedPostgres>>|undefined;
const user=randomUUID(),other=randomUUID(),engineUser=randomUUID(),liveRun=randomUUID(),legacyRun=randomUUID();
const zone="synthetic";
const zero={n:0,p:0,k:0,mg:0};
const vector=(n:number,p:number,k:number,mg:number)=>({n,p,k,mg});
const starter=vector(20,10,10,5);
const ledger={version:1,opening:starter,inputs:zero,available:starter,slow:zero,plant:zero,exports:zero,companionUptake:zero,savedN:0};
const read=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
const migrations=[
 ["20261218091000_kq_bed_resource_ledger",["kq_resource_step","kq_resource_add"]],
 ["20261220123806_kq_shared_mineral_rest",["kq_resource_valid"]],
] as const;
const scope=[user,zone];
const snapshot=async(who=user)=>(await db.query<{j:Record<string,unknown>}>("SELECT public.rpc_kq_trail_v4_snapshot($1,$2) j",[who,zone])).rows[0].j;
const setLedger=(j:object)=>db.query("UPDATE public.kq_living_beds SET resource_ledger=$3 WHERE user_id=$1 AND zone_id=$2",[...scope,j]);
beforeAll(async()=>{
 if(process.env.KQ_TEST_POSTGRES_NATIVE==="1"){
  native=await openPlacardIsolatedPostgres({acceptJsonText:true});
  db=native.open() as unknown as Db;
 }else db=new PGlite();
 await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
 // The miniature fixture is deliberately an accounting-only reproduction;
 // no cultivation or historical production data. Actual ledger functions
 // below are extracted from their existing migrations unchanged.
 for(const [name,funcs] of migrations)for(const fn of funcs){
  const def=read(name).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!def)throw new Error("Missing "+fn);
  await db.exec(def);
 }
 await db.exec(`CREATE TABLE public.kq_living_beds(user_id uuid NOT NULL,zone_id text NOT NULL,
  active_run uuid,care_due boolean NOT NULL DEFAULT false,cycles int NOT NULL DEFAULT 0,
  resource_ledger jsonb NOT NULL CHECK(public.kq_resource_valid(resource_ledger)),
  reserve int NOT NULL DEFAULT 3,feed_ready_at timestamptz,feed_credit int NOT NULL DEFAULT 2,
  nitrogen_last_saved boolean NOT NULL DEFAULT false,nitrogen_absorbed int NOT NULL DEFAULT 0,
  companion_state jsonb,companion_mineral_at timestamptz,PRIMARY KEY(user_id,zone_id));
 CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,warehouse_zone_id text,campaign_id uuid,
  started_at timestamptz NOT NULL,state jsonb NOT NULL,status text NOT NULL DEFAULT 'active');
 CREATE TABLE public.kq_bed_companion_mineral_receipts(user_id uuid NOT NULL,zone_id text NOT NULL,
  at_time timestamptz NOT NULL,receipt jsonb NOT NULL,PRIMARY KEY(user_id,zone_id,at_time));
 CREATE TABLE public.kq_bed_recycling_v3_receipts(run_id uuid PRIMARY KEY,user_id uuid NOT NULL,zone_id text NOT NULL,
  bed_cycle int NOT NULL,points jsonb NOT NULL,released jsonb NOT NULL DEFAULT '{"n":0,"p":0,"k":0,"mg":0}',disposition text NOT NULL DEFAULT 'awaiting',at_time timestamptz,next_at timestamptz,work int NOT NULL DEFAULT 0);`);
 await db.exec(read("20261224200000_kq_mineral_trail_v4"));
 for(const who of [user,other,engineUser])await db.query("INSERT INTO kq_living_beds(user_id,zone_id,resource_ledger) VALUES($1,$2,$3)",[who,zone,ledger]);
},30000);
afterAll(async()=>{try{if(native)await native.close();else await db?.close();}finally{native=undefined;}});
describe("V4 trace expérimentale, sans crédit ni activation globale",()=>{
it("rest disabled and does not journal unrelated beds; explicit enrollment preserves baseline",async()=>{
 expect(await snapshot()).toEqual({version:4,status:"disabled"});
 expect(await snapshot(other)).toEqual({version:4,status:"disabled"});
 await db.query("UPDATE kq_living_beds SET active_run=$3 WHERE user_id=$1 AND zone_id=$2",[other,zone,randomUUID()]);
 expect((await db.query("SELECT public.kq_trail_v4_enroll($1,$2) ok",[other,zone])).rows[0]).toEqual({ok:false});
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,campaign_id,started_at,state) VALUES($1,$2,$3,NULL,now()-interval '1 day',$4)",[legacyRun,user,zone,{cultureCycle:{events:[{rootNitrogen:{taken:90}}]}}]);
 await db.query("INSERT INTO kq_bed_companion_mineral_receipts VALUES($1,$2,now()-interval '1 day',$3)",[...scope,{plants:[{id:"old",species:"fixture",taken:vector(9,9,9,9)}]}]);
 expect((await db.query("SELECT public.kq_trail_v4_enroll($1,$2) ok",scope)).rows[0]).toEqual({ok:true});
 const s=await snapshot();
 expect(s).toMatchObject({status:"enrolled",baselineAttribution:"unassigned",chainValid:true,balance:zero,
  events:0,roots:{count:0,taken:{n:null,p:null,k:null,mg:null}},companions:{count:0,taken:zero},cropResidues:{count:0,captured:zero,returned:zero}});
 expect((await db.query("SELECT resource_ledger j FROM kq_living_beds WHERE user_id=$1 AND zone_id=$2",scope)).rows[0]).toEqual({j:ledger});
 expect((await db.query("SELECT public.kq_trail_v4_enroll($1,$2) ok",scope)).rows[0]).toEqual({ok:true});
 expect(await snapshot()).toEqual(s);
});
it("captures only committed movements; replays are inert; roots, companions, and crop returns stay disjoint",async()=>{
 const root=vector(4,2,2,1),comp=vector(2,1,1,1),returned=vector(1,1,1,0);
 const afterRoots={...ledger,available:vector(16,8,8,4),plant:root};
 const afterComp={...afterRoots,available:vector(14,7,7,3),companionUptake:comp};
 const afterHarvest={...afterComp,plant:zero,exports:root};
 const afterReturn={...afterHarvest,available:vector(15,8,8,3),exports:vector(3,1,1,1)};
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,campaign_id,started_at,state) VALUES($1,$2,$3,NULL,now(),$4)",[liveRun,user,zone,{cultureCycle:{events:[{rootNitrogen:{taken:4},rootPK:{p:{taken:2},k:{taken:2}},rootMg:{taken:1}}]}}]);
 await db.query("UPDATE kq_living_beds SET active_run=$3 WHERE user_id=$1 AND zone_id=$2",[...scope,liveRun]);
 await setLedger(afterRoots);
 await setLedger(afterRoots); // replay: no movement, no record
 await db.query("INSERT INTO kq_bed_companion_mineral_receipts VALUES($1,$2,now(),$3)",[...scope,{plants:[{id:"new",species:"fixture",taken:comp,demand:comp}]}]);
 await setLedger(afterComp);
 await db.query("UPDATE kq_living_beds SET active_run=NULL,cycles=1,resource_ledger=$3 WHERE user_id=$1 AND zone_id=$2",[...scope,afterHarvest]);
 await db.query("INSERT INTO kq_bed_recycling_v3_receipts VALUES($1,$2,$3,1,$4,$5,'kept',now(),now()+interval '1 day',1)",[liveRun,...scope,vector(2,1,1,1),returned]);
 await db.exec("BEGIN");
 await setLedger(afterReturn);
 expect(await snapshot()).toMatchObject({events:4,chainValid:true,balance:zero});
 await db.exec("ROLLBACK");
 expect(await snapshot()).toMatchObject({events:3,chainValid:true,balance:zero});
 await setLedger(afterReturn); await setLedger(afterReturn);
 const final=await snapshot();
 expect(final).toMatchObject({events:4,chainValid:true,balance:zero,
  delta:{inputs:zero,available:vector(-5,-2,-2,-2),plant:zero,exports:vector(3,1,1,1),companionUptake:comp},
  roots:{count:1,taken:root},companions:{count:1,taken:comp,destination:"cumulative-not-live-tissue"},
  cropResidues:{count:1,captured:vector(2,1,1,1),returned}});
 expect(await snapshot()).toEqual(final);
 expect(await snapshot(other)).toEqual({version:4,status:"disabled"});
 await expect(setLedger({...afterReturn,available:starter})).rejects.toThrow();
 expect(await snapshot()).toEqual(final);
});
it("observes the actual engine root checkpoint, bed transfer and V3 residue capture/tick functions without changing their result",async()=>{
 // Isolated fixture schema; these functions are verbatim from the original
 // SQL migrations, not replacement arithmetic. Native HTTP route and full
 // habitat projector are outside the scope of this lightweight integration.
 const defs=(name:string,functions:string[])=>functions.map(fn=>{
  const sql=read(name).match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))?.[0];
  if(!sql)throw new Error("Missing "+fn);
  return sql;
 });
 await db.exec(`CREATE TABLE public.kq_root_n_deliveries(run_id uuid,delivered_at timestamptz,doses int);
  CREATE TABLE public.kq_root_mg_deliveries(run_id uuid,delivered_at timestamptz,doses int);
  CREATE TABLE public.kq_bed_recycling_v3_policy(user_id uuid,zone_id text,starts_at timestamptz);
  CREATE TABLE public.kq_mg_residue_trial_bed(user_id uuid,zone_id text,starts_at timestamptz,expires_at timestamptz);
  CREATE TABLE public.kq_bed_magnesium_residue_receipts(run_id uuid, user_id uuid,zone_id text,bed_cycle int,points int);
  CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$;`);
 for(const sql of defs("20261205001600_kq_culture_play_windows",["kq_retime_culture_deadline","kq_game_elapsed_deadline"]))await db.exec(sql);
 for(const sql of defs("20261218091000_kq_bed_resource_ledger",["kq_resource_pending","kq_bed_resource_transition","kq_resource_checkpoint"]))await db.exec(sql);
 for(const sql of defs("20261221125000_kq_mg_residue_receipts",["kq_capture_bed_magnesium_residue"])){
  await db.exec(sql.replace("public.kq_capture_bed_magnesium_residue(","public.kq_capture_bed_magnesium_residue_legacy("));
 }
 for(const sql of defs("20261223221000_kq_bed_crop_recycling_v3",["kq_bed_recycling_v3_cutoff","kq_capture_bed_magnesium_residue","kq_bed_recycling_v3_plan","kq_bed_recycling_v3_tick"]))await db.exec(sql);
 await db.exec(`CREATE TRIGGER fixture_resource_checkpoint BEFORE UPDATE OF state ON public.kq_runs
  FOR EACH ROW EXECUTE FUNCTION public.kq_resource_checkpoint();
  CREATE TRIGGER fixture_resource_transition BEFORE UPDATE OF active_run,feed_ready_at ON public.kq_living_beds
  FOR EACH ROW EXECUTE FUNCTION public.kq_bed_resource_transition();`);
 const owner=[engineUser,zone],run=randomUUID();
 const completeLedger={...ledger,nextStep:0,mycoTakenP:0,surfaceTakenN:0,mgSeen:0,lastDoseAt:null,observed:{p:0,k:0}};
 await db.query("UPDATE kq_living_beds SET resource_ledger=$3,companion_state='{}',companion_mineral_at=now() WHERE user_id=$1 AND zone_id=$2",[...owner,completeLedger]);
 expect((await db.query("SELECT public.kq_trail_v4_enroll($1,$2) ok",owner)).rows[0]).toEqual({ok:true});
 await db.query("INSERT INTO kq_bed_recycling_v3_policy VALUES($1,$2,now())",owner);
 const future={cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,events:[{status:"upcoming"}]}};
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,campaign_id,started_at,state) VALUES($1,$2,$3,NULL,now(),$4)",[run,...owner,future]);
 await db.query("UPDATE kq_living_beds SET active_run=$3 WHERE user_id=$1 AND zone_id=$2",[...owner,run]);
 const reading=(availableBefore:number,taken:number,remaining:number)=>({availableBefore,taken,remaining,credited:0,surfaceTaken:0,mycoTaken:0,observedReturn:0,lastDoseAt:null});
 const settled={cultureCycle:{...future.cultureCycle,events:[{status:"available",
  rootNitrogen:reading(20,12,8),rootPK:{p:reading(10,6,4),k:reading(10,6,4)},rootMg:reading(5,3,2)}]}};
 await db.exec("BEGIN");
 await db.query("SELECT set_config('kq.culture_cycle_settling',$1,true)",[run]);
 await db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",[run,settled]);
 await db.query("UPDATE kq_runs SET state=$2 WHERE id=$1",[run,settled]);
 await db.exec("COMMIT");
 const root=vector(12,6,6,3);
 expect(await snapshot(engineUser)).toMatchObject({events:1,chainValid:true,balance:zero,
  roots:{count:1,taken:root},delta:{plant:root}});
 // The V3 candidate is a synthetic geometry witness with no agronomic meaning.
 await db.query("SELECT public.kq_capture_bed_magnesium_residue($1,$2,$3,$4)",[run,...owner,{version:2,leaves:1,total:2}]);
 await db.query("SELECT public.kq_capture_bed_magnesium_residue($1,$2,$3,$4)",[run,...owner,{version:2,leaves:1,total:2}]);
 // The original transfer helper posts the plant export once on bed release.
 await db.query("UPDATE kq_living_beds SET active_run=NULL,cycles=1 WHERE user_id=$1 AND zone_id=$2",owner);
 const captured=vector(6,3,3,1);
 expect(await snapshot(engineUser)).toMatchObject({events:2,chainValid:true,balance:zero,
  current:{plant:zero,exports:root},cropResidues:{count:1,captured,returned:zero}});
 // Mark kept as a fixture boundary. The original V3 tick reads the receipt
 // and posts only the already captured subset; no new inputs.
 await db.query("UPDATE kq_bed_recycling_v3_receipts SET disposition='kept',next_at='2026-01-02T00:00:00Z' WHERE run_id=$1",[run]);
 const tick=async(t:string)=>db.query(`UPDATE public.kq_living_beds b SET resource_ledger=public.kq_bed_recycling_v3_tick(
 b,b.resource_ledger,$3,60,50) WHERE user_id=$1 AND zone_id=$2`,[...owner,t]);
 await db.exec("BEGIN");await tick("2026-01-02T00:00:00Z");
 expect(await snapshot(engineUser)).toMatchObject({events:3,chainValid:true,balance:zero});
 await db.exec("ROLLBACK");
 expect(await snapshot(engineUser)).toMatchObject({events:2,cropResidues:{returned:zero}});
 await tick("2026-01-02T00:00:00Z");await tick("2026-01-02T00:00:00Z");
 expect(await snapshot(engineUser)).toMatchObject({events:3,cropResidues:{returned:vector(1,0,0,0)}});
 for(let day=3;day<=7;day++)await tick(`2026-01-0${day}T00:00:00Z`);
 expect(await snapshot(engineUser)).toMatchObject({chainValid:true,balance:zero,
  delta:{inputs:zero,exports:vector(6,3,3,2),plant:zero},
  cropResidues:{count:1,captured,returned:captured}});
},30000);
it("does not convert a missing root component into an observed zero",async()=>{
 const run=randomUUID();
 await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,campaign_id,started_at,state) VALUES($1,$2,$3,NULL,now(),$4)",[run,user,zone,
  {cultureCycle:{events:[{rootNitrogen:{taken:0}}]}}]);
 const s=await snapshot();
 expect(s).toMatchObject({roots:{count:2,taken:vector(4,2,2,1),
  coverage:{n:{present:2,missing:0},p:{present:1,missing:1},k:{present:1,missing:1},mg:{present:1,missing:1}},
  recent:expect.arrayContaining([expect.objectContaining({run_id:run,taken:{n:0,p:null,k:null,mg:null},has_n:true,has_p:false,has_k:false,has_mg:false})])}});
 await db.query("DELETE FROM kq_runs WHERE id=$1",[run]);
});
it.skipIf(process.env.KQ_TEST_POSTGRES_NATIVE!=="1")("records one movement when two PostgreSQL sessions replay it or the first rolls back",async()=>{
 if(!native)throw new Error("Missing isolated native fixture");
 const second=native.open() as unknown as Db;
 const owner=[engineUser,zone];
 const secondPid=(await second.query<{id:number}>("SELECT pg_backend_pid() id")).rows[0].id;
 try{
  for(const finish of ["COMMIT","ROLLBACK"]){
   const initial=(await db.query<{j:{available:ReturnType<typeof vector>;slow:ReturnType<typeof vector>}}>(
    "SELECT resource_ledger j FROM kq_living_beds WHERE user_id=$1 AND zone_id=$2",owner)).rows[0].j;
   const proposal={...initial,available:{...initial.available,n:initial.available.n-1},slow:{...initial.slow,n:initial.slow.n+1}};
   const before=await snapshot(engineUser);
   const count=Number(before.events);
   const mutate=(conn:Db)=>conn.query("UPDATE kq_living_beds SET resource_ledger=$3 WHERE user_id=$1 AND zone_id=$2",[...owner,proposal]);
   await db.exec("BEGIN");await second.exec("BEGIN");
   let closed=false;
   let waiting:ReturnType<typeof mutate>|undefined;
   try{
    await mutate(db);
    waiting=mutate(second);void waiting.catch(()=>{});
    const until=Date.now()+5000;
    while(!(await db.query<{waiting:boolean}>("SELECT pg_backend_pid()=ANY(pg_blocking_pids($1::int)) waiting",[secondPid])).rows[0].waiting){
     expect(Date.now()).toBeLessThan(until);await new Promise(r=>setTimeout(r,10));
    }
    await db.exec(finish);closed=true;
    await waiting;await second.exec("COMMIT");
    expect(await snapshot(engineUser)).toMatchObject({events:count+1,chainValid:true,balance:zero});
   } finally {
    if(!closed)await db.exec("ROLLBACK");
    await waiting?.catch(()=>{});await second.exec("ROLLBACK");
   }
  }
 }finally{await second.close();}
},15000);
it("allows only read-only service snapshot and detects a broken observation chain",async()=>{
 const x=await db.query(`SELECT role FROM unnest(ARRAY['anon','authenticated','service_role']) role
 WHERE has_table_privilege(role,'public.kq_mineral_trail_v4_beds','SELECT,INSERT,UPDATE,DELETE')
 OR has_table_privilege(role,'public.kq_mineral_trail_v4_events','SELECT,INSERT,UPDATE,DELETE')
 OR has_function_privilege(role,'public.kq_trail_v4_enroll(uuid,text)','EXECUTE')`);
 expect(x.rows).toEqual([]);
 const p=await db.query(`SELECT role FROM unnest(ARRAY['anon','authenticated','service_role']) role
 WHERE has_function_privilege(role,'public.rpc_kq_trail_v4_snapshot(uuid,text)','EXECUTE')`);
 expect(p.rows).toEqual([{role:"service_role"}]);
 await db.exec("BEGIN");
 await db.query("DELETE FROM kq_mineral_trail_v4_events WHERE user_id=$1 AND zone_id=$2 AND event_no=2",scope);
 expect(await snapshot()).toMatchObject({chainValid:false});
 await db.exec("ROLLBACK");
 expect(await snapshot()).toMatchObject({chainValid:true});
});
});
