BEGIN;
ALTER TABLE public.kq_bed_habitat_history
 ADD COLUMN gallery_tracked boolean NOT NULL DEFAULT false,
 ADD COLUMN gallery_top smallint NOT NULL DEFAULT 0 CHECK (gallery_top BETWEEN 0 AND 24),
 ADD COLUMN gallery_mid smallint NOT NULL DEFAULT 0 CHECK (gallery_mid BETWEEN 0 AND 24),
 ADD COLUMN gallery_deep smallint NOT NULL DEFAULT 0 CHECK (gallery_deep BETWEEN 0 AND 24);
-- Existing cycles stay on the original gallery calculation. A new cycle starts
-- tracking, and after the first tracked cycle its galleries stay in the same bed.
ALTER TABLE public.kq_bed_habitat_history ALTER COLUMN gallery_tracked SET DEFAULT true;

CREATE FUNCTION public.kq_bed_gallery_air(h public.kq_bed_habitat_history,p_water numeric)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_water>=42 AND p_water<90 THEN (h.gallery_top+h.gallery_mid+h.gallery_deep)/12 ELSE 0 END
$$;

CREATE OR REPLACE FUNCTION public.kq_bed_habitat_project(h public.kq_bed_habitat_history,r public.kq_runs,p_structure int,p_until timestamptz)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE cut timestamptz:=public.rpc_kq_game_clock_cutover(); terminal int; i int; sample_at timestamptz;
 water numeric; air_index int; b public.kq_living_beds%rowtype; worm_air int; collapsed_days int; covered boolean;
BEGIN
 IF h.run_id IS DISTINCT FROM r.id OR h.closed_at IS NOT NULL OR p_until<h.since THEN RETURN h; END IF;
 terminal:=floor(public.kq_game_elapsed_seconds(h.since,p_until,cut)/21600);
 IF terminal<=h.slot THEN RETURN h; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=h.user_id AND zone_id=h.zone_id;
 FOR i IN h.slot+1..terminal LOOP
  sample_at:=public.kq_game_elapsed_deadline(h.since,i*21600::numeric,cut);
  water:=public.kq_bed_habitat_water(r,sample_at);
  -- After the last injection or Olla fill the native curve only decreases.
  -- This dry tail cannot earn growing points. Fold it exactly, rather than
  -- skipping the first part of the interval when a player returns late.
  IF water<42 AND sample_at>=greatest(coalesce(r.warehouse_water_at,r.started_at),r.warehouse_olla_end) THEN
   IF h.gallery_tracked THEN
    collapsed_days:=terminal/4-(i-1)/4;
    h.gallery_top:=greatest(0,h.gallery_top-collapsed_days);
    h.gallery_mid:=greatest(0,h.gallery_mid-collapsed_days);
    h.gallery_deep:=greatest(0,h.gallery_deep-collapsed_days);
   END IF;
   h.dry:=least(4,h.dry+(terminal-i+1));h.air:=0;h.balanced:=0;
   IF h.dry=4 THEN h.pressure:='dry'; END IF;
   water:=public.kq_bed_habitat_water(r,public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut));
   h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);h.slot:=terminal;
   RETURN h;
  END IF;
  covered:=public.kq_bed_mulch_covered(b,sample_at);
  worm_air:=coalesce(public.kq_bed_worm_air(b,water,sample_at),0);
  IF h.gallery_tracked THEN
   -- All numbers are game coefficients. Shallow galleries appear first;
   -- deeper galleries grow only after usable corridors exist above them.
   IF b.worms AND b.worm_points>0 AND b.worm_galleries_since<sample_at
     AND water>=42 AND water<90 AND coalesce(covered,false) THEN
    IF h.gallery_mid>=8 THEN h.gallery_deep:=least(24,h.gallery_deep+1); END IF;
    IF h.gallery_top>=6 THEN h.gallery_mid:=least(24,h.gallery_mid+2); END IF;
    h.gallery_top:=least(24,h.gallery_top+3);
   ELSIF i%4=0 THEN
    h.gallery_top:=greatest(0,h.gallery_top-1);
    h.gallery_mid:=greatest(0,h.gallery_mid-1);
    h.gallery_deep:=greatest(0,h.gallery_deep-1);
   END IF;
   worm_air:=public.kq_bed_gallery_air(h,water);
  END IF;
  air_index:=least(100,public.kq_bed_habitat_air(p_structure,water)+worm_air);
  IF h.flower_tracked AND water>=42 AND water<90 AND air_index>=30
     AND covered AND b.mulch_since<=sample_at THEN
   h.flower_fit:=h.flower_fit+1;
   IF worm_air>0 THEN h.flower_active:=h.flower_active+1; END IF;
  END IF;
  h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;
  IF water<42 THEN
   h.dry:=least(4,h.dry+1);h.air:=0;h.balanced:=0;
   IF h.dry=4 THEN h.pressure:='dry'; END IF;
  ELSIF air_index<30 THEN
   h.air:=least(4,h.air+1);h.dry:=0;h.balanced:=0;
   IF h.air=4 THEN h.pressure:='air'; END IF;
  ELSE
   h.balanced:=least(2,h.balanced+1);h.air:=0;h.dry:=0;
   IF h.balanced=2 THEN h.pressure:='none'; END IF;
  END IF;
 END LOOP;
 RETURN h;
END $$;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('balanced=0,flower_tracked=true,','balanced=0,gallery_tracked=true,flower_tracked=true,'),
  jsonb_build_array('SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,',
   'SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('worm_air:=public.kq_bed_worm_air(b,water_now,p_at);',
    'worm_air:=CASE WHEN h.gallery_tracked THEN public.kq_bed_gallery_air(h,water_now) ELSE public.kq_bed_worm_air(b,water_now,p_at) END;'),
  jsonb_build_array($s$'wormAirBonus',worm_air,$s$,
    $s$'wormAirBonus',worm_air,'galleries',CASE WHEN h.gallery_tracked THEN jsonb_build_object('top',h.gallery_top,'mid',h.gallery_mid,'deep',h.gallery_deep) END,$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_gallery_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

CREATE FUNCTION public.kq_bed_gallery_before_care() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history%rowtype; r public.kq_runs%rowtype;
BEGIN
 IF OLD.active_run IS NULL OR NEW.active_run IS DISTINCT FROM OLD.active_run OR
    (OLD.worms,OLD.worm_points,OLD.worm_galleries_since,OLD.mulch_code,OLD.mulch_since,OLD.mulch_until,OLD.covered,OLD.mix)
      IS NOT DISTINCT FROM
    (NEW.worms,NEW.worm_points,NEW.worm_galleries_since,NEW.mulch_code,NEW.mulch_since,NEW.mulch_until,NEW.covered,NEW.mix)
 THEN RETURN NEW; END IF;
 SELECT * INTO r FROM public.kq_runs WHERE id=OLD.active_run AND user_id=OLD.user_id;
 IF NOT FOUND OR r.status<>'active' THEN RETURN NEW; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=OLD.user_id AND zone_id=OLD.zone_id
  AND run_id=r.id AND closed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 -- A BEFORE trigger sees the old living bed, so adding food or removing
 -- fauna today cannot erase or award activity in the interval before the act.
 h:=public.kq_bed_habitat_project(h,r,coalesce((OLD.mix#>>'{profile,air}')::int,50),clock_timestamp());
 UPDATE public.kq_bed_habitat_history SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,pressure=h.pressure,
   water_last=h.water_last,air_last=h.air_last,flower_fit=h.flower_fit,flower_active=h.flower_active,
   gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep
 WHERE user_id=OLD.user_id AND zone_id=OLD.zone_id AND run_id=r.id;
 RETURN NEW;
END $$;
CREATE TRIGGER zzzz_kq_bed_gallery_before_care BEFORE UPDATE ON public.kq_living_beds
FOR EACH ROW EXECUTE FUNCTION public.kq_bed_gallery_before_care();
REVOKE ALL ON FUNCTION public.kq_bed_gallery_before_care(),public.kq_bed_gallery_air(public.kq_bed_habitat_history,numeric)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
