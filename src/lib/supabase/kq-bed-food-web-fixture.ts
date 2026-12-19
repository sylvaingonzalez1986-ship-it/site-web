import type {PGlite} from "@electric-sql/pglite";
import {expect} from "vitest";
import {isKqBedFoodWeb,type KqBedFoodWeb} from "../kq-bed-food-web";

export async function exerciseFoodWeb(db:PGlite) {
 const {rows}=await db.query<{scenario:string;web:KqBedFoodWeb;health:number}>(`
 WITH seed AS (
  SELECT jsonb_populate_record(h,jsonb_build_object('food_web',NULL,'water_last',62,'mycelium',ARRAY[8,0,0],
   'worm_life',NULL,'arthropod_life',NULL,'mycorrhiza',NULL,'pockets','{"water":[62,62,62]}'::jsonb)) h,
   jsonb_populate_record(b,jsonb_build_object('springtails',true,'woodlouse_points',0,
   'mulch_since',NULL,'topdress_since',NULL,'companion_state',NULL,'worm_galleries_since',NULL,
   'worm_anecic_since',NULL,'worm_endogeic_since',NULL)) b,r,h.since t
  FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id
  JOIN kq_living_beds b ON b.user_id=h.user_id AND b.zone_id=h.zone_id WHERE h.closed_at IS NULL LIMIT 1
 ), cases AS (
  SELECT scenario,h,r,t,jsonb_populate_record(b,CASE scenario
   WHEN 'deposit' THEN jsonb_build_object('topdress_code','garden-greens','topdress_since',t-interval '1 hour','topdress_until',t+interval '1 day')
   WHEN 'late' THEN jsonb_build_object('topdress_code','garden-greens','topdress_since',t-interval '2 days',
    'topdress_until',t-interval '1 hour','topdress_reactive',true,'topdress_count',1)
   WHEN 'cover' THEN jsonb_build_object('mulch_code','garden-greens','mulch_since',t-interval '1 hour','mulch_until',t+interval '1 day')
   WHEN 'litter' THEN jsonb_build_object('companion_state',jsonb_build_object('fresh',15,'processed',400,'at',t))
   ELSE '{}'::jsonb END) b FROM seed CROSS JOIN unnest(ARRAY['cover','deposit','litter','bare','late']) scenario
 ), projected AS MATERIALIZED (
  SELECT scenario,kq_bed_food_settle(kq_bed_arthropods_advance(kq_bed_feed(h,b,t,false,1),b,t,1,false),h,r,t,60,1) v FROM cases
 )
 SELECT scenario,(v).food_web web,((v).arthropod_life#>>'{springtails,animals,0,health}')::int health FROM projected`);
 expect(rows).toHaveLength(5);
 const by=(s:string)=>rows.find(row=>row.scenario===s)!;
 for(const {web} of rows)expect(isKqBedFoodWeb(web)).toBe(true);
 expect(by("late").web.inputs).toBe(by("deposit").web.inputs);
 expect(by("deposit").web.inputs).toBe(by("cover").web.inputs);
 expect(by("deposit").web.fungi).toEqual(by("cover").web.fungi);
 expect(by("litter").web.inputs-by("bare").web.inputs).toBe(30);
 for(const scenario of ["cover","deposit","litter","late"]){
  const {web,health}=by(scenario);
  expect(health).toBeGreaterThan(by("bare").health);
  expect(web.bacteria).toEqual([1,0,0]);
  expect(web.bacterialRespiration).toEqual([1,0,0]);
  expect(web.grazed).toBe(2);
  expect(web.feeding?.fungi[0]).toBe(7);
  expect(web.feeding?.groups.springtails).toBe(true);
  expect(web.feeding?.groups.epigeic).toBeUndefined();
  expect(web.feeding?.recycled).toBe(0);
  expect(web.feeding?.grazed).toBe(2);
  expect(web.feeding?.returned).toBe(web.droppings);
  expect(web.droppings).toBeGreaterThan(0);
  expect(web.fungi[0]).toBe(9); // 8 + 3 - 2
 }
 const result=await db.query<{direct:KqBedFoodWeb;split:KqBedFoodWeb;wet:KqBedFoodWeb;dead:KqBedFoodWeb}>(`
 WITH seed AS (
  SELECT jsonb_populate_record(h,jsonb_build_object('slot',0,'food_web',NULL,'water_last',62,'mycelium',ARRAY[8,0,0],
   'worm_life',NULL,'arthropod_life',jsonb_build_object('springtails',kq_bed_arthropod_step(NULL,'springtails',ARRAY[62,62,62],true,1,false)),
   'mycorrhiza',jsonb_build_object('appliedAt',h.since,'progress',0,'state','inoculated'),
   'pockets','{"water":[62,62,62]}'::jsonb)) h,
   jsonb_populate_record(r,jsonb_build_object('warehouse_water_at',kq_game_elapsed_deadline(h.since,21600*4,rpc_kq_game_clock_cutover()),'warehouse_water_percent',62,
    'state',jsonb_build_object('stageIndex',2))) r,
   kq_game_elapsed_deadline(h.since,21600*4,rpc_kq_game_clock_cutover()) mid,
   kq_game_elapsed_deadline(h.since,21600*160,rpc_kq_game_clock_cutover()) finish
  FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id
  WHERE h.closed_at IS NULL AND h.slot=0 AND r.warehouse_olla_end IS NULL
   AND EXISTS(SELECT FROM kq_living_beds b WHERE b.active_run=r.id AND b.mulch_code IS NULL AND b.companion_state IS NULL) LIMIT 1
 ), first AS MATERIALIZED (
  SELECT *,kq_bed_habitat_project(h,r,70,mid) m FROM seed
 )
 SELECT (kq_bed_habitat_project(h,r,70,finish)).food_web direct,
  (kq_bed_habitat_project(m,r,70,finish)).food_web split,(m).food_web wet,
  (kq_bed_habitat_project(h,jsonb_populate_record(r,'{"state":{"cultureDead":true}}'),70,mid)).food_web dead FROM first`);
 const {direct,split,wet,dead}=result.rows[0];
 for(const v of [direct,split,wet,dead])expect(isKqBedFoodWeb(v)).toBe(true);
 expect(direct).toEqual(split);
 expect(direct.deaths).toBeGreaterThanOrEqual(2);
 expect(direct.residues).toBeGreaterThan(0);
 expect(wet.feeding?.recycled).toBeGreaterThan(0);
 expect(wet.bacteria).toHaveLength(3);
 expect(wet.host).toBe(3);
 expect(wet.symbiosis).toBe(4);
 expect(wet.accessP).toBe(1);
 expect(dead.accessP).toBe(0);
 expect(dead.symbiosis).toBe(0);
 const rest=await db.query<{direct:KqBedFoodWeb;split:KqBedFoodWeb;next:KqBedFoodWeb}>(`
 WITH seed AS (
  SELECT jsonb_populate_record(h,jsonb_build_object('closed_at',h.since,'rest_slot',0,'rest_anchor_at',h.since,
   'rest_anchor_slot',0,'food_web',NULL,'water_last',64,'mycelium',NULL,
   'worm_life',NULL,'arthropod_life',NULL,'mycorrhiza',NULL,'pockets','{"water":[64,64,64]}'::jsonb)) h,
   jsonb_populate_record(b,jsonb_build_object('springtails',false,'woodlouse_points',0,
   'mulch_since',NULL,'topdress_since',NULL,'companion_state',jsonb_build_object('at',h.since,'fresh',0,'processed',400,
    'litterVersion',2,'plants',jsonb_build_array(jsonb_build_object('species','basil','container','bed','stage','senescent',
    'age',64,'biomass',32,'roots',12,'plantedAt',h.since-interval '2 days'))),
    'worm_galleries_since',NULL,'worm_anecic_since',NULL,'worm_endogeic_since',NULL)) b,r,
   kq_game_elapsed_deadline(h.since,21600*2,rpc_kq_game_clock_cutover()) mid,
   kq_game_elapsed_deadline(h.since,21600*4,rpc_kq_game_clock_cutover()) finish
  FROM kq_bed_habitat_history h JOIN kq_runs r ON r.id=h.run_id
  JOIN kq_living_beds b ON b.active_run=h.run_id WHERE h.closed_at IS NULL AND b.companion_state IS NULL LIMIT 1
 ), projected AS MATERIALIZED (
  SELECT *,kq_bed_rest_project(h,b,finish) d,kq_bed_rest_project(kq_bed_rest_project(h,b,mid),b,finish) s FROM seed
 ), restart AS (
  SELECT *,jsonb_populate_record(d,jsonb_build_object('closed_at',NULL,'run_id','00000000-0000-4000-8000-000000000033')) n FROM projected
 )
 SELECT (d).food_web direct,(s).food_web split,
  (kq_bed_food_settle(kq_bed_feed(n,b,finish,true,1),n,jsonb_populate_record(r,jsonb_build_object('id',(n).run_id)),finish,0,1)).food_web next
 FROM restart`);
 const rested=rest.rows[0];
 expect(rested.direct).toEqual(rested.split);
 expect(rested.direct.inputs).toBe(121+6*4*2); // six days of companion senescence
 expect(rested.next.bacterialRespiration).toEqual([0,0,0]);
 expect(rested.next.bacteria).toEqual(rested.direct.bacteria?.map(v=>Math.max(0,v-1)));
 expect(rested.next.inputs).toBe(rested.direct.inputs);
 expect(rested.next.soil).toBe(rested.direct.soil);
 expect(isKqBedFoodWeb(rested.next)).toBe(true);
 // Read the public shape, including its legacy snapshot wrappers.
 const owner=(await db.query<{user_id:string;zone_id:string;run_id:string}>(`
  SELECT h.user_id,h.zone_id,h.run_id FROM kq_bed_habitat_history h
  JOIN kq_living_beds b ON b.active_run=h.run_id
  WHERE h.slot=0 AND b.mulch_code IS NULL AND b.companion_state IS NULL LIMIT 1`)).rows[0];
 const previous=(await db.query<{t:string}>("select at_time::text t from fixture_storage_clock")).rows[0].t;
 try {
  await db.query(`UPDATE fixture_storage_clock SET at_time=(SELECT kq_game_elapsed_deadline(since,21601,rpc_kq_game_clock_cutover())
   FROM kq_bed_habitat_history WHERE run_id=$1)`,[owner.run_id]);
  const {rows:[{web}]}=await db.query<{web:unknown}>(`select rpc_kq_medium($1,null,null)#>ARRAY[
   'livingSoil','beds',$2,'colonies','habitat','foodWeb'] web`,[owner.user_id,owner.zone_id]);
  expect(isKqBedFoodWeb(web)).toBe(true);
  expect(web).not.toHaveProperty("companion");
  // Exercise all boundary writes in a rolled-back subtransaction. The legacy
  // row stays untouched for the remaining integration scenarios.
  await db.query("SELECT set_config('kq.food_test',$1,false)",[owner.run_id]);
  await db.exec(`DO $verify$
   DECLARE h kq_bed_habitat_history; b kq_living_beds; r kq_runs; sample_at timestamptz;
    rid uuid:=current_setting('kq.food_test')::uuid; prior jsonb; invalid jsonb; j jsonb;
    seed kq_bed_habitat_history; batch kq_bed_habitat_history; one kq_bed_habitat_history; at_step timestamptz;
   BEGIN
    SELECT * INTO h FROM kq_bed_habitat_history WHERE run_id=rid;
    SELECT * INTO b FROM kq_living_beds WHERE active_run=rid;
    SELECT * INTO r FROM kq_runs WHERE id=rid;
    h.food_web:=NULL; h.worm_life:=NULL; h.arthropod_life:=NULL;
    h.pockets:='{"water":[62,62,62]}';
    h.mycorrhiza:=jsonb_build_object('appliedAt',h.since,'progress',6,'state','established');
    sample_at:=kq_game_elapsed_deadline(h.since,21601,rpc_kq_game_clock_cutover());
    prior:=(kq_bed_food_settle(kq_bed_feed(h,b,sample_at,false,1),h,r,sample_at,60,1)).food_web;
    IF (prior->>'symbiosis')::int<>7 OR (prior->>'accessP')::int<>0 THEN RAISE EXCEPTION 'legacy inoculum'; END IF;
    UPDATE kq_bed_habitat_history SET food_web=prior,worm_life=NULL,
     arthropod_life=jsonb_build_object('springtails',kq_bed_arthropod_step(NULL,'springtails',ARRAY[62,62,62],true,1,false))
     WHERE run_id=rid RETURNING food_web INTO j;
    IF (j->>'inputs')::int<>(prior->>'inputs')::int+2 THEN RAISE EXCEPTION 'release'; END IF;
    UPDATE kq_bed_habitat_history SET arthropod_life=NULL WHERE run_id=rid RETURNING food_web INTO j;
    IF (j->>'exports')::int<>2 OR (j->>'deaths')::int<>0 THEN RAISE EXCEPTION 'removal'; END IF;
    UPDATE kq_bed_habitat_history SET closed_at=sample_at WHERE run_id=rid RETURNING food_web INTO j;
    IF NOT kq_bed_food_valid(j) OR (j->>'host')::int<>0 OR (j->>'symbiosis')::int<>0 THEN RAISE EXCEPTION 'close'; END IF;
    -- The same dry interval must produce the same ledger even when batched.
    seed:=h; seed.mycorrhiza:=NULL; seed.mycelium:=ARRAY[0,0,0]::smallint[];
    seed.pockets:='{"water":[37,37,37]}';
    seed.food_web:=prior||jsonb_build_object('organic',10,'soil',0,'dormant',0,'fauna',0,
      'residues',0,'respired',0,'exports',0,'symbiosis',0,'accessP',0,'host',0,'inputs',18,
      'bacteria',ARRAY[5,3,0],'bacterialRespiration',ARRAY[2,1,0],'fungi',ARRAY[0,0,0]);
    IF NOT kq_bed_food_valid(seed.food_web) OR kq_bed_food_valid(seed.food_web-'bacterialRespiration')
      OR kq_bed_food_valid(seed.food_web||'{"bacterialRespiration":[2,1,1]}'::jsonb)
      OR kq_bed_food_valid(seed.food_web||'{"bacterialRespiration":[2,2,0]}'::jsonb)
      THEN RAISE EXCEPTION 'inconsistent bacterial respiration'; END IF;
    batch:=kq_bed_food_settle(kq_bed_feed(seed,b,sample_at,true,5),seed,r,sample_at,0,5);
    one:=seed;
    FOR i IN 0..4 LOOP
     at_step:=kq_game_elapsed_deadline(sample_at,i*21600::numeric,rpc_kq_game_clock_cutover());
     one:=kq_bed_food_settle(kq_bed_feed(one,b,at_step,true,1),one,r,at_step,0,1);
    END LOOP;
    IF batch.food_web IS DISTINCT FROM one.food_web THEN RAISE EXCEPTION 'dry interval drift % / %',batch.food_web,one.food_web; END IF;
    seed.pockets:='{"water":[37,38,37]}';
    one:=kq_bed_feed(seed,b,sample_at,false,1);
    IF one.food_web->'bacterialRespiration' IS DISTINCT FROM '[0,1,0]'::jsonb THEN
     RAISE EXCEPTION 'neighbouring dry layer reactivated'; END IF;
    invalid:=jsonb_set(j,'{inputs}','0');
    BEGIN
     UPDATE kq_bed_habitat_history SET food_web=invalid WHERE run_id=rid;
     RAISE EXCEPTION 'corrupt ledger accepted';
    EXCEPTION WHEN check_violation THEN
     IF SQLERRM NOT LIKE '%kq_bed_food_conservation%' THEN RAISE; END IF;
    END;
    h.food_web:=invalid;
    BEGIN
     PERFORM kq_bed_feed(h,b,sample_at,false,1);
     RAISE EXCEPTION 'corrupt projection accepted';
    EXCEPTION WHEN raise_exception THEN
     IF SQLERRM<>'kq_bed_food_conservation' THEN RAISE; END IF;
    END;
    RAISE SQLSTATE 'KQ901';
   EXCEPTION WHEN SQLSTATE 'KQ901' THEN NULL;
   END $verify$`);
  await db.exec("RESET kq.food_test");
 } finally {
  await db.query("update fixture_storage_clock set at_time=$1",[previous]);
 }
}
