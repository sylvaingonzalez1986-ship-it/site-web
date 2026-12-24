import {randomUUID} from "node:crypto";
import {expect} from "vitest";
import type {PGlite} from "@electric-sql/pglite";

// A synthetic conserved crop receipt, not a reconstruction of past player
// tissue. The real harvest route is separately exercised by recycling-run.
export async function checkRecyclingV3(db:PGlite) {
 const id=randomUUID();
 const {rows:[b]}=await db.query<{user_id:string;zone_id:string}>("SELECT user_id,zone_id FROM kq_living_beds LIMIT 1");
 expect(b).toBeDefined();
 await db.exec("BEGIN");
 try {
  const values={n:12,p:6,k:18,mg:6};
  const zero={n:0,p:0,k:0,mg:0};
  const {rows:[{j}]}=await db.query<{j:Record<string,unknown>}>(`SELECT resource_ledger||jsonb_build_object(
   'opening',$3::jsonb,'inputs',$4::jsonb,'available',$4::jsonb,'slow',$4::jsonb,'plant',$4::jsonb,
   'exports',$3::jsonb,'companionUptake',$4::jsonb,'savedN',0) j
   FROM kq_living_beds WHERE user_id=$1 AND zone_id=$2`,[b.user_id,b.zone_id,values,zero]);
  await db.query(`INSERT INTO kq_bed_recycling_v3_receipts(run_id,user_id,zone_id,bed_cycle,points,disposition,next_at)
   VALUES($1,$2,$3,2147483647,$4,'kept','2026-01-02')`,[id,b.user_id,b.zone_id,values]);
  let ledger=j;
  const tick=async(at:string,water:number|null,air:number|null)=>{
   const {rows:[r]}=await db.query<{j:Record<string,unknown>}>(`SELECT kq_bed_recycling_v3_tick(b,$3,$4,$5,$6) j
    FROM kq_living_beds b WHERE user_id=$1 AND zone_id=$2`,[b.user_id,b.zone_id,ledger,at,water,air]);
   ledger=r.j;
  };
  await tick("2026-01-01",60,50); expect(ledger).toEqual(j);
  await tick("2026-01-02",null,null); expect(ledger).toEqual(j);
  await tick("2026-01-02",20,50); expect(ledger).toEqual(j);
  await tick("2026-01-03",60,50);
  expect(ledger.available).toEqual({n:2,p:1,k:3,mg:1});
  await tick("2026-01-03",60,50);
  expect(ledger.available).toEqual({n:2,p:1,k:3,mg:1});
  for(let day=4;day<=8;day++)await tick("2026-01-0"+day,60,50);
  expect(ledger.available).toEqual(values);
  expect(ledger.exports).toEqual(zero);
  expect(ledger.inputs).toEqual(zero);
  const rec=await db.query("SELECT work,disposition,released FROM kq_bed_recycling_v3_receipts WHERE run_id=$1",[id]);
  expect(rec.rows[0]).toEqual({work:6,disposition:"released",released:values});
  await tick("2026-01-09",60,50); expect(ledger.available).toEqual(values);
  expect((await db.query("SELECT kq_resource_valid($1) valid",[ledger])).rows[0]).toEqual({valid:true});
  // A cut taken outside cannot become litter through an old manual credit.
  const book={organicV2:{live:{test:{mass:20,n:8000}},processed:0,litter:0,litterN:0,processedN:0}};
  const out=await db.query("SELECT kq_companion_outside_v3($1,'test',5,15,false) j",[book]);
  expect(out.rows[0]).toMatchObject({j:{outsideCompanionN:2000,organicV2:{live:{test:{mass:15,n:6000}},litterN:0}}});
  const perms=await db.query(`SELECT role FROM unnest(ARRAY['anon','authenticated','service_role']) role
   WHERE has_table_privilege(role,'public.kq_bed_recycling_v3_receipts','SELECT')
   OR has_function_privilege(role,'public.kq_bed_recycling_v3_tick(public.kq_living_beds,jsonb,timestamptz,integer,integer)','EXECUTE')`);
  expect(perms.rows).toEqual([]);
 } finally {await db.exec("ROLLBACK");}
}

// Two distinct native sessions race the same dated witness, under the same
// bed-row lock used by the real settlement. A rollback must not burn it.
export async function checkRecyclingV3Concurrency(db:PGlite, second:PGlite) {
 const {rows:[b]}=await db.query<{user_id:string;zone_id:string}>("SELECT user_id,zone_id FROM kq_living_beds WHERE active_run IS NULL LIMIT 1");
 expect(b).toBeDefined();
 const pid=(await second.query<{id:number}>("SELECT pg_backend_pid() id")).rows[0].id;
 const zero={n:0,p:0,k:0,mg:0},values={n:12,p:6,k:18,mg:6};
 const where=[b.user_id,b.zone_id];
 for(const finish of ["COMMIT","ROLLBACK"]){
  const id=randomUUID();
  await db.query(`UPDATE kq_living_beds SET resource_ledger=resource_ledger||jsonb_build_object(
   'opening',$3::jsonb,'inputs',$4::jsonb,'available',$4::jsonb,'slow',$4::jsonb,'plant',$4::jsonb,
   'exports',$3::jsonb,'companionUptake',$4::jsonb,'savedN',0,'surfaceTakenN',0)
   WHERE user_id=$1 AND zone_id=$2`,[...where,values,zero]);
  await db.query(`INSERT INTO kq_bed_recycling_v3_receipts(run_id,user_id,zone_id,bed_cycle,points,disposition,next_at)
   VALUES($1,$2,$3,2147483646,$4,'kept','2026-01-02')`,[id,...where,values]);
  const post=async(conn:PGlite)=>{
   await conn.query("SELECT 1 FROM kq_living_beds WHERE user_id=$1 AND zone_id=$2 FOR UPDATE",where);
   return (await conn.query(`UPDATE kq_living_beds b SET resource_ledger=public.kq_bed_recycling_v3_tick(b,b.resource_ledger,'2026-01-03',60,50)
    WHERE user_id=$1 AND zone_id=$2 RETURNING resource_ledger->'available' available`,where)).rows[0];
  };
  await db.exec("BEGIN");await second.exec("BEGIN");
  let closed=false;
  let pending:ReturnType<typeof post>|undefined;
  try {
   const first=await post(db);
   expect(first).toEqual({available:{n:2,p:1,k:3,mg:1}});
   pending=post(second);void pending.catch(()=>{});
   const until=Date.now()+5000;
   while(!(await db.query<{waiting:boolean}>("SELECT pg_backend_pid()=ANY(pg_blocking_pids($1::int)) waiting",[pid])).rows[0].waiting){
    expect(Date.now()).toBeLessThan(until);await new Promise(r=>setTimeout(r,10));
   }
   await db.exec(finish);closed=true;
   expect(await pending).toEqual(first);
   await second.exec("COMMIT");
   expect((await db.query("SELECT work,released FROM kq_bed_recycling_v3_receipts WHERE run_id=$1",[id])).rows[0]).toEqual({work:1,released:{n:2,p:1,k:3,mg:1}});
  } finally{
   if(!closed)await db.exec("ROLLBACK");
   await pending?.catch(()=>{});await second.exec("ROLLBACK");
   await db.query("DELETE FROM kq_bed_recycling_v3_receipts WHERE run_id=$1",[id]);
  }
 }
}
