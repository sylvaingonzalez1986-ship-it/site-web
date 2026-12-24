import {PGlite} from "@electric-sql/pglite";
import {beforeAll,afterAll,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
const db=new PGlite();
const owner=randomUUID(),other=randomUUID(),zone="bac";
const base=readFileSync("supabase/migrations/20261214160000_kq_bed_timeline.sql","utf8");
const migration=readFileSync("supabase/migrations/20261224210000_kq_bed_journal_cost.sql","utf8");
const command=(action:string,expectedCents:unknown,expectedMinutes:unknown,z=zone)=>({action,zoneId:z,material:"leaves",expectedCents,expectedMinutes});
const log=async(u=owner,z=zone)=>(await db.query<{events:unknown[]}>("SELECT events FROM public.kq_bed_timeline WHERE user_id=$1 AND zone_id=$2",[u,z])).rows[0]?.events??[];
const receipt=(cmd:object,u=owner,key=randomUUID())=>db.query("INSERT INTO public.kq_medium_receipts VALUES($1,$2,$3)",[u,key,cmd]);
beforeAll(async()=>{
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TABLE public.kq_living_beds(user_id uuid,zone_id text,PRIMARY KEY(user_id,zone_id));
 CREATE TABLE public.kq_medium_receipts(user_id uuid,request_key uuid,command jsonb,PRIMARY KEY(user_id,request_key));`);
 await db.exec(base.slice(base.indexOf("CREATE TABLE public.kq_bed_timeline"),base.indexOf("-- A malformed")));
 // The existing append is real; habitat computation is stubbed since the test
 // isolates preservation of authoritative receipt metadata, not debit logic.
 await db.exec(`CREATE FUNCTION public.kq_bed_log_action(owner_id uuid, zone text, event_kind text, event_detail text, event_at timestamptz)
 RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
 DECLARE item jsonb:=jsonb_strip_nulls(jsonb_build_object('kind',event_kind,'at',event_at,'detail',event_detail,'water',50));
 BEGIN INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events) VALUES(owner_id,zone,jsonb_build_array(item))
 ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,item);
 END $$;`);
 const trigger=base.slice(base.indexOf("CREATE FUNCTION public.kq_bed_log_receipt"),base.indexOf("-- Closing can be a loss"));
 await db.exec(trigger.replace("WHEN 'bed-mulch-remove'","WHEN 'bed-mulch-mix' THEN k:='mulch'; detail:='leaves:50+straw:50';\n  WHEN 'bed-mulch-topup' THEN k:='mulch-topup'; detail:=NEW.command->>'material';\n  WHEN 'bed-mulch-remove'"));
 for(const [u,z] of [[owner,zone],[owner,"east"],[other,zone]]) await db.query("INSERT INTO public.kq_living_beds VALUES($1,$2)",[u,z]);
 await receipt(command("bed-mulch",500,30)); // historical receipt before migration
 const memory=readFileSync("supabase/migrations/20261224204000_kq_bed_cycle_memory.sql","utf8");
 await db.exec(`ALTER TABLE public.kq_bed_timeline ADD COLUMN milestones jsonb NOT NULL DEFAULT '[]';
 CREATE FUNCTION public.kq_living_bed_snapshot_before_memory(p_user uuid) RETURNS jsonb
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('beds',coalesce(jsonb_object_agg(zone_id,jsonb_build_object('timeline',
 jsonb_build_object('events',events,'checkpoint',(events->-1)-ARRAY['kind','detail','count','from']))),'{}'::jsonb))
 FROM public.kq_bed_timeline WHERE user_id=p_user $$;
 CREATE FUNCTION public.kq_bed_memory_merge(entries jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$SELECT '[]'::jsonb$$;`);
 await db.exec(memory.slice(memory.indexOf("CREATE FUNCTION public.kq_living_bed_snapshot(p_user"),memory.indexOf("REVOKE ALL ON FUNCTION public.kq_bed_memory_merge")));
 await db.exec(migration);
},30000);
afterAll(async()=>{await db.close()});
it("annotates the next confirmed receipt exactly once, no legacy reconstruction, and preserves owner and zone",async()=>{
 const initial=await log();expect(initial).toHaveLength(1);expect(initial[0]).not.toHaveProperty("cost");
 const key=randomUUID();
 await receipt(command("bed-mulch",0,30),owner,key);
 expect(await log()).toHaveLength(2);expect((await log()).at(-1)).toMatchObject({kind:"mulch",cost:{cents:0,minutes:30},water:50});
 await expect(receipt(command("bed-mulch",0,30),owner,key)).rejects.toThrow();
 expect(await log()).toHaveLength(2);
 await receipt(command("bed-mulch-mix",950,60),owner);
 expect((await log()).at(-1)).toMatchObject({kind:"mulch",detail:"leaves:50+straw:50",cost:{cents:950,minutes:60}});
 await receipt(command("bed-mulch-topup",450,30,"east"),owner);
 expect(await log(owner,"east")).toHaveLength(1);expect((await log(owner,"east"))[0]).toMatchObject({cost:{cents:450,minutes:30}});
 expect(await log(other)).toEqual([]);
 await receipt(command("bed-mulch-remove",0,30),other);
 expect((await log(other))[0]).toMatchObject({kind:"remove",cost:{cents:0,minutes:30}});
 expect(await log()).toHaveLength(3);
 const snapshot=(await db.query<{snapshot:{beds:{bac:{timeline:{checkpoint:object;events:object[]}}}}}>("SELECT public.kq_living_bed_snapshot($1) snapshot",[owner])).rows[0].snapshot;
 expect(snapshot.beds.bac.timeline.checkpoint).not.toHaveProperty("cost");
 expect(snapshot.beds.bac.timeline.events.at(-1)).toMatchObject({cost:{cents:950,minutes:60}});
 await db.query("INSERT INTO public.kq_medium_receipts VALUES($1,$2,$3::jsonb)",[owner,randomUUID(),'{"action":"bed-mulch","zoneId":"bac","material":"leaves","expectedCents":500.0,"expectedMinutes":30.0}']);
 expect((await log()).at(-1)).toMatchObject({cost:{cents:500,minutes:30}});
});
it("rejects malformed/unrelated cost annotations, preserves rollback, and does not increase retention",async()=>{
 await receipt(command("bed-mulch",500,"30"));
 expect((await log()).at(-1)).not.toHaveProperty("cost");
 await receipt(command("bed-worms",4,0));
 expect((await log()).at(-1)).not.toHaveProperty("cost");
 const before=await log();
 await db.exec("BEGIN");await receipt(command("bed-mulch-remove",0,30));await db.exec("ROLLBACK");
 expect(await log()).toEqual(before);
 for(let i=0;i<18;i++)await receipt(command("bed-mulch-remove",0,30));
 expect(await log()).toHaveLength(16);expect((await log()).at(-1)).toMatchObject({cost:{cents:0,minutes:30}});
 const grants=await db.query("SELECT role FROM unnest(ARRAY['anon','authenticated','service_role']) role WHERE has_function_privilege(role,'kq_bed_log_receipt()','EXECUTE')");
 expect(grants.rows).toEqual([]);
});
