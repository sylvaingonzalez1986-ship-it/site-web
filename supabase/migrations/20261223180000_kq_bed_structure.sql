BEGIN;
SET LOCAL lock_timeout='5s';

-- Only new work can support a tunnel. Existing saves stay on their original
-- schedule through harvest and rest. A new sowing starts their empty counters.
-- Per-layer game points, independent of worm populations and mineral stocks.
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN IF NOT EXISTS gallery_support integer[]
 CHECK (gallery_support IS NULL OR (array_dims(gallery_support)='[1:3]'
   AND cardinality(gallery_support)=3 AND array_position(gallery_support,NULL) IS NULL
   AND 0<=ALL(gallery_support) AND 18>=ALL(gallery_support)));
ALTER TABLE public.kq_bed_habitat_history ALTER COLUMN gallery_support SET DEFAULT ARRAY[0,0,0];

-- No new tunnels here. Each lost point spends one saved unit, even on bare
-- soil. Under suitable cover at most two out of three losses are delayed.
-- The original moisture thresholds and the gallery air formula are unchanged.
CREATE OR REPLACE FUNCTION public.kq_bed_structure_decay(
 support integer[], top_points integer, mid_points integer, deep_points integer, days integer)
RETURNS integer[] LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT ARRAY[least(top_points,greatest(0,support[1]-days)),
              least(mid_points,greatest(0,support[2]-days)),
              least(deep_points,greatest(0,support[3]-days))]
$$;
REVOKE ALL ON FUNCTION public.kq_bed_structure_decay(integer[],integer,integer,integer,integer)
 FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN VALUES
 ('public.kq_bed_habitat_checkpoint()'::regprocedure,
  'root_exposure=excluded.root_exposure,run_id=excluded.run_id,',
  'root_exposure=excluded.root_exposure,gallery_support=coalesce(previous.gallery_support,ARRAY[0,0,0]),run_id=excluded.run_id,'),
 ('public.kq_bed_guild_galleries(public.kq_bed_habitat_history,public.kq_living_beds,numeric,boolean,timestamptz,boolean)'::regprocedure,
  'top_work boolean:=false;',
  $s$before_work int[]:=ARRAY[h.gallery_top,h.gallery_mid,h.gallery_deep];
 after_work int[]; j int;
 top_work boolean:=false;$s$),
 ('public.kq_bed_guild_galleries(public.kq_bed_habitat_history,public.kq_living_beds,numeric,boolean,timestamptz,boolean)'::regprocedure,
  ' RETURN h;',
  $s$ IF h.gallery_tracked AND h.gallery_support IS NOT NULL THEN
  after_work:=ARRAY[h.gallery_top,h.gallery_mid,h.gallery_deep];
  FOR j IN 1..3 LOOP
   IF after_work[j]>before_work[j] AND p_cover AND p_water>=42 AND p_water<90 THEN
    -- Count only a measured, positive increment. At the 24 point cap
    -- maintenance is not construction and cannot replenish support.
    h.gallery_support[j]:=least(18,h.gallery_support[j]+after_work[j]-before_work[j]);
   ELSIF after_work[j]<before_work[j] THEN
    IF p_cover AND p_water>=42 AND p_water<90 AND h.gallery_support[j]%3 IN (0,2)
     AND h.gallery_support[j]>0 THEN
     after_work[j]:=before_work[j];
    END IF;
    h.gallery_support[j]:=greatest(0,h.gallery_support[j]-1);
   END IF;
  END LOOP;
  h.gallery_top:=after_work[1];h.gallery_mid:=after_work[2];h.gallery_deep:=after_work[3];
 END IF;
 RETURN h;$s$),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,integer,timestamptz)'::regprocedure,
  'h.gallery_deep:=greatest(0,h.gallery_deep-collapsed_days);',
  $s$h.gallery_deep:=greatest(0,h.gallery_deep-collapsed_days);
    h.gallery_support:=public.kq_bed_structure_decay(h.gallery_support,h.gallery_top,h.gallery_mid,h.gallery_deep,collapsed_days);$s$),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,integer,timestamptz)'::regprocedure,
  'h.gallery_deep:=greatest(0,h.gallery_deep-1);',
  $s$h.gallery_deep:=greatest(0,h.gallery_deep-1);
    h.gallery_support:=public.kq_bed_structure_decay(h.gallery_support,h.gallery_top,h.gallery_mid,h.gallery_deep,1);$s$),
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)'::regprocedure,
  'h.gallery_deep:=greatest(0,h.gallery_deep-decay_days);',
  $s$h.gallery_deep:=greatest(0,h.gallery_deep-decay_days);
   h.gallery_support:=public.kq_bed_structure_decay(h.gallery_support,h.gallery_top,h.gallery_mid,h.gallery_deep,decay_days);$s$)
 LOOP
  def:=pg_get_functiondef(fn);
  IF position(replacement IN def)>0 THEN CONTINUE; END IF;
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_structure_projection_drift: % / %',fn,needle;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;

 -- Sow, water, rest, care and movement must persist the same projected
 -- balance as the three gallery counters, including during offline catch-up.
 needle:='gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,';
 replacement:='gallery_support=h.gallery_support,'||needle;
 FOREACH fn IN ARRAY ARRAY[
  'public.kq_bed_habitat_checkpoint()'::regprocedure,
  'public.kq_bed_gallery_before_care()'::regprocedure,
  'public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)'::regprocedure,
  'public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb)'::regprocedure,
  'public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure
 ] LOOP
  def:=pg_get_functiondef(fn);
  IF position(replacement IN def)>0 THEN CONTINUE; END IF;
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_structure_checkpoint_drift: %',fn;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $apply$;
COMMIT;
