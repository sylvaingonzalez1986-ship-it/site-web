import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {openPlacardIsolatedPostgres} from "../../../scripts/lib/placard-isolated-postgres.mjs";
import {createKqIncidentCalendarV2} from "../kq-incident-calendar-v2";
let db:Pick<PGlite,"query"|"exec"|"close">,native:Awaited<ReturnType<typeof openPlacardIsolatedPostgres>>|undefined;
const read=(name:string)=>readFileSync(`supabase/migrations/${name}.sql`,"utf8");
const check=async(next:unknown,prev:unknown)=>(await db.query<{ok:boolean}>("SELECT public.kq_incident_simulation_valid($1,$2) ok",[next,prev])).rows[0].ok;
beforeAll(async()=>{
 if(process.env.KQ_TEST_POSTGRES_NATIVE==="1"){native=await openPlacardIsolatedPostgres({acceptJsonText:true});db=native.open() as unknown as PGlite;}else db=new PGlite();
 await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE FUNCTION public.rpc_kq_incident_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT now()-interval '1 day'$$;");
 const sql=read("20261212075458_kq_incident_snapshot_integrity");
 const validator=sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION"),sql.indexOf("CREATE OR REPLACE FUNCTION public.rpc_kq_settle_incidents"));
 await db.exec(validator);
 const basil=read("20261215174000_kq_basil_arrival_evidence");
 await db.exec(basil.slice(basil.indexOf("DO $patch$"),basil.indexOf("ALTER FUNCTION public.rpc_kq_settle_incidents")));
 await db.exec("CREATE TABLE public.kq_runs(id integer PRIMARY KEY,state jsonb NOT NULL)");
 await db.exec(read("20261224205000_kq_incident_calendar_v2"));
},30000);
afterAll(async()=>{if(native)await native.close();else await db?.close();});
it("protects the frozen plan across all uses of the existing SQL validator; old saves unchanged",async()=>{
 const initial={version:1,day:1,lastGeneratedId:0,incidents:[],interventions:[],seedKey:123};
 expect(await check({...initial,day:2},initial)).toBe(true);
 const calendarV2=createKqIncidentCalendarV2(123,1,94);
 const modern={...initial,calendarV2};
 expect(await check({...modern,day:2},modern)).toBe(true);
 expect(await check({...modern,day:2},initial)).toBe(false);
 expect(await check({...initial,day:2},modern)).toBe(false);
 expect(await check({...modern,seedKey:124,day:2},modern)).toBe(false);
 expect(await check({...modern,calendarV2:{...calendarV2,harvestDay:95},day:2},modern)).toBe(false);
 const roles=await db.query<{role:string;available:boolean;validator:boolean}>(`
 SELECT role,has_function_privilege(role,'public.rpc_kq_incident_calendar_v2_available()','execute') available,
 has_function_privilege(role,'public.kq_incident_simulation_valid(jsonb,jsonb)','execute') validator
 FROM unnest(ARRAY['anon','authenticated','service_role']) role`);
 expect(roles.rows).toEqual([{role:"anon",available:false,validator:false},{role:"authenticated",available:false,validator:false},{role:"service_role",available:true,validator:false}]);
 expect((await db.query("SELECT public.rpc_kq_incident_calendar_v2_available() ok")).rows[0]).toEqual({ok:true});
});

it("also refuses whole-state replacement and keeps an unrelated legacy update legal",async()=>{
 const initial={version:1,day:1,lastGeneratedId:0,incidents:[],interventions:[],seedKey:123};
 const modern={...initial,calendarV2:createKqIncidentCalendarV2(123,1,94)};
 await db.query("INSERT INTO public.kq_runs VALUES(1,$1),(2,$2)",[{incidentSimulation:initial},{incidentSimulation:modern}]);
 const set=(id:number,state:object)=>db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[id,state]);
 await set(1,{incidentSimulation:{...initial,day:2},phase:"rolled"});
 await set(2,{incidentSimulation:{...modern,day:2},phase:"rolled"});
 await expect(set(1,{incidentSimulation:modern})).rejects.toThrow("kq_incident_calendar_v2_immutable");
 await expect(set(2,{incidentSimulation:initial})).rejects.toThrow("kq_incident_calendar_v2_immutable");
 await expect(set(2,{incidentSimulation:{...modern,seedKey:124}})).rejects.toThrow("kq_incident_calendar_v2_immutable");
 const saved=(await db.query("SELECT state FROM public.kq_runs WHERE id=2")).rows[0];
 expect(saved).toEqual({state:{incidentSimulation:{...modern,day:2},phase:"rolled"}});
});
