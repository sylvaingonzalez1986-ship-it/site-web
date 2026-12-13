BEGIN;
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN worm_life jsonb;

CREATE FUNCTION public.kq_bed_worm_life_sample(
 h public.kq_bed_habitat_history,b public.kq_living_beds,
 p_water int,p_cover boolean,p_terminal int,p_from int,p_dry boolean,p_cut timestamptz
) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 life jsonb:=coalesce(h.worm_life,'{}');
 guilds text[]:=ARRAY['epigeic','endogeic','anecic'];
 starts timestamptz[]:=ARRAY[CASE WHEN b.worms THEN b.worm_galleries_since END,
                           b.worm_endogeic_since,b.worm_anecic_since];
 at_time timestamptz:=public.kq_game_elapsed_deadline(h.since,p_terminal*21600::numeric,p_cut);
 i int; start_slot int; available_food boolean; state jsonb;
BEGIN
 IF b.worm_guild_since IS NULL THEN RETURN h.worm_life; END IF;
 available_food:=NOT p_dry AND coalesce(p_cover,false)
   AND b.mulch_code IN ('residues','leaves','straw','chips')
   AND CASE WHEN b.mulch_reactive THEN
     CASE WHEN h.mulch_work_since IS DISTINCT FROM b.mulch_since THEN true
     ELSE h.mulch_work*5400::numeric<public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,p_cut)*.80 END
   ELSE at_time<coalesce(b.mulch_breakdown_until,b.mulch_until) END;
 FOR i IN 1..3 LOOP
  IF starts[i] IS NULL OR starts[i]>=at_time THEN CONTINUE; END IF;
  start_slot:=CASE WHEN starts[i]<h.since THEN 1 ELSE
   floor(public.kq_game_elapsed_seconds(h.since,starts[i],p_cut)/21600)::int+1 END;
  state:=public.kq_worm_life_step(life->guilds[i],guilds[i],
    coalesce((h.pockets->'water'->>(i-1))::int,p_water),coalesce(available_food,false),
    greatest(0,p_terminal-greatest(p_from,start_slot)+1),p_dry);
  life:=jsonb_set(life,ARRAY[guilds[i]],state);
 END LOOP;
 RETURN life;
END $$;

CREATE FUNCTION public.kq_bed_worm_has_adult(life jsonb,guild text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN life->guild IS NULL THEN true ELSE EXISTS(
  SELECT FROM jsonb_array_elements(life->guild->'animals') a
  WHERE a->>'stage'='adult' AND (a->>'health')::int>=30) END
$$;

CREATE FUNCTION public.kq_bed_worm_life_layers(pockets jsonb,life jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH layers AS (
  SELECT key, jsonb_agg(n ORDER BY i) counts
  FROM jsonb_each(life), LATERAL (
   SELECT i,(SELECT count(*) FROM jsonb_array_elements(value->'animals') a WHERE (a->>'layer')::int=i) n
   FROM generate_series(0,2) i
  ) grouped GROUP BY key
 )
 SELECT CASE WHEN NOT EXISTS(SELECT FROM layers) THEN pockets ELSE
  pockets||jsonb_build_object('wormLayers',coalesce(pockets->'wormLayers','{}')||
   (SELECT jsonb_object_agg(key,counts) FROM layers),
   'worms',ARRAY(
    SELECT (SELECT coalesce(sum((counts->>i)::int),0) FROM layers)
    FROM generate_series(0,2) i ORDER BY i)) END
$$;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,'||chr(10), $s$
   h.worm_life:=public.kq_bed_worm_life_sample(h,b,round(water)::int,false,terminal,i,true,cut);
   h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,
$s$),
  jsonb_build_array('h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);', $s$
   h.pockets:=public.kq_bed_worm_life_layers(h.pockets,h.worm_life);
   h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);$s$),
  jsonb_build_array('IF b.worm_guild_since<sample_at THEN h:=public.kq_bed_guild_galleries', $s$
   h.worm_life:=public.kq_bed_worm_life_sample(h,b,round(water)::int,covered,i,i,false,cut);
   IF b.worm_guild_since<sample_at THEN h:=public.kq_bed_guild_galleries$s$),
  jsonb_build_array('AND b.worm_galleries_since<sample_at AND b.worm_points>0', $s$
    AND b.worm_galleries_since<sample_at AND b.worm_points>0
    AND public.kq_bed_worm_has_adult(h.worm_life,'epigeic')$s$),
  jsonb_build_array('sample_at,false);h.water_last:=', 'sample_at,false);h.pockets:=public.kq_bed_worm_life_layers(h.pockets,h.worm_life);h.water_last:='))),
 ('public.kq_bed_guild_galleries(public.kq_bed_habitat_history,public.kq_living_beds,numeric,boolean,timestamptz,boolean)',jsonb_build_array(
  jsonb_build_array('b.worm_galleries_since<p_at AND p_cover THEN', $s$b.worm_galleries_since<p_at AND p_cover AND public.kq_bed_worm_has_adult(h.worm_life,'epigeic') THEN$s$),
  jsonb_build_array('b.worm_endogeic_since<p_at AND layer_mid', $s$b.worm_endogeic_since<p_at AND public.kq_bed_worm_has_adult(h.worm_life,'endogeic') AND layer_mid$s$),
  jsonb_build_array('b.worm_anecic_since<p_at AND p_cover', $s$b.worm_anecic_since<p_at AND public.kq_bed_worm_has_adult(h.worm_life,'anecic') AND p_cover$s$))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('pockets=h.pockets,','pockets=h.pockets,worm_life=h.worm_life,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('pockets=h.pockets','pockets=h.pockets,worm_life=h.worm_life'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'pockets',h.pockets,$s$,$s$'pockets',h.pockets,'wormLife',h.worm_life,$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_worm_life_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION
 public.kq_bed_worm_life_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,boolean,int,int,boolean,timestamptz),
 public.kq_bed_worm_has_adult(jsonb,text), public.kq_bed_worm_life_layers(jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
