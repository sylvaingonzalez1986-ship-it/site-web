import type {PGlite} from "@electric-sql/pglite";
import {randomUUID} from "node:crypto";
import {expect} from "vitest";

type Elements={n:number;p:number;k:number;mg:number};
type Balance={demand:number;taken:number};
type Event={rootNitrogen:Balance;rootPK:{p:Balance;k:Balance};rootMg:Balance};
type Ledger={available:Elements;plant:Elements};

/** Call the same root + conservation triggers used by culture settlement. */
export async function exercisePlantRootDemand(db:PGlite,layout:object) {
 const origin=(await db.query<{at:string}>("select fixture_storage_now()::text at")).rows[0].at;
 const time=(i:number)=>new Date(Date.parse(origin)+(i-4)*1000).toISOString();
 async function runCase(factor?:number) {
  const owner=randomUUID(),run=randomUUID();
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)",[owner]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,$2)",[owner,layout]);
  await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',4,1)",[owner]);
  await db.query(`INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at,warehouse_water_percent,warehouse_water_at)
   VALUES($1,$2,'bac',$3,$4,65,$4)`,[run,owner,{
    warehouse:{version:2,zoneId:"bac",activeAreaM2:1,preparationVersion:2},
    warehousePreparations:{bac:{used:{}}},stageIndex:1,phase:"prepare",
    cultureCycle:{rootNitrogenVersion:1,rootPKVersion:1,rootMgVersion:1,plantedAt:time(0),
     events:Array.from({length:5},()=>({status:"upcoming"}))}},time(0)]);
  const open=async(i:number)=>(await db.query<{event:Event}>(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
   UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid
   RETURNING state#>($2::text[]) event`,[run,["cultureCycle","events",String(i)],{
    status:"available",openedAt:time(i),irrigation:{runId:run,zoneId:"bac",waterPercent:65},
    ...(factor===undefined||i===0?{}:{rootDemandPermille:factor}),
   }])).rows[0].event;
  const ledger=async()=>(await db.query<{ledger:Ledger}>("select resource_ledger ledger from kq_living_beds where user_id=$1",[owner])).rows[0].ledger;
  await open(0);
  const before=await ledger();
  const next=await open(1), after=await ledger();
  expect(await open(1)).toEqual(next);
  expect(await ledger()).toEqual(after);
  const amounts={n:next.rootNitrogen,p:next.rootPK.p,k:next.rootPK.k,mg:next.rootMg};
  for (const [k,v] of Object.entries(amounts) as [keyof Elements,Balance][]) {
   expect(v.taken).toBe(v.demand);
   expect(after.available[k]).toBe(before.available[k]-v.taken);
   expect(after.plant[k]).toBe(before.plant[k]+v.taken);
  }
  return Object.values(amounts).map(x=>x.demand);
 }
 expect(await runCase()).toEqual([6,3,4,2]);
 expect(await runCase(500)).toEqual([3,2,2,1]);
 const {rows:[permissions]}=await db.query(`select
  has_function_privilege('authenticated','public.kq_plant_root_stage_demand(jsonb,integer)','EXECUTE') as auth,
  has_function_privilege('service_role','public.kq_plant_root_stage_demand(jsonb,integer)','EXECUTE') as service`);
 expect(permissions).toEqual({auth:false,service:false});
}
