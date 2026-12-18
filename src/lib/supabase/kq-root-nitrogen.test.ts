import { PGlite } from "@electric-sql/pglite";
import { readFileSync, writeFileSync } from "node:fs";
import { it,expect } from "vitest";
import { createKqCultureCycle,isKqCultureCycle } from "../kanab-quest-culture-cycle";
import { getKqBuddieCultivationProfile } from "../kanab-quest-buddie-cultivation";
import { isKqRootNitrogen,type KqRootPK } from "../kq-root-nitrogen";
import { advanceKqStage,getKqHarvestBreakdown,getKqRunProjection,resolveKqStage,startKqGame,type KqGameState } from "../kanab-quest-game";
import { getKqCultureCycleBoundary,recordKqCultureCycleAction } from "../kanab-quest-culture-cycle-engine";
import { assessFarmStage } from "../kq-farm-stage-assessment";
import { createKqWarehouseStarter,getKqWarehouseRunSnapshot } from "../kanab-quest-warehouse";

const owner="72000000-0000-4000-8000-000000000001";
const run=(i:number)=>"72000000-0000-4000-8000-"+String(i).padStart(12,"0");
const files="supabase/migrations/";
const time=(day:number)=>new Date(Date.UTC(2026,0,day)).toISOString();
const base=createKqCultureCycle({profile:getKqBuddieCultivationProfile("HH2026-002",2),businessStartedAt:time(1),plantedAt:Date.parse(time(1))});
const cycle={...base,rootNitrogenVersion:1 as const};
it("enregistre les vrais relevés SQL, sans antidater, rejouer, ni toucher la réserve du bac",async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE TABLE kq_runs (id uuid PRIMARY KEY,user_id uuid,campaign_id uuid,state jsonb,warehouse_zone_id text,
    warehouse_water_at timestamptz,warehouse_nutrition_at timestamptz,warehouse_nutrition_product text,warehouse_nutrition_extra_minutes smallint NOT NULL DEFAULT 0);
   CREATE TABLE kq_living_beds(user_id uuid,zone_id text,active_run uuid,reserve int,mix jsonb);`);
  const model=readFileSync(files+"20261210231500_kq_bed_habitat_history.sql","utf8");
  await db.exec(model.match(/CREATE FUNCTION public.kq_bed_habitat_air\([\s\S]*?\$\$;/)![0]);
  await db.exec(readFileSync(files+"20261216201500_kq_root_nitrogen_checkpoint.sql","utf8"));
  async function create(n:number,reserve:number,versioned=true){
   await db.query("INSERT INTO kq_runs VALUES($1,$2,NULL,$3,$4,$5,NULL,NULL)",[run(n),owner,{cultureCycle:versioned?cycle:base},`z-${n}`,time(1)]);
   await db.query("INSERT INTO kq_living_beds VALUES($1,$2,$3,$4,$5)",[owner,`z-${n}`,run(n),reserve,{profile:{air:62}}]);
  }
  async function open(n:number,i:number,{water=65,corrected=false,anchor,wrongRun=false}:{water?:number;corrected?:boolean;anchor?:string;wrongRun?:boolean}={}){
   const path=["cultureCycle","events",String(i)];
   const at=cycle.events[i].opensAt;
   if(corrected)await db.query("UPDATE kq_runs SET warehouse_nutrition_at=$2,warehouse_nutrition_product='WAREHOUSE-NUTRITION-BASE' WHERE id=$1",[run(n),at]);
   if(anchor)await db.query("UPDATE kq_runs SET warehouse_water_at=$2 WHERE id=$1",[run(n),anchor]);
   const next={...cycle.events[i],status:"available",openedAt:at,irrigation:{runId:wrongRun?run(999):run(n),zoneId:`z-${n}`,waterPercent:water}};
   return (await db.query<{reading:unknown}>(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
      UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid
      RETURNING state#>($2::text[]||ARRAY['rootNitrogen']) reading`,[run(n),path,next])).rows[0].reading;
  }
  await create(10,1);
  expect(await open(10,0)).toMatchObject({demand:2,taken:2,remaining:4,status:"covered"});
  expect(await open(10,1)).toMatchObject({demand:6,taken:4,remaining:0,status:"short",deficiencyActive:false});
  expect(await open(10,2)).toMatchObject({demand:8,taken:0,status:"deficient",deficiencyActive:true});
  const fixed=await open(10,3,{corrected:true});
  expect(fixed).toMatchObject({demand:7,credited:8,taken:7,remaining:1,status:"recovering",deficiencyActive:false});
  expect(await open(10,3,{corrected:true})).toEqual(fixed);
  const saved=(await db.query<{cycle:unknown}>("SELECT state->'cultureCycle' cycle FROM kq_runs WHERE id=$1",[run(10)])).rows[0].cycle;
  expect(isKqCultureCycle(saved)).toBe(true);
  expect(isKqRootNitrogen({...fixed as object,remaining:999})).toBe(false);

  await create(11,1);
  expect(await open(11,0)).toMatchObject({remaining:4});
  expect(await open(11,1,{water:30})).toMatchObject({status:"access-limited",taken:0,remaining:4});
  expect(await open(11,2)).toMatchObject({status:"short",deficiencyActive:false});
  await create(12,4);
  expect(await open(12,0)).toMatchObject({status:"covered",remaining:22});
  expect(await open(12,1,{corrected:true})).toMatchObject({credited:8,remaining:24});
  expect(await open(12,2)).toMatchObject({credited:0,remaining:16});
  expect(await open(12,3)).toMatchObject({credited:0,status:"covered"});
  await create(13,1,false);
  expect(await open(13,0)).toBeNull();
  await create(14,1);
  expect(await open(14,0,{anchor:time(31)})).toBeNull();
  await create(15,1);
  expect(await open(15,0,{wrongRun:true})).toBeNull();
  expect((await db.query("SELECT reserve FROM kq_living_beds WHERE active_run=$1",[run(10)])).rows[0]).toEqual({reserve:1});
  // Exercise the real cycle RPC too. Only the unrelated irrigation and
  // account layout are fixture data; the RPC and the SQL ledger are unchanged.
  await create(16,3);
  await db.exec(`ALTER TABLE kq_runs ADD COLUMN status text NOT NULL DEFAULT 'active',
   ADD COLUMN updated_at timestamptz NOT NULL DEFAULT '2026-01-01T00:00:00Z',
   ADD COLUMN started_at timestamptz NOT NULL DEFAULT '2026-01-01T00:00:00Z';
   CREATE TABLE kq_warehouse_layouts(user_id uuid,state jsonb);
   INSERT INTO kq_warehouse_layouts VALUES('${owner}','{}');
   CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql AS 'SELECT NULL::timestamptz';
   CREATE FUNCTION kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean) RETURNS void LANGUAGE plpgsql AS 'BEGIN RETURN; END';
   CREATE FUNCTION kq_warehouse_care_needs(uuid,timestamptz) RETURNS TABLE(run_id uuid,zone_id text,water numeric)
    LANGUAGE sql AS 'SELECT id,warehouse_zone_id,65::numeric FROM public.kq_runs WHERE user_id=$1';
   CREATE FUNCTION kq_irrigation_nutrition_recent(uuid,timestamptz) RETURNS boolean LANGUAGE sql AS 'SELECT false';
   CREATE FUNCTION kq_irrigation_snapshot(uuid,jsonb,timestamptz) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{"zones":[]}''::jsonb';`);
  const clockSql=readFileSync(files+"20261205001600_kq_culture_play_windows.sql","utf8");
  for(const fn of ["kq_culture_event_window","rpc_kq_settle_culture_cycle"]){
   await db.exec(clockSql.match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+fn+"\\([\\s\\S]*?\\$\\$;"))![0]);
  }
  const born={...cycle,events:cycle.events.map((e,i)=>i===0?{...e,openedAt:e.opensAt,status:"available"}:e)};
  const apply=(account:string)=>db.query<{result:{state:{cultureCycle:typeof cycle}}|null}>(
   "SELECT rpc_kq_settle_culture_cycle($1,$2,$3,'open',0,$4,$5) result",[account,run(16),time(1),cycle.events[0].opensAt,{cultureCycle:born}]);
  expect((await apply(run(999))).rows[0].result).toBeNull();
  const actual=(await apply(owner)).rows[0].result;
  expect(actual?.state.cultureCycle.events[0].rootNitrogen).toMatchObject({availableBefore:18,taken:2,remaining:16});
  expect((await apply(owner)).rows[0].result).toBeNull();
  expect((await db.query("SELECT has_function_privilege('authenticated','public.kq_root_nitrogen_checkpoint()','execute') p")).rows[0]).toEqual({p:false});
  // The actual P/K checkpoint uses the authoritative P/K counter. Stub only
  // the existing decomposition projection so each elapsed release is controlled.
  await create(17,1);
  await create(18,1);
  await db.exec(`ALTER TABLE public.kq_living_beds ADD COLUMN mulch_code text, ADD COLUMN mulch_since timestamptz,
    ADD COLUMN mulch_reactive boolean NOT NULL DEFAULT false, ADD COLUMN fixture_p int NOT NULL DEFAULT 9, ADD COLUMN fixture_k int NOT NULL DEFAULT 12;
    CREATE TABLE public.kq_bed_habitat_history(user_id uuid,zone_id text,run_id uuid,since timestamptz,closed_at timestamptz,slot int);
    CREATE FUNCTION public.kq_game_elapsed_seconds(timestamptz,timestamptz,timestamptz) RETURNS numeric
     LANGUAGE sql AS 'SELECT extract(epoch FROM ($2-$1))';
    CREATE FUNCTION public.kq_bed_mulch_nutrients(public.kq_living_beds,timestamptz) RETURNS jsonb
     LANGUAGE sql AS 'SELECT jsonb_build_object(''returned'',jsonb_build_object(''p'',($1).fixture_p,''k'',($1).fixture_k))';`);
  await db.exec(readFileSync(files+"20261216203000_kq_root_phosphore_potassium.sql","utf8"));
  for(const id of [17,18])await db.query("UPDATE public.kq_runs SET state=jsonb_set(state,'{cultureCycle,rootPKVersion}','1') WHERE id=$1",[run(id)]);
  const pk=(id:number,stage:number)=>db.query<{x:KqRootPK|null}>("SELECT state#>$2 x FROM public.kq_runs WHERE id=$1",[run(id),["cultureCycle","events",String(stage),"rootPK"]]).then(r=>r.rows[0].x);
  await open(17,0);
  expect(await pk(17,0)).toMatchObject({p:{credited:0,observedReturn:9,remaining:2},k:{credited:0,observedReturn:12,remaining:4}});
  await open(17,1);
  expect(await pk(17,1)).toMatchObject({p:{taken:2,status:"short"},k:{taken:4}});
  await db.query("UPDATE public.kq_living_beds SET fixture_k=21 WHERE active_run=$1",[run(17)]);
  await open(17,2);
  expect(await pk(17,2)).toMatchObject({p:{status:"deficient",credited:0},k:{status:"covered",credited:9,remaining:3}});
  await db.query("UPDATE public.kq_living_beds SET fixture_p=14 WHERE active_run=$1",[run(17)]);
  await open(17,3);
  const last=await pk(17,3);
  expect(last).toMatchObject({p:{status:"recovering",credited:5,remaining:1},k:{status:"short",credited:0,taken:3}});
  const stressed=await pk(17,2);
  if(process.env.KQ_FOLIAGE_WITNESS)writeFileSync(process.env.KQ_FOLIAGE_WITNESS,JSON.stringify({stressed,recovered:last}));
  await open(17,3);
  expect(await pk(17,3)).toEqual(last);
  const verified=(await db.query<{cycle:unknown}>("SELECT state->'cultureCycle' cycle FROM kq_runs WHERE id=$1",[run(17)])).rows[0].cycle;
  expect(isKqCultureCycle(verified)).toBe(true);
  await open(18,0);
  await db.query("UPDATE public.kq_living_beds SET mulch_code='straw' WHERE active_run=$1",[run(18)]);
  await open(18,1);
  expect(await pk(18,1)).toBeNull(); // a later mulch change cannot rewrite the past
  await db.exec(readFileSync(files+"20261216205000_kq_root_magnesium_receipts.sql","utf8"));
  await create(19,1); await create(20,1); await create(21,1);
  for(const id of [19,20])await db.query("UPDATE public.kq_runs SET state=jsonb_set(state,'{cultureCycle,rootMgVersion}','1') WHERE id=$1",[run(id)]);
  const mg=(id:number,stage:number)=>db.query<{x:unknown}>("SELECT state#>$2 x FROM public.kq_runs WHERE id=$1",[run(id),["cultureCycle","events",String(stage),"rootMg"]]).then(r=>r.rows[0].x);
  const deliver=(id:number,at:string,kind="WAREHOUSE-NUTRITION-SUPPLEMENT")=>db.query(
   "UPDATE public.kq_runs SET warehouse_nutrition_at=$2,warehouse_nutrition_product=$3 WHERE id=$1",[run(id),at,kind]);
  for(const i of [0,1,2])await open(19,i);
  expect(await mg(19,0)).toMatchObject({credited:0,taken:1,remaining:1});
  expect(await mg(19,1)).toMatchObject({status:"short",taken:1,remaining:0});
  expect(await mg(19,2)).toMatchObject({status:"deficient",taken:0});
  const doseAt=cycle.events[3].opensAt;
  await deliver(19,doseAt);
  await deliver(19,doseAt);
  await deliver(19,doseAt,"WAREHOUSE-NUTRITION-BASE");
  await deliver(19,doseAt);
  await deliver(19,doseAt,"WAREHOUSE-NUTRITION-BASE"); // a different product cannot erase an earlier confirmed complement
  await deliver(21,doseAt); // a historic crop does not start a new ledger
  await open(19,3);
  const recovered=await mg(19,3);
  expect(recovered).toMatchObject({status:"recovering",credited:3,taken:2,remaining:1});
  await open(19,3);
  expect(await mg(19,3)).toEqual(recovered);
  expect((await db.query("SELECT count(*)::int n FROM public.kq_root_mg_deliveries")).rows[0]).toEqual({n:1});
  for(const i of [0,1,2])await open(20,i);
  await deliver(20,cycle.events[4].opensAt); // no credit before real delivery
  await open(20,3);
  expect(await mg(20,3)).toMatchObject({status:"deficient",credited:0,taken:0});
  const final=(await db.query<{cycle:unknown}>("SELECT state->'cultureCycle' cycle FROM kq_runs WHERE id=$1",[run(19)])).rows[0].cycle;
  expect(isKqCultureCycle(final)).toBe(true);
  expect((await db.query("SELECT has_table_privilege('authenticated','public.kq_root_mg_deliveries','SELECT') p")).rows[0]).toEqual({p:false});
  type Row={state:KqGameState;updatedAt:string};
  const get=async(id:number)=>(await db.query<Row>('SELECT state,updated_at AS "updatedAt" FROM public.kq_runs WHERE id=$1',[run(id)])).rows[0];
  const plantProfile=getKqBuddieCultivationProfile("HH2026-002",2);
  async function wholeCrop(id:number,reserve:number,options:{correct?:boolean;skip?:number;mulch?:boolean;legacyYield?:boolean}={}){
   const warehouse=createKqWarehouseStarter();
   const zone={...warehouse.zones[0],id:`z-${id}`,active:true};
   const starting=startKqGame(442,{varietyCode:"HH2026-002",cultivationProfile:plantProfile,
    warehouse:getKqWarehouseRunSnapshot({...warehouse,zones:[zone]},0,zone.id)});
   const seeded:KqGameState={...starting,farmObservationVersion:1,cultureCycle:{
    ...cycle,rootPKVersion:1,rootMgVersion:1,...(options.legacyYield?{}:{rootHarvestVersion:1 as const}),
   }};
   await create(id,reserve);
   await db.query("UPDATE public.kq_runs SET state=$2 WHERE id=$1",[run(id),seeded]);
   async function boundary(row:Row,now:number){
    const step=getKqCultureCycleBoundary(row.state,now);
    expect(step).not.toBeNull();
    const next=(await db.query<{r:Row|null}>("SELECT rpc_kq_settle_culture_cycle($1,$2,$3,$4,$5,$6,$7) r",
     [owner,run(id),row.updatedAt,step!.kind,step!.index,step!.at,step!.state])).rows[0].r;
    expect(next).not.toBeNull();
    return next!;
   }
   for(let i=0;i<5;i++){
    const at=cycle.events[i].opensAt;
    if(i===2&&options.mulch)await db.query("UPDATE public.kq_living_beds SET fixture_p=fixture_p+2 WHERE active_run=$1",[run(id)]);
    if(i===3&&options.correct){
     await deliver(id,new Date(Date.parse(at)-1).toISOString());
     await deliver(id,at,"WAREHOUSE-NUTRITION-BASE");
     await db.query("UPDATE public.kq_living_beds SET fixture_p=fixture_p+8,fixture_k=fixture_k+8 WHERE active_run=$1",[run(id)]);
    }
    const opened=await boundary(await get(id),Date.parse(at));
    expect(opened.state.stageIndex).toBe(i);
    expect(isKqCultureCycle(opened.state.cultureCycle)).toBe(true);
    if(i===options.skip){
     const expired=await boundary(opened,Date.parse(cycle.events[i].closesAt)+1);
     expect(expired.state.history.at(-1)?.expired).toBe(true);
    }else{
     const ready:KqGameState={...opened.state,phase:"rolled",dice:null};
     const observed=resolveKqStage(ready,undefined,{observation:assessFarmStage({vitality:90,waterPercent:65,appliedYieldLossPercent:0})});
     expect(observed.phase).toBe("resolved");
     const done=recordKqCultureCycleAction(ready,observed,"resolve",Date.parse(at)+1);
     await db.query("UPDATE public.kq_runs SET state=$2,updated_at=clock_timestamp() WHERE id=$1",[run(id),done]);
    }
   }
   const at=Date.parse(cycle.events[4].opensAt)+2;
   const harvest=(await get(id)).state;
   const drying=recordKqCultureCycleAction(harvest,advanceKqStage(harvest),"advance",at);
   expect(drying.stageIndex).toBe(5);
   expect(drying.cultureCycle?.harvestedAt).toBe(new Date(at).toISOString());
   const waiting:KqGameState={...drying,phase:"rolled",dice:null};
   const dried=resolveKqStage(waiting,undefined,{observation:assessFarmStage({vitality:90,waterPercent:null,appliedYieldLossPercent:0})});
   const finallyDried=advanceKqStage(dried);
   expect(finallyDried.phase).toBe("complete");
   expect(finallyDried.harvestGrams).toBe(getKqRunProjection(dried).harvestGrams);
   expect(getKqHarvestBreakdown(finallyDried).finalHarvestGrams).toBe(finallyDried.harvestGrams);
   expect(finallyDried.cultureCycle!.events[4].rootMg).toBeUndefined();
   return finallyDried;
  }
  const healthy=await wholeCrop(30,4,{mulch:true});
  const poor=await wholeCrop(31,1);
  const corrected=await wholeCrop(32,1,{correct:true});
  const absent=await wholeCrop(33,1,{skip:2});
  const legacyYield=await wholeCrop(34,1,{legacyYield:true});
  const readings=(s:KqGameState,i:number)=>{
   const e=s.cultureCycle!.events[i];
   return [e.rootNitrogen?.status,e.rootPK?.p.status,e.rootPK?.k.status,e.rootMg?.status];
  };
  expect(readings(healthy,3)).toEqual(["covered","covered","covered","covered"]);
  expect(readings(poor,3)).toEqual(["deficient","deficient","deficient","deficient"]);
  expect(readings(corrected,2)).toEqual(readings(poor,2));
  expect(readings(corrected,3)).toEqual(["recovering","recovering","covered","recovering"]);
  expect(readings(absent,2)).toEqual(readings(poor,2));
  expect(readings(absent,3)).toEqual(readings(poor,3));
  expect(absent.history[2].expired).toBe(true);
  expect(getKqHarvestBreakdown(healthy).nutritionLossPercent).toBeUndefined();
  expect(getKqHarvestBreakdown(poor).nutritionLossPercent).toBe(4);
  expect(getKqHarvestBreakdown(corrected).nutritionLossPercent).toBe(2);
  expect(getKqHarvestBreakdown(absent).nutritionLossPercent).toBe(4);
  expect(readings(legacyYield,3)).toEqual(readings(poor,3));
  expect(healthy.harvestGrams).toBe(legacyYield.harvestGrams);
  expect(poor.harvestGrams!).toBeLessThan(corrected.harvestGrams!);
  expect(corrected.harvestGrams!).toBeLessThan(healthy.harvestGrams!);
  if(process.env.KQ_NUTRITION_REHEARSAL==="1")console.log("KQ_CYCLE",JSON.stringify({
   healthy:[healthy.harvestGrams,readings(healthy,3)],poor:[poor.harvestGrams,readings(poor,3)],
   corrected:[corrected.harvestGrams,readings(corrected,3)],absent:[absent.harvestGrams,readings(absent,3)],
  }));



 }finally{await db.close();}
},25000);

it("débite le seul stock disponible, sans paiement hors habitat, ancien cycle ou état plus récent",async()=>{
 const db=new PGlite();
 try{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE TABLE kq_runs (id uuid PRIMARY KEY,user_id uuid,campaign_id uuid,state jsonb,warehouse_zone_id text,
    warehouse_water_at timestamptz,warehouse_nutrition_at timestamptz,warehouse_nutrition_product text,warehouse_nutrition_extra_minutes smallint NOT NULL DEFAULT 0);
   CREATE TABLE kq_living_beds(user_id uuid,zone_id text,active_run uuid,reserve int,mix jsonb,
    nitrogen_sealed bigint NOT NULL DEFAULT 0,nitrogen_floor smallint NOT NULL DEFAULT 0,nitrogen_absorbed bigint NOT NULL DEFAULT 0,
    nitrogen_tracking boolean NOT NULL DEFAULT true,nitrogen_last_saved boolean NOT NULL DEFAULT false,
    mulch_since timestamptz,mulch_pk_changed_at timestamptz,companion_state jsonb,mulch_reactive boolean NOT NULL DEFAULT false,
    CHECK(nitrogen_absorbed BETWEEN 0 AND nitrogen_sealed+nitrogen_floor));
   CREATE TABLE kq_bed_habitat_history(user_id uuid,zone_id text,run_id uuid,since timestamptz,closed_at timestamptz,slot int);
   CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql AS 'SELECT NULL::timestamptz';
   CREATE FUNCTION kq_game_elapsed_seconds(timestamptz,timestamptz,timestamptz) RETURNS numeric
    LANGUAGE sql AS 'SELECT extract(epoch FROM ($2-$1))';
   CREATE FUNCTION kq_bed_mulch_nutrients(public.kq_living_beds,timestamptz) RETURNS jsonb
    LANGUAGE sql AS 'SELECT ''{"layer":{"released":{"n":5}}}''::jsonb';`);
  const model=readFileSync(files+"20261210231500_kq_bed_habitat_history.sql","utf8");
  await db.exec(model.match(/CREATE FUNCTION public\.kq_bed_habitat_air\([\s\S]*?\$\$;/)![0]);
  const stock=readFileSync(files+"20261214150000_kq_bed_nitrogen.sql","utf8");
  await db.exec(stock.match(/CREATE FUNCTION public\.kq_bed_nitrogen\([\s\S]*?\$\$;/)![0]);
  await db.exec(readFileSync(files+"20261216201500_kq_root_nitrogen_checkpoint.sql","utf8"));
  for(const n of [20,21,22,23,24]){
   await db.query("INSERT INTO kq_runs VALUES($1,$2,NULL,$3,$4,$5,NULL,NULL,0)",[run(n),owner,{cultureCycle:cycle},`z-${n}`,time(1)]);
   await db.query("INSERT INTO kq_living_beds(user_id,zone_id,active_run,reserve,mix) VALUES($1,$2,$3,0,$4)",
    [owner,`z-${n}`,run(n),{profile:{air:62}}]);
  }
  async function open(n:number,i:number,water=65){
   const path=["cultureCycle","events",String(i)];
   const at=cycle.events[i].opensAt;
   const next={...cycle.events[i],status:"available",openedAt:at,irrigation:{runId:run(n),zoneId:`z-${n}`,waterPercent:water}};
   return (await db.query<{reading:unknown}>(`WITH guard AS MATERIALIZED(SELECT set_config('kq.culture_cycle_settling',$1::text,true))
      UPDATE kq_runs SET state=jsonb_set(state,$2,$3) FROM guard WHERE id=$1::uuid
      RETURNING state#>($2::text[]||ARRAY['rootNitrogen']) reading`,[run(n),path,next])).rows[0].reading;
  }
  const old=await open(24,0);
  await db.exec(readFileSync(files+"20261217104500_kq_root_soil_nitrogen.sql","utf8"));
  await db.query("UPDATE kq_living_beds SET mulch_pk_changed_at=$1 WHERE active_run=$2",[time(31),run(22)]);
  await db.query("UPDATE kq_living_beds SET companion_state=$1 WHERE active_run=$2",[{at:time(31)},run(23)]);
  const first=await open(20,0);
  expect(first).toMatchObject({surfaceTaken:2,taken:2,remaining:0,status:"covered"});
  expect(isKqRootNitrogen(first)).toBe(true);
  expect(await open(20,0)).toEqual(first);
  expect(await open(20,1)).toMatchObject({surfaceTaken:3,taken:3,remaining:0,status:"short"});
  expect(await open(20,2)).toMatchObject({surfaceTaken:0,taken:0,status:"deficient"});
  expect(await open(21,0,30)).toMatchObject({surfaceTaken:0,taken:0,status:"access-limited"});
  expect(await open(22,0)).toMatchObject({surfaceTaken:0,taken:0,status:"short"});
  expect(await open(23,0)).toMatchObject({surfaceTaken:0,taken:0,status:"short"});
  expect(await open(24,0)).toEqual(old);
  expect(await open(24,1)).not.toHaveProperty("surfaceTaken");
  const balances=await db.query("SELECT zone_id,nitrogen_floor,nitrogen_absorbed FROM kq_living_beds ORDER BY zone_id");
  expect(balances.rows).toEqual([20,21,22,23,24].map(n=>({zone_id:`z-${n}`,nitrogen_floor:n===20?5:0,nitrogen_absorbed:n===20?5:0})));
 }finally{await db.close();}
},60000);
