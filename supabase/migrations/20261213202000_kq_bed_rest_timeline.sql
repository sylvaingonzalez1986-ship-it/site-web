BEGIN;
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN rest_slot int NOT NULL DEFAULT 0 CHECK(rest_slot>=0);

-- Evolve the same bed with no crop or irrigation running. Start at the last
-- actual reading and keep a separate cursor: never extend the harvested run.
CREATE FUNCTION public.kq_bed_rest_project(h public.kq_bed_habitat_history,b public.kq_living_beds,p_at timestamptz)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 cut timestamptz:=public.rpc_kq_game_clock_cutover();
 target int; i int; water int; sample_at timestamptz; covered_now boolean;
 air_index int; decay_days int; sample_h public.kq_bed_habitat_history;
 structure int:=coalesce((b.mix#>>'{profile,air}')::int,50);
BEGIN
 IF h.closed_at IS NULL OR h.worm_life IS NULL OR h.water_last IS NULL OR p_at<h.closed_at THEN RETURN h; END IF;
 target:=floor(public.kq_game_elapsed_seconds(h.closed_at,p_at,cut)/21600);
 IF target<=h.rest_slot THEN RETURN h; END IF;
 water:=h.water_last;
 FOR i IN h.rest_slot+1..target LOOP
  sample_at:=public.kq_game_elapsed_deadline(h.closed_at,i*21600::numeric,cut);
  covered_now:=public.kq_bed_mulch_covered(b,sample_at);
  -- Game index only; exposed soil loses three points per slot and cover one.
  water:=greatest(0,water-CASE WHEN covered_now THEN 1 ELSE 3 END);
  sample_h:=h;
  sample_h.since:=h.closed_at;
  IF water=0 THEN
   -- Zero is absorbing without an intervention. No biology or cover change
   -- can award activity here; fold the entire terminal drought exactly.
   decay_days:=target/4-(i-1)/4;
   h.gallery_top:=greatest(0,h.gallery_top-decay_days);
   h.gallery_mid:=greatest(0,h.gallery_mid-decay_days);
   h.gallery_deep:=greatest(0,h.gallery_deep-decay_days);
   h.worm_life:=public.kq_bed_worm_life_sample(sample_h,b,0,false,target,i,true,cut);
   h.pockets:=public.kq_bed_worm_life_layers(public.kq_bed_pockets_sample(h,b,0,
    public.kq_game_elapsed_deadline(h.closed_at,target*21600::numeric,cut),true),h.worm_life);
   h.water_last:=0;h.air_last:=public.kq_bed_habitat_air(structure,0);
   h.rest_slot:=target;h.pressure:='dry';
   RETURN h;
  END IF;
  h.worm_life:=public.kq_bed_worm_life_sample(sample_h,b,water,covered_now,i,i,water<42,cut);
  h:=public.kq_bed_guild_galleries(h,b,water,covered_now,sample_at,i%4=0);
  air_index:=least(100,public.kq_bed_habitat_air(structure,water)+public.kq_bed_gallery_air(h,water));
  IF b.mulch_reactive AND b.mulch_code IN ('residues','leaves','straw','chips')
    AND sample_at>b.mulch_since AND water>=42 THEN
   IF h.mulch_work_since IS DISTINCT FROM b.mulch_since OR h.mulch_work_code IS DISTINCT FROM b.mulch_code THEN
    h.mulch_work_since:=b.mulch_since;h.mulch_work_code:=b.mulch_code;h.mulch_work:=0;
   END IF;
   h.mulch_work:=least(1000000,h.mulch_work+CASE WHEN water>=90 OR air_index<30 THEN 1
    ELSE 4+(CASE WHEN public.kq_bed_worm_has_adult(h.worm_life,'epigeic') AND h.worm_life ? 'epigeic' THEN 1 ELSE 0 END) END);
  END IF;
  h.pockets:=public.kq_bed_worm_life_layers(public.kq_bed_pockets_sample(h,b,water,sample_at,water<42),h.worm_life);
  h.water_last:=water;h.air_last:=air_index;h.rest_slot:=i;
  h.pressure:=CASE WHEN water<42 THEN 'dry' WHEN air_index<30 THEN 'air' ELSE 'none' END;
 END LOOP;
 RETURN h;
END $$;

CREATE FUNCTION public.kq_bed_rest_checkpoint(b public.kq_living_beds,p_at timestamptz)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history%rowtype; previous_slot int;
BEGIN
 SELECT * INTO h FROM public.kq_bed_habitat_history
 WHERE user_id=b.user_id AND zone_id=b.zone_id AND closed_at IS NOT NULL AND worm_life IS NOT NULL
 FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 previous_slot:=h.rest_slot;
 h:=public.kq_bed_rest_project(h,b,p_at);
 IF h.rest_slot=previous_slot THEN RETURN; END IF;
 UPDATE public.kq_bed_habitat_history SET rest_slot=h.rest_slot,water_last=h.water_last,air_last=h.air_last,
  pressure=h.pressure,gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,
  pockets=h.pockets,worm_life=h.worm_life,mulch_work_since=h.mulch_work_since,mulch_work_code=h.mulch_work_code,mulch_work=h.mulch_work
 WHERE user_id=b.user_id AND zone_id=b.zone_id AND closed_at IS NOT NULL;
END $$;

CREATE FUNCTION public.kq_bed_rest_before_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 -- No checkpoint for observation or cosmetic edits. Previous conditions
 -- apply until this action; the upcoming crop takes over the same soil.
 IF (OLD.active_run,OLD.care_due,OLD.covered,OLD.mix,OLD.mulch_code,OLD.mulch_since,OLD.mulch_until,
     OLD.worm_galleries_since,OLD.worm_endogeic_since,OLD.worm_anecic_since,OLD.woodlouse_points,OLD.spring_points)
  IS DISTINCT FROM
    (NEW.active_run,NEW.care_due,NEW.covered,NEW.mix,NEW.mulch_code,NEW.mulch_since,NEW.mulch_until,
     NEW.worm_galleries_since,NEW.worm_endogeic_since,NEW.worm_anecic_since,NEW.woodlouse_points,NEW.spring_points)
 THEN PERFORM public.kq_bed_rest_checkpoint(OLD,clock_timestamp()); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zzzz_kq_bed_rest_before_change BEFORE UPDATE ON public.kq_living_beds
FOR EACH ROW EXECUTE FUNCTION public.kq_bed_rest_before_change();

DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('water_now:=h.water_last; air_now:=h.air_last;',
    'h:=public.kq_bed_rest_project(h,b,p_at);water_now:=h.water_last;air_now:=h.air_last;'),
  jsonb_build_array($s$'samples',h.slot,$s$,$s$'samples',h.slot,'restSamples',CASE WHEN h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN h.rest_slot END,$s$))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('since=excluded.since,slot=0,','since=excluded.since,slot=0,rest_slot=0,'))),
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$IF p_command ? 'guild' AND NOT b.care_due THEN$s$,$s$IF p_command ? 'guild' AND NOT b.care_due THEN
     PERFORM public.kq_bed_rest_checkpoint(b,now_at);$s$))),
 ('public.kq_bed_reactive_mulch_fraction(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array(' IF h.mulch_work_since IS DISTINCT FROM b.mulch_since', ' IF h.closed_at IS NOT NULL THEN h:=public.kq_bed_rest_project(h,b,p_at); END IF;'||chr(10)||' IF h.mulch_work_since IS DISTINCT FROM b.mulch_since')))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_rest_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz),
 public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz), public.kq_bed_rest_before_change()
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
