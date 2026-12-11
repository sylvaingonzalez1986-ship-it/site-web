import { PGlite } from "@electric-sql/pglite";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect,test } from "vitest";

const person=(n:number)=>`34000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const owner=person(1), other=person(2), early=person(3), late=person(4), historical=person(5), foreign=person(6), campaign=person(7);
const mail=(file:string)=>readFileSync(`supabase/migrations/${file}.sql`,"utf8");
const definition=(file:string, name:string)=>{
 const s=mail(file);const start=s.search(new RegExp(`CREATE (?:OR REPLACE )?FUNCTION public\\.${name}\\(`,"i"));
 if(start<0)throw Error(name);
 return s.slice(start,s.indexOf("$$;",s.indexOf("AS $$",start))+3);
};
const poor={postHarvestLayout:1,dryingApplianceLayout:1,serviceZones:[
 {id:"net",kind:"drying",deviceCode:"SJ-DRYIT90",x:2,y:2,width:2,height:1},
 {id:"fan",kind:"drying",deviceCode:"KQ-DRY-FAN",x:7,y:9,width:1,height:1},
]};
const good={...poor,serviceZones:poor.serviceZones.map(x=>x.id==="fan"?{...x,x:1,y:2}:x)};
const climate={version:5,airflow:true,heat:false,heatAromaLoss:0,dehumidify:false,exhaust:false,load:{estimatedDryGrams:1750,capacityGrams:2000,roomM3:250}};
const windowAt=(start:number,end:number)=>[new Date(Date.UTC(2026,11,9,start)).toISOString(),new Date(Date.UTC(2026,11,9,end)).toISOString()];

test("two independently timed lots persist, a plan retry stays idempotent and existing lots stay fixed after restart",async()=>{
 const folder=mkdtempSync(join(tmpdir(),"kq-dryer-air-"));let db=new PGlite(folder);
 const q=async<T>(query:string,p:unknown[]=[]) => (await db.query<{value:T}>(query,p)).rows[0]?.value;
 const tick=async(hour:number)=>db.query("UPDATE public.test_dryer_clock SET now_at=$1",[windowAt(hour,0)[0]]);
 const projection=async()=>q<{spoilagePermille:number}>("SELECT kq_dryer_spatial_projection($1,'net-dry-trim',$2) value",[poor,climate]);
 const begin=(run:string,owner:string,start:number,end:number,transition=true,campaignId:string|null=null)=>async()=>{
   const [harvestedAt,dryingReadyAt]=windowAt(start,end);
   const full={stageIndex:5,phase:"prepare",cultureCycle:{harvestedAt,dryingReadyAt,dryingClimate:climate,
     dryingMethod:{code:"net-dry-trim",reservedGrams:1750,preparationMinutes:0},dryingAir:await projection()}};
   await db.query("INSERT INTO public.kq_runs VALUES($1,$2,$3,$4,'active')",[run,owner,campaignId,transition?{stageIndex:4,phase:"resolved"}:full]);
   if(transition)await db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[run,full]);
 };
 const preview=(run:string,account=owner)=>q<{changes:number;elapsedPpm:number;incurredLostGrams:number;projectedLostGrams:number;profile:{spoilagePermille:number}}> (
  "SELECT rpc_kq_dryer_journal_preview($1,$2) value",[account,run]);
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid,campaign_id uuid,state jsonb,status text);
   CREATE TABLE public.kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
   CREATE TABLE public.test_dryer_clock(now_at timestamptz NOT NULL);
   INSERT INTO public.test_dryer_clock VALUES('2026-12-09T08:00:00Z');`);
  await db.exec(definition("20261209000800_kq_dryer_appliances","kq_dryer_appliance"));
  await db.exec(definition("20261209001300_kq_dryer_humidity_curve","kq_dryer_humidity_projection"));
  await db.exec(mail("20261209183000_kq_dryer_heat_humidity"));
  await db.exec(definition("20261209001000_kq_dryer_spatial_airflow","kq_freeze_dryer_airflow"));
  await db.exec("CREATE TRIGGER kq_zzz_freeze_dryer_airflow BEFORE UPDATE OF state ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_dryer_airflow()");
  await db.exec(mail("20261210070000_kq_live_dryer_air_journal"));
  await db.exec(`CREATE OR REPLACE FUNCTION public.kq_dryer_journal_now() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path=''
    AS $$ SELECT now_at FROM public.test_dryer_clock $$;`);
  for(const uid of [owner,other])await db.query("INSERT INTO public.kq_warehouse_layouts VALUES($1,$2)",[uid,poor]);
  await begin(historical,owner,8,12,false)();await begin(early,owner,8,12)();
  await begin(late,owner,9,13)();await begin(foreign,other,8,12)();await begin(campaign,owner,8,12,true,person(8))();
  expect(await projection()).toMatchObject({spoilagePermille:200});
  await tick(10);
  expect(await preview(early)).toMatchObject({changes:0,incurredLostGrams:175,projectedLostGrams:350});
  expect(await preview(late)).toMatchObject({changes:0,incurredLostGrams:87.5,projectedLostGrams:350});
  const correct=()=>db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,good]);
  await correct();await correct();
  expect(await preview(early)).toMatchObject({changes:1,projectedLostGrams:175,profile:{spoilagePermille:0}});
  expect(await preview(late)).toMatchObject({changes:1,projectedLostGrams:87.5,profile:{spoilagePermille:0}});
  expect(await preview(foreign,other)).toMatchObject({changes:0,projectedLostGrams:350});
  expect(await preview(early,other)).toBeNull();
  expect(await preview(historical)).toBeNull();
  expect(await preview(campaign)).toBeNull();
  expect(await q("SELECT has_function_privilege('authenticated','public.rpc_kq_dryer_journal_preview(uuid,uuid)','execute') value")).toBe(false);
  await db.close();db=new PGlite(folder);
  await tick(11);
  await db.query("UPDATE public.kq_warehouse_layouts SET state=$2 WHERE user_id=$1",[owner,poor]);
  expect(await preview(early)).toMatchObject({changes:2,incurredLostGrams:175,projectedLostGrams:262.5});
  expect(await preview(late)).toMatchObject({changes:2,incurredLostGrams:87.5,projectedLostGrams:262.5});
  const finish=(run:string,remaining:number,lost:number)=>db.query(
    "UPDATE public.kq_runs SET state=jsonb_set(state,'{cultureCycle,spoiledDryGrams}',to_jsonb($3::numeric))||jsonb_build_object('phase','complete','harvestGrams',$2::numeric), status='completed' WHERE id=$1",
    [run,remaining,lost]);
  await expect(finish(early,1487.5,262.5)).rejects.toThrow("kq_cycle_drying");
  await tick(15);await correct();
  expect(await preview(early)).toMatchObject({changes:2,incurredLostGrams:262.5,projectedLostGrams:262.5});
  expect(await preview(late)).toMatchObject({changes:2,incurredLostGrams:262.5});
  expect(await q("SELECT (state#>>'{cultureCycle,dryingAir,spoilagePermille}')::int value FROM kq_runs WHERE id=$1",[early])).toBe(200);
  const batch=await q<Array<{runId:string;projectedExposure:number;incurredExposure:number}>>(
    "SELECT rpc_kq_dryer_journal_batch($1,$2) value",[owner,[early,late,foreign,early]]);
  expect(batch).toHaveLength(2);
  expect(batch).toContainEqual(expect.objectContaining({runId:early,projectedExposure:150000000,incurredExposure:150000000}));
  await expect(finish(early,1400,350)).rejects.toThrow("kq_dryer_spoilage_invalid");
  await finish(early,1487.5,262.5);
  await db.query("UPDATE public.kq_runs SET state=state#-'{cultureCycle,spoiledDryGrams}' WHERE id=$1",[early]);
  const final=await q<{remaining:number;lost:number}>(
    "SELECT jsonb_build_object('remaining',(state->>'harvestGrams')::numeric,'lost',(state#>>'{cultureCycle,spoiledDryGrams}')::numeric) value FROM kq_runs WHERE id=$1",[early]);
  expect(final).toEqual({remaining:1487.5,lost:262.5});
  await expect(finish(historical,1487.5,262.5)).rejects.toThrow("kq_dryer_spoilage_invalid");
  await finish(historical,1400,350);
 }finally{await db.close();rmSync(folder,{recursive:true,force:true});}
},30000);
