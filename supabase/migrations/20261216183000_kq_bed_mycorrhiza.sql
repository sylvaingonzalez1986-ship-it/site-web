BEGIN;
SET LOCAL lock_timeout='5s';

-- One non-perishable order, one charge, no irrigation or generic treatment.
-- The commercial reference is Terralba 1122 variant 4102; game coefficients
-- below are fictional and do not imply a benefit on any real crop.
ALTER TABLE public.kq_warehouse_live_batches
 DROP CONSTRAINT kq_warehouse_live_batches_code_check,
 ADD CONSTRAINT kq_warehouse_live_batches_code_check CHECK(code IN
 ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS',
  'CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N',
  'CARE-COMPOST-TEA','CARE-ORGANIC-FEED','CARE-SEAWEED','CARE-SHADE','CARE-BLUE-TRAPS','CARE-TERRALBA-RI1'));
ALTER FUNCTION public.kq_supply_packs() RENAME TO kq_supply_packs_before_mycorrhiza;
CREATE FUNCTION public.kq_supply_packs()
RETURNS TABLE(code text,pack_price integer,charges integer) LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT * FROM public.kq_supply_packs_before_mycorrhiza()
 UNION ALL VALUES('CARE-TERRALBA-RI1',690,1)
$$;
ALTER FUNCTION public.kq_warehouse_preparation_catalog() RENAME TO kq_warehouse_preparation_catalog_before_mycorrhiza;
CREATE FUNCTION public.kq_warehouse_preparation_catalog()
RETURNS TABLE(code text,name text,kind text,price_cents integer,unit text) LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT * FROM public.kq_warehouse_preparation_catalog_before_mycorrhiza()
 UNION ALL VALUES('CARE-TERRALBA-RI1','Endomycorhizes Terralba · 1 g','consumable',690,'charge')
$$;

ALTER TABLE public.kq_bed_habitat_history ADD COLUMN mycorrhiza jsonb;

-- Use the same profile and release expression as kq_bed_mulch_release,
-- but consume the *current* habitat cursor. Calling kq_bed_mulch_release
-- inside a step would recursively project the very same habitat.
CREATE FUNCTION public.kq_bed_mycorrhiza_p(
 h public.kq_bed_habitat_history,b public.kq_living_beds,p_at timestamptz,p_cut timestamptz
) RETURNS integer LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((
  SELECT floor(x.p*power(greatest(0,(least(1,greatest(0,
    h.mulch_work*5400::numeric /
    nullif(public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,p_cut)*.80,0)
  ))-.10)/.90),x.shape))::int
  FROM public.kq_mulch_nutrient_profile(b.mulch_code) x
  WHERE b.mulch_reactive AND b.mulch_nutrient_tracked AND b.mulch_code IN ('leaves','straw','chips')
    AND b.mulch_since<p_at AND h.mulch_work_since=b.mulch_since AND h.mulch_work_code=b.mulch_code
 ),0)
$$;

CREATE FUNCTION public.kq_bed_mycorrhiza_step(
 h public.kq_bed_habitat_history,b public.kq_living_beds,r public.kq_runs,
 p_at timestamptz,p_air int,p_steps int,p_cut timestamptz
) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE s jsonb:=h.mycorrhiza; progress int; active boolean; p_now int; delta int:=0;
 budget bigint; watered int; layer int;
BEGIN
 IF s IS NULL OR p_at<=(s->>'appliedAt')::timestamptz THEN RETURN s; END IF;
 IF s->>'state'='ended' THEN RETURN s; END IF;
 IF r.state->>'cultureDead'='true' OR r.state->>'canceled'='true' THEN
  RETURN s||'{"state":"ended"}';
 END IF;
 progress:=(s->>'progress')::int;
 -- The main root occupies the upper layer while young, then the
 -- intermediate layer. It does not access a companion's separate pot.
 layer:=CASE WHEN r.state->>'stageIndex' IN ('0','1') THEN 0 ELSE 1 END;
 watered:=(h.pockets->'water'->>layer)::int;
 active:=p_steps=1 AND coalesce(watered BETWEEN 42 AND 88,false) AND p_air>=30;
 p_now:=public.kq_bed_mycorrhiza_p(h,b,p_at,p_cut);
 IF active AND progress>=4 AND b.mulch_since IS NOT NULL THEN
  delta:=greatest(0,p_now-CASE WHEN (s->>'sampledLayer')::timestamptz IS NOT DISTINCT FROM b.mulch_since
                            THEN (s->>'sampledP')::int ELSE 0 END);
 END IF;
 budget:=(s->>'eligibleP')::bigint+delta;
 progress:=CASE WHEN active THEN least(8,progress+1) ELSE greatest(0,progress-p_steps) END;
 RETURN s||jsonb_build_object('progress',progress,'eligibleP',budget,
  'sampledP',p_now,'sampledLayer',b.mulch_since,'mobilizedP',budget/2,
  'state',CASE WHEN NOT active THEN 'stalled' WHEN progress<4 THEN 'establishing' ELSE 'established' END);
END $$;

CREATE FUNCTION public.kq_bed_mycorrhiza_can_inoculate(b public.kq_living_beds)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(
  SELECT FROM public.kq_runs r JOIN public.kq_bed_habitat_history h
   ON h.run_id=r.id AND h.user_id=r.user_id AND h.zone_id=r.warehouse_zone_id
  WHERE r.user_id=b.user_id AND r.warehouse_zone_id=b.zone_id AND r.id=b.active_run
   AND r.campaign_id IS NULL AND r.status='active' AND r.state->>'rulesVersion'='3'
   AND r.state->>'stageIndex' IN ('1','2') AND r.state->>'cultureDead' IS DISTINCT FROM 'true'
   AND h.closed_at IS NULL AND h.mycorrhiza IS NULL
 )
$$;

DO $apply$
DECLARE fn regprocedure; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_warehouse_record_live_batch()'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$delayed_input boolean:=NEW.code IN ('CARE-IRON'$s$,$s$delayed_input boolean:=NEW.code IN ('CARE-TERRALBA-RI1','CARE-IRON'$s$))),
 ('public.kq_warehouse_check_live_debit()'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$IF OLD.code IN ('CARE-APHIDIUS'$s$,$s$IF OLD.code IN ('CARE-TERRALBA-RI1','CARE-APHIDIUS'$s$))),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;$s$,$p$
  IF h.mycorrhiza IS NOT NULL THEN h.mycorrhiza:=public.kq_bed_mycorrhiza_step(h,b,r,sample_at,air_index,1,cut); END IF;
  h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;$p$),
  jsonb_build_array($s$h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);h.slot:=terminal;$s$,$p$
  IF h.mycorrhiza IS NOT NULL THEN
   h.mycorrhiza:=public.kq_bed_mycorrhiza_step(h,b,r,
     public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut),0,terminal-i+1,cut);
  END IF;
  h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);h.slot:=terminal;$p$))),
 ('public.kq_bed_habitat_checkpoint()'::regprocedure,jsonb_build_array(
  jsonb_build_array('mycelium=h.mycelium,','mycelium=h.mycelium,mycorrhiza=h.mycorrhiza,'),
  jsonb_build_array('run_id=excluded.run_id,','run_id=excluded.run_id,mycorrhiza=NULL,'))),
 ('public.kq_bed_gallery_before_care()'::regprocedure,jsonb_build_array(
  jsonb_build_array('mycelium=h.mycelium','mycelium=h.mycelium,mycorrhiza=h.mycorrhiza'))),
 ('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array('mycelium=h.mycelium,','mycelium=h.mycelium,mycorrhiza=h.mycorrhiza,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$'mycelium',h.mycelium,$s$,$p$'mycelium',h.mycelium,
  'mycorrhiza',CASE WHEN h.closed_at IS NOT NULL AND h.mycorrhiza IS NOT NULL
                     THEN h.mycorrhiza||'{"state":"ended"}' ELSE h.mycorrhiza END,$p$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_mycorrhiza_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_mycorrhiza;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_mycorrhiza(p_user); b public.kq_living_beds;
 seen jsonb;
BEGIN
 FOR b IN SELECT * FROM public.kq_living_beds WHERE user_id=p_user LOOP
  IF NOT coalesce((base->'beds') ? b.zone_id,false) THEN CONTINUE; END IF;
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'mycorrhizaCanInoculate'],to_jsonb(public.kq_bed_mycorrhiza_can_inoculate(b)));
  seen:=base#>ARRAY['beds',b.zone_id,'colonies','habitat','mycorrhiza'];
  IF jsonb_typeof(seen)='object' THEN
   base:=jsonb_set(base,ARRAY['beds',b.zone_id,'mycorrhiza'],seen-'sampledP'-'sampledLayer'-'eligibleP');
  END IF;
 END LOOP;
 RETURN jsonb_set(base,'{mycorrhizaAvailable}','true'::jsonb);
END $$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_mycorrhiza;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE z text:=p_command->>'zoneId'; b public.kq_living_beds; r public.kq_runs;
 h public.kq_bed_habitat_history; original jsonb; dose int8multirange; at_time timestamptz; state jsonb;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-mycorrhiza-inoculate' THEN
  RETURN public.kq_medium_before_mycorrhiza(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
  OR p_command-ARRAY['action','zoneId','expectedRevision']<>'{}'::jsonb THEN
  RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_mycorrhiza(p_user_id,NULL,NULL);
 END IF;
 PERFORM 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
  WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area)) THEN
  RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) THEN
  RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT public.kq_bed_mycorrhiza_can_inoculate(b) THEN RAISE EXCEPTION 'kq_bed_mycorrhiza_roots'; END IF;
 SELECT * INTO r FROM public.kq_runs WHERE id=b.active_run AND user_id=p_user_id AND warehouse_zone_id=z FOR UPDATE;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE run_id=r.id AND user_id=p_user_id AND zone_id=z FOR UPDATE;
 at_time:=clock_timestamp();
 SELECT f.units INTO dose FROM public.kq_supply_free(p_user_id,at_time) f WHERE f.code='CARE-TERRALBA-RI1';
 dose:=dose-public.kq_warehouse_incoming_live_units(p_user_id,'CARE-TERRALBA-RI1',at_time);
 IF public.kq_supply_count(dose)<1 THEN RAISE EXCEPTION 'kq_bed_mycorrhiza_stock'; END IF;
 dose:=public.kq_supply_first(dose,1);
 state:=jsonb_build_object('runId',r.id,'appliedAt',at_time,'state','inoculated','progress',0,
    'eligibleP',0,'sampledP',0,'sampledLayer',NULL,'mobilizedP',0);
 UPDATE public.kq_warehouse_input_stock SET quantity=quantity-1,remaining_units=remaining_units-dose
 WHERE user_id=p_user_id AND code='CARE-TERRALBA-RI1' AND quantity>0 AND remaining_units @> dose;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_mycorrhiza_stock'; END IF;
 UPDATE public.kq_bed_habitat_history SET mycorrhiza=state WHERE user_id=p_user_id AND zone_id=z AND run_id=r.id;
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_mycorrhiza(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_supply_packs_before_mycorrhiza(), public.kq_supply_packs(),
 public.kq_warehouse_preparation_catalog_before_mycorrhiza(), public.kq_warehouse_preparation_catalog(),
 public.kq_bed_mycorrhiza_p(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,timestamptz),
 public.kq_bed_mycorrhiza_step(public.kq_bed_habitat_history,public.kq_living_beds,public.kq_runs,timestamptz,int,int,timestamptz),
 public.kq_bed_mycorrhiza_can_inoculate(public.kq_living_beds),public.kq_living_bed_snapshot_before_mycorrhiza(uuid),
 public.kq_living_bed_snapshot(uuid),public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
