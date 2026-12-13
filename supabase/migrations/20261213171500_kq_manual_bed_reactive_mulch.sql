BEGIN;
-- New organic layers only, no retroactive nutrients or change to old stock.
ALTER TABLE public.kq_living_beds ADD COLUMN mulch_reactive boolean NOT NULL DEFAULT false;
ALTER TABLE public.kq_bed_habitat_history
 ADD COLUMN mulch_work_since timestamptz,
 ADD COLUMN mulch_work_code text,
 ADD COLUMN mulch_work int NOT NULL DEFAULT 0 CHECK(mulch_work BETWEEN 0 AND 1000000);

-- Return the ongoing work, not the age of the cover. Four points represent
-- one favorable sample (6 game hours); five represent an active decomposer
-- colony. Wet or poorly aerated beds get one point; a dry bed gets none.
-- These are rules of the game, not an agronomic model.
CREATE FUNCTION public.kq_bed_reactive_mulch_fraction(b public.kq_living_beds,p_at timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history%rowtype; r public.kq_runs%rowtype;
 cut timestamptz:=public.rpc_kq_game_clock_cutover(); budget numeric;
BEGIN
 IF NOT b.mulch_reactive THEN
  RETURN least(1,greatest(0,public.kq_game_elapsed_seconds(b.mulch_since,p_at,cut)/
   nullif(public.kq_game_elapsed_seconds(b.mulch_since,coalesce(b.mulch_breakdown_until,b.mulch_until),cut),0)));
 END IF;
 IF b.mulch_since IS NULL OR b.mulch_until IS NULL OR b.mulch_since>=p_at THEN RETURN 0; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
 IF NOT FOUND THEN RETURN 0; END IF;
 IF h.closed_at IS NULL THEN
  IF b.active_run IS DISTINCT FROM h.run_id THEN RETURN 0; END IF;
  SELECT * INTO r FROM public.kq_runs WHERE id=h.run_id AND user_id=b.user_id AND warehouse_zone_id=b.zone_id
    AND campaign_id IS NULL AND status='active';
  IF FOUND THEN h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),p_at); END IF;
 END IF;
 IF h.mulch_work_since IS DISTINCT FROM b.mulch_since OR h.mulch_work_code IS DISTINCT FROM b.mulch_code THEN RETURN 0; END IF;
 budget:=public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,cut)*.80;
 RETURN CASE WHEN budget>0 THEN least(1,h.mulch_work*5400::numeric/budget) ELSE 0 END;
END $$;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('FOR i IN h.slot+1..terminal LOOP', $sql$
 IF b.mulch_reactive AND (h.mulch_work_since IS DISTINCT FROM b.mulch_since OR h.mulch_work_code IS DISTINCT FROM b.mulch_code) THEN
  h.mulch_work_since:=b.mulch_since;h.mulch_work_code:=b.mulch_code;h.mulch_work:=0;
 END IF;
 FOR i IN h.slot+1..terminal LOOP$sql$),
  jsonb_build_array('IF h.flower_tracked AND water>=42', $sql$
  IF b.mulch_reactive AND b.mulch_code IN ('residues','leaves','straw','chips') AND sample_at>b.mulch_since AND water>=42 THEN
   h.mulch_work:=least(1000000,h.mulch_work+
    CASE WHEN water>=90 OR air_index<30 THEN 1
     WHEN (public.kq_bed_woodlouse_state(b,public.kq_bed_colony_day(sample_at))->>'status')='steady' THEN 5
     ELSE 4 END);
  END IF;
  IF h.flower_tracked AND water>=42$sql$))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,',
   'SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,mulch_work_since=h.mulch_work_since,mulch_work_code=h.mulch_work_code,mulch_work=h.mulch_work,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('OLD.covered,OLD.mix)','OLD.covered,OLD.mix,OLD.woodlouse_points)'),
  jsonb_build_array('NEW.covered,NEW.mix)','NEW.covered,NEW.mix,NEW.woodlouse_points)'),
  jsonb_build_array('gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep',
   'gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,mulch_work_since=h.mulch_work_since,mulch_work_code=h.mulch_work_code,mulch_work=h.mulch_work'))),
 ('public.kq_bed_mulch_release(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$least(1,greatest(0,
    public.kq_game_elapsed_seconds(b.mulch_since,p_at,c.cutover)/
    nullif(public.kq_game_elapsed_seconds(b.mulch_since,coalesce(b.mulch_breakdown_until,b.mulch_until),c.cutover),0)
  )) AS t$s$,'public.kq_bed_reactive_mulch_fraction(b,p_at) AS t'),
  jsonb_build_array($s$'decomposedPercent',r.pct,$s$,$s$'decomposedPercent',r.pct,'reactive',b.mulch_reactive,$s$))),
 ('public.kq_bed_mulch_nutrient_checkpoint()',jsonb_build_array(
  jsonb_build_array(
   $s$NEW.mulch_nutrient_tracked:=coalesce(NEW.mulch_code IN ('residues','leaves','straw','chips'),false);$s$,
   $s$NEW.mulch_nutrient_tracked:=coalesce(NEW.mulch_code IN ('residues','leaves','straw','chips'),false);
 NEW.mulch_reactive:=NEW.mulch_nutrient_tracked;$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_reactive_mulch_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

CREATE OR REPLACE FUNCTION public.kq_bed_mulch_matter(b public.kq_living_beds,p_at timestamptz) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT least(4,b.mulch_matter+coalesce((SELECT least(m.matter,greatest(0,floor(
   CASE WHEN b.mulch_reactive THEN m.matter*power(public.kq_bed_reactive_mulch_fraction(b,p_at),x.shape)
   ELSE m.matter*extract(epoch FROM p_at-b.mulch_since)/
       extract(epoch FROM coalesce(b.mulch_breakdown_until,b.mulch_until)-b.mulch_since) END
   )::int))
   FROM public.kq_bed_mulch_options() m
   LEFT JOIN public.kq_mulch_nutrient_profile(b.mulch_code) x ON true
   WHERE m.code=b.mulch_code),0))
$$;

REVOKE ALL ON FUNCTION public.kq_bed_reactive_mulch_fraction(public.kq_living_beds,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
