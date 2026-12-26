import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll,beforeAll,describe,expect,it } from "vitest";
const db=new PGlite();
const owner="10000000-0000-4000-8000-000000000001",other="10000000-0000-4000-8000-000000000002",run="20000000-0000-4000-8000-000000000001";
const migration=(name:string)=>readFileSync("supabase/migrations/"+name+".sql","utf-8");
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,active_run uuid,PRIMARY KEY(user_id,zone_id));
 CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid,warehouse_zone_id text,campaign_id uuid,status text,state jsonb);
 CREATE TABLE public.kq_bed_habitat_history(run_id uuid,user_id uuid,zone_id text,closed_at timestamptz,mycorrhiza jsonb);
`);
 const source=migration("20261216183000_kq_bed_mycorrhiza");
 const existing=source.slice(source.indexOf("CREATE FUNCTION public.kq_bed_mycorrhiza_can_inoculate"),source.indexOf("DO $apply$"));
 await db.exec(existing);
 await db.exec(`CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb LANGUAGE sql STABLE AS $$
 SELECT jsonb_build_object('mycorrhizaAvailable',true,'beds',coalesce(jsonb_object_agg(zone_id,jsonb_build_object('mycorrhizaCanInoculate',public.kq_bed_mycorrhiza_can_inoculate(b))), '{}'::jsonb)) FROM public.kq_living_beds b WHERE user_id=p_user $$;`);
 await db.exec(migration("20261225190000_kq_mycorrhiza_block_reason"));
 await db.query("INSERT INTO public.kq_living_beds VALUES($1,'mine',NULL),($2,'other',NULL)",[owner,other]);
},30000);
afterAll(async()=>db.close());
async function state(){
 const data=await db.query<{snapshot:{beds:Record<string,{mycorrhizaCanInoculate:boolean;mycorrhizaReason:string}>}}>("SELECT public.kq_living_bed_snapshot($1) snapshot",[owner]);
 expect(Object.keys(data.rows[0].snapshot.beds)).toEqual(["mine"]);
 return data.rows[0].snapshot.beds.mine;
}
async function check(reason:string){
 expect(await state()).toEqual({mycorrhizaCanInoculate:reason==="ready",mycorrhizaReason:reason});
}
describe("actual SQL eligibility explanation",()=>{
 it("follows each authoritative rejection, without altering eligibility or data",async()=>{
  await check("no-active-run");
  await db.query("UPDATE public.kq_living_beds SET active_run=$1 WHERE user_id=$2",[run,owner]);
  await check("run-unconfirmed");
  await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'mine',NULL,'complete',$3)",[run,owner,{rulesVersion:3,stageIndex:1}]);
  await check("inactive-run");
  await db.query("UPDATE public.kq_runs SET status='active',state=state||'{\"cultureDead\":true}'");
  await check("culture-ended");
  await db.query("UPDATE public.kq_runs SET state=state-'cultureDead',campaign_id=$1",[run]);
  await check("campaign");
  await db.query("UPDATE public.kq_runs SET campaign_id=NULL,state=state||'{\"rulesVersion\":2}'");
  await check("legacy-run");
  await db.query("UPDATE public.kq_runs SET state=state||'{\"rulesVersion\":3,\"stageIndex\":4}'");
  await check("stage-unavailable");
  await db.query("UPDATE public.kq_runs SET state=state||'{\"stageIndex\":1}'");
  await check("habitat-unconfirmed");
  await db.query("INSERT INTO public.kq_bed_habitat_history VALUES($1,$2,'mine',now(),NULL)",[run,owner]);
  await check("habitat-closed");
  await db.query("UPDATE public.kq_bed_habitat_history SET closed_at=NULL");
  await check("ready");
  const before=await db.query("SELECT * FROM public.kq_bed_habitat_history");
  await check("ready");expect((await db.query("SELECT * FROM public.kq_bed_habitat_history")).rows).toEqual(before.rows);
  await db.query("UPDATE public.kq_bed_habitat_history SET mycorrhiza='{\"state\":\"inoculated\"}'");
  await check("already-applied");
 });
 it("keeps all new helpers private",async()=>{
  const result=await db.query<{granted:boolean}>(`SELECT has_function_privilege(r, 'public.kq_bed_mycorrhiza_reason(public.kq_living_beds)', 'execute') OR has_function_privilege(r,'public.kq_living_bed_snapshot(uuid)','execute') granted FROM unnest(ARRAY['anon','authenticated','service_role']) r`);
  expect(result.rows.map(row=>row.granted)).toEqual([false,false,false]);
 });
});
