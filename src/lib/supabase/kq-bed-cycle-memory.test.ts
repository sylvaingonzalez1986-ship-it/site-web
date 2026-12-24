import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {openPlacardIsolatedPostgres} from "../../../scripts/lib/placard-isolated-postgres.mjs";
const nativeMode=process.env.KQ_TEST_POSTGRES_NATIVE==="1";
let db: Pick<PGlite,"query"|"exec"|"close">,native:Awaited<ReturnType<typeof openPlacardIsolatedPostgres>>|undefined;
const [owner,other]=[randomUUID(),randomUUID()],zone="bac";
const read=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
const time=(day:number)=>new Date(Date.UTC(2026,0,day)).toISOString();
const entry=(kind:string,day:number,extra:object={})=>({kind,at:time(day),...extra});
const get=async(user=owner,z=zone)=>(await db.query<{memory:unknown[]}>(`SELECT public.kq_living_bed_snapshot($1)#>ARRAY['beds',$2,'cycleMemory'] memory`,[user,z])).rows[0].memory;
const row=async(user=owner,z=zone)=>(await db.query<{events:unknown[];milestones:unknown[]}>(`SELECT events,milestones FROM public.kq_bed_timeline WHERE user_id=$1 AND zone_id=$2`,[user,z])).rows[0];
const push=(e:object,user=owner,z=zone)=>db.query(`INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events) VALUES($1,$2,jsonb_build_array($3::jsonb)) ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,$3::jsonb)`,[user,z,e]);
beforeAll(async()=>{
 if(nativeMode){native=await openPlacardIsolatedPostgres({acceptJsonText:true});db=native.open() as unknown as PGlite;}else db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,PRIMARY KEY(user_id,zone_id));
 CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('beds',coalesce(jsonb_object_agg(zone_id,jsonb_build_object('reserve',3)),'{}'::jsonb))
 FROM public.kq_living_beds WHERE user_id=p_user $$;`);
 const base=read("20261214160000_kq_bed_timeline");
 // Real existing table, permissions and append function; no real user data.
 await db.exec(base.slice(base.indexOf("CREATE TABLE public.kq_bed_timeline"),base.indexOf("-- A malformed")));
 for(const scope of [[owner,zone],[owner,"east"],[other,zone]]) await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2)",scope);
 await push(entry("sow",1,{water:0,worms:0}));
 for(let i=2;i<=16;i++)await push(entry("mulch",i));
 await db.exec(`CREATE TABLE public.kq_bed_habitat_history(user_id uuid,zone_id text,run_id uuid,since timestamptz,closed_at timestamptz,PRIMARY KEY(user_id,zone_id));
 CREATE FUNCTION public.kq_bed_log_action(owner_id uuid, zone text, event_kind text, event_detail text, event_at timestamptz) RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
 DECLARE item jsonb:=jsonb_build_object('kind',event_kind,'at',event_at,'water',75);
 BEGIN
 INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events) VALUES(owner_id,zone,jsonb_build_array(item))
 ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,item);
 END $$;`);
 const oldTrigger=base.slice(base.indexOf("CREATE FUNCTION public.kq_bed_log_cycle()"),base.indexOf("-- Record an in-crop watering"));
 await db.exec(oldTrigger);
 await db.exec(read("20261224204000_kq_bed_cycle_memory"));
},30000);
afterAll(async()=>{if(native)await native.close();else await db?.close();});
it("does not rewrite old rows or invent missing history; first new receipt retains evicted marker",async()=>{
 const old=await row();expect(old.milestones).toEqual([]);
 expect(await get()).toEqual([entry("sow",1,{water:0,worms:0})]);
 expect(await row()).toEqual(old);
 await push(entry("close",17,{water:60,worms:6}));
 expect((await row()).events).toHaveLength(16);
 expect(await get()).toEqual([entry("sow",1,{water:0,worms:0}),entry("close",17,{water:60,worms:6})]);
});
it("retains 24 complete cycles after ordinary actions evict the entire short log",async()=>{
 for(let i=0;i<30;i++){
  const day=20+i*4;
  await push(entry("sow",day,{water:55}));
  await push(entry("mulch",day+1));
  await push(entry("close",day+2,{water:65}));
  await push(entry("water",day+3));
 }
 const memory=await get();
 expect(memory).toHaveLength(48);
 expect(memory[0]).toEqual(entry("sow",44,{water:55}));
 expect(memory.at(-1)).toEqual(entry("close",138,{water:65}));
 const before=await row();await push(entry("close",138,{water:65}));expect(await get()).toEqual(memory);
 await db.exec("BEGIN");try{await push(entry("sow",150));expect(await get()).not.toEqual(memory);}finally{await db.exec("ROLLBACK");}
 expect(await get()).toEqual(memory);
 expect((await row()).events).toHaveLength(before.events.length);
});
it("isolates accounts and zones, retains no memory after physical bed deletion, and has no direct public grants",async()=>{
 expect(await get(other)).toBeNull();expect(await get(owner,"east")).toBeNull();
 await push(entry("sow",1),other);await push(entry("sow",2),owner,"east");
 expect(await get(other)).toEqual([entry("sow",1)]);expect(await get(owner,"east")).toEqual([entry("sow",2)]);
 const access=await db.query(`SELECT role FROM unnest(ARRAY['anon','authenticated','service_role']) role WHERE has_column_privilege(role,'kq_bed_timeline','milestones','select') OR has_function_privilege(role,'kq_bed_memory_merge(jsonb)','execute') OR has_function_privilege(role,'kq_bed_memory_remember()','execute')`);
 expect(access.rows).toEqual([]);
 await db.query("DELETE FROM public.kq_living_beds WHERE user_id=$1 AND zone_id=$2",[owner,zone]);
 await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2)",[owner,zone]);
 expect(await get()).toBeNull();expect(await get(other)).toEqual([entry("sow",1)]);
});

it("retains a late close outside the short journal without inventing measured water, identifies distinct runs",async()=>{
 const person=randomUUID();await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2)",[person,zone]);
 const [one,two]=[randomUUID(),randomUUID()];
 await db.query("INSERT INTO public.kq_bed_habitat_history VALUES($1,$2,$3,$4,NULL)",[person,zone,one,time(1)]);
 for(let i=3;i<21;i++)await push(entry("mulch",i),person,zone);
 await db.query("UPDATE public.kq_bed_habitat_history SET closed_at=$3 WHERE user_id=$1 AND zone_id=$2",[person,zone,time(2)]);
 const late=await get(person) as Array<Record<string,unknown>>;
 expect(late.map(e=>({kind:e.kind,runId:e.runId,water:e.water}))).toEqual([{kind:"sow",runId:one,water:75},{kind:"close",runId:one,water:undefined}]);
 await db.query("UPDATE public.kq_bed_habitat_history SET run_id=$3,since=$4,closed_at=NULL WHERE user_id=$1 AND zone_id=$2",[person,zone,two,time(1)]);
 await db.query("UPDATE public.kq_bed_habitat_history SET closed_at=$3 WHERE user_id=$1 AND zone_id=$2",[person,zone,time(2)]);
 const distinct=await get(person) as Array<Record<string,unknown>>;
 expect(distinct).toHaveLength(4);expect(new Set(distinct.map(e=>e.runId))).toEqual(new Set([one,two]));
 expect(distinct.filter(e=>e.kind==="close").every(e=>e.water===undefined)).toBe(true);
});

it.skipIf(!nativeMode)("sérialise deux écritures concurrentes, puis élimine la première si elle est annulée",async()=>{
 if(!native)throw new Error("PostgreSQL natif requis");
 const second=native.open() as unknown as PGlite;
 const person=randomUUID();await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2)",[person,zone]);
 await push(entry("sow",1),person);
 const sql=`INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events) VALUES($1,$2,jsonb_build_array($3::jsonb)) ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,$3::jsonb)`;
 const appendConcurrent=async(first:object,next:object,commit:boolean)=>{
  await db.exec("BEGIN");let pending:Promise<unknown>|undefined;
  try{
   await db.query(sql,[person,zone,first]);
   let settled=false;pending=second.query(sql,[person,zone,next]).finally(()=>{settled=true;});
   // Verify the second connection is waiting on the same row, not already
   // creating a separate copy of the account's history.
   await new Promise(resolve=>setTimeout(resolve,80));
   expect(settled).toBe(false);
   await db.exec(commit?"COMMIT":"ROLLBACK");
   await pending;
  }finally{await db.exec("ROLLBACK");await pending?.catch(()=>{});}
 };
 try{
  await appendConcurrent(entry("close",2),entry("sow",3),true);
  expect(await get(person)).toEqual([entry("sow",1),entry("close",2),entry("sow",3)]);
  await appendConcurrent(entry("close",4),entry("sow",5),false);
  expect(await get(person)).toEqual([entry("sow",1),entry("close",2),entry("sow",3),entry("sow",5)]);
 }finally{await second.close();}
},15000);
