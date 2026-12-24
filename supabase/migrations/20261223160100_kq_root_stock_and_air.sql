BEGIN;
SET LOCAL lock_timeout='5s';

-- The summary also uses the dated gallery projection. Never borrow tunnels
-- from a later checkpoint when an old culture boundary is being caught up.
CREATE FUNCTION public.kq_root_habitat_at_v1(
 b public.kq_living_beds, r public.kq_runs, t timestamptz
) RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history;
BEGIN
 IF b.active_run IS DISTINCT FROM r.id THEN RETURN NULL; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history
 WHERE user_id=b.user_id AND zone_id=b.zone_id AND run_id=r.id AND closed_at IS NULL;
 IF NOT FOUND OR t<h.since OR public.kq_game_elapsed_seconds(h.since,t,public.rpc_kq_game_clock_cutover())<h.slot*21600::numeric
 THEN RETURN NULL; END IF;
 RETURN public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),t);
END $$;
REVOKE ALL ON FUNCTION public.kq_root_habitat_at_v1(public.kq_living_beds,public.kq_runs,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

-- Apply to the established functions, preserving their ownership, grants,
-- harvest guards and opt-in switches. Abort the transaction on any drift.
DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 -- The trusted RPC and its checkpoint trigger both cross this boundary.
 -- Clearing the deadline under lock makes a second invocation a no-op.
 -- kq_bed_resource_transition also fences this credit from earlier companion ticks.
 ('public.kq_seal_companion_mineral_boundary_v1(uuid,text,uuid,timestamptz)'::regprocedure,
  $s$ SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user$s$,
  $s$ UPDATE public.kq_living_beds
  SET reserve=least(4,reserve+feed_credit),feed_ready_at=NULL,revision=revision+1
  WHERE user_id=p_user AND zone_id=p_zone AND active_run=p_run
   AND feed_credit=2 AND feed_ready_at<=p_at AND p_at<=statement_timestamp();
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user$s$),
 -- If the previous reading predates this write, use the actual ledger.
 -- For several new stages in one old-style write use NEW's running balance.
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$available:=CASE WHEN i=0 OR bed.companion_mineral_at IS NOT NULL$s$,
  $s$available:=CASE WHEN i=0 OR OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootNitrogen'] IS NOT NULL$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$IF i>0 AND b.companion_mineral_at IS NOT NULL THEN$s$,
  $s$IF i>0 AND OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootPK'] IS NOT NULL THEN$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$IF i>0 AND uses_shared THEN$s$,
  $s$IF i>0 AND OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootMg'] IS NOT NULL THEN$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$sample jsonb; mix_air int;$s$,
  $s$sample jsonb; mix_air int; raw_air int; gallery_bonus int; exact_water numeric; habitat public.kq_bed_habitat_history;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$air:=public.kq_bed_habitat_air(mix_air,water);$s$,
  $s$-- Irrigation exposes rounded points. Use the same exact water as
   -- the habitat dial only if it still explains this recorded sample.
   exact_water:=public.kq_bed_habitat_water(OLD,anchor);
   IF round(exact_water)=water THEN water:=exact_water; END IF;
   raw_air:=public.kq_bed_habitat_air(mix_air,water);
   habitat:=public.kq_root_habitat_at_v1(bed,OLD,anchor);
   gallery_bonus:=CASE WHEN habitat.gallery_tracked THEN public.kq_bed_gallery_air(habitat,water)
    WHEN habitat.gallery_tracked=false THEN public.kq_bed_worm_air(bed,water,anchor)
    ELSE 0 END;
   air:=least(100,raw_air+gallery_bonus);$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$'surfaceTaken',soil_taken,'taken',uptake$s$,
  $s$'access',jsonb_build_object('water',water,'rawAir',raw_air,'galleryBonus',gallery_bonus,'air',air),
    'surfaceTaken',soil_taken,'taken',uptake$s$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_root_stock_and_air_drift: % / %',fn,needle;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $apply$;
COMMIT;
