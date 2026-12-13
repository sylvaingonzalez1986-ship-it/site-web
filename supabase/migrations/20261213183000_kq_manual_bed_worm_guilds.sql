BEGIN;
-- Three ecological play styles, not proportional counts of real specimens.
-- An existing compost colony does not turn into three kinds for free.
ALTER TABLE public.kq_living_beds
 ADD COLUMN worm_guild_since timestamptz,
 ADD COLUMN worm_endogeic_since timestamptz,
 ADD COLUMN worm_anecic_since timestamptz;

CREATE FUNCTION public.kq_bed_worm_guild_snapshot(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object(
 'epigeic', b.worms AND b.worm_galleries_since IS NOT NULL AND b.worm_galleries_since<=p_at,
 'endogeic', coalesce(b.worm_endogeic_since<=p_at,false),
 'anecic', coalesce(b.worm_anecic_since<=p_at,false))
$$;

CREATE FUNCTION public.kq_bed_guild_galleries(h public.kq_bed_habitat_history,
 b public.kq_living_beds,p_water numeric,p_cover boolean,p_at timestamptz,p_day_edge boolean)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 top_work boolean:=false; mid_work boolean:=false; deep_work boolean:=false;
 layer_mid int:=coalesce((h.pockets->'water'->>1)::int,round(p_water));
 layer_deep int:=coalesce((h.pockets->'water'->>2)::int,round(p_water));
BEGIN
 IF p_water>=42 AND p_water<90 THEN
  -- Compost worms disturb the surface. Soil dwellers work the middle
  -- without needing a leaf layer; deep connectors need both a covered
  -- surface and a refuge in the lower layer.
  IF b.worms AND b.worm_points>0 AND b.worm_galleries_since<p_at AND p_cover THEN
   h.gallery_top:=least(24,h.gallery_top+1);top_work:=true;
  END IF;
  IF b.worm_endogeic_since<p_at AND layer_mid BETWEEN 40 AND 88 THEN
   h.gallery_mid:=least(24,h.gallery_mid+2);mid_work:=true;
  END IF;
  IF b.worm_anecic_since<p_at AND p_cover AND layer_deep BETWEEN 42 AND 88 THEN
   IF h.gallery_top>=6 THEN
    h.gallery_deep:=least(24,h.gallery_deep+2);deep_work:=true;
    h.gallery_mid:=least(24,h.gallery_mid+1);mid_work:=true;
   END IF;
   h.gallery_top:=least(24,h.gallery_top+2);top_work:=true;
  END IF;
 END IF;
 IF p_day_edge THEN
  IF NOT top_work THEN h.gallery_top:=greatest(0,h.gallery_top-1);END IF;
  IF NOT mid_work THEN h.gallery_mid:=greatest(0,h.gallery_mid-1);END IF;
  IF NOT deep_work THEN h.gallery_deep:=greatest(0,h.gallery_deep-1);END IF;
 END IF;
 RETURN h;
END $$;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$IF b.care_due OR b.worms$s$,$sql$IF p_command ? 'guild' AND coalesce(p_command->>'guild','') NOT IN ('epigeic','endogeic','anecic')
     THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
    IF b.care_due OR (CASE coalesce(p_command->>'guild','epigeic')
     WHEN 'endogeic' THEN b.worm_endogeic_since IS NOT NULL
     WHEN 'anecic' THEN b.worm_anecic_since IS NOT NULL
     ELSE b.worms END)$sql$),
  jsonb_build_array($s$'Vers de compost : prix de jeu');$s$,$sql$CASE p_command->>'guild'
       WHEN 'endogeic' THEN 'Vers endogés : prix de jeu'
       WHEN 'anecic' THEN 'Vers anéciques : prix de jeu'
       ELSE 'Vers de compost : prix de jeu' END);$sql$),
  jsonb_build_array('b.worms:=true; b.worm_galleries_since:=now_at;', $sql$
    IF p_command ? 'guild' THEN b.worm_guild_since:=coalesce(b.worm_guild_since,now_at); END IF;
    CASE p_command->>'guild'
     WHEN 'endogeic' THEN b.worm_endogeic_since:=now_at;
     WHEN 'anecic' THEN b.worm_anecic_since:=now_at;
     ELSE b.worms:=true;b.worm_galleries_since:=now_at;
    END CASE;$sql$),
  jsonb_build_array('worm_galleries_since=b.worm_galleries_since,residue_units=',
   'worm_galleries_since=b.worm_galleries_since,worm_guild_since=b.worm_guild_since,worm_endogeic_since=b.worm_endogeic_since,worm_anecic_since=b.worm_anecic_since,residue_units='))),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('IF b.worms AND b.worm_points>0 AND b.worm_galleries_since<sample_at', $sql$
   IF b.worm_guild_since<sample_at THEN h:=public.kq_bed_guild_galleries(h,b,water,covered,sample_at,i%4=0);
   ELSIF b.worms AND b.worm_points>0 AND b.worm_galleries_since<sample_at$sql$),
  jsonb_build_array('ELSE 4 END);', $sql$ELSE 4 END
     + CASE WHEN b.worm_guild_since<sample_at AND b.worm_galleries_since<sample_at AND b.worm_points>0
                    AND water>=42 AND water<90 AND air_index>=30
              THEN 1 ELSE 0 END);$sql$))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('OLD.springtails,OLD.residue_units)','OLD.springtails,OLD.residue_units,OLD.worm_guild_since,OLD.worm_endogeic_since,OLD.worm_anecic_since)'),
  jsonb_build_array('NEW.springtails,NEW.residue_units)','NEW.springtails,NEW.residue_units,NEW.worm_guild_since,NEW.worm_endogeic_since,NEW.worm_anecic_since)'))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('SELECT c.state||','SELECT c.state||jsonb_build_object(''wormGuilds'',public.kq_bed_worm_guild_snapshot(b,p_at))||'))),
 ('public.kq_bed_pockets_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,timestamptz,boolean)',jsonb_build_array(
  jsonb_build_array($s$food int:=0; duration numeric; elapsed numeric;$s$,
   $s$food int:=0; duration numeric; elapsed numeric; pocket jsonb; w int[];
     epi int; endo int; ane int; surface_count int; middle_count int; deep_count int;$s$),
  jsonb_build_array('RETURN public.kq_bed_pockets_step(h.pockets,p_water,food,',
   'pocket:=public.kq_bed_pockets_step(h.pockets,p_water,food,'),
  jsonb_build_array('ARRAY[h.gallery_top::int,h.gallery_mid::int],p_dry_tail);', $sql$
   CASE WHEN b.worm_guild_since<p_at THEN ARRAY[least(h.gallery_top,h.gallery_mid)::int,h.gallery_deep::int]
        ELSE ARRAY[h.gallery_top::int,h.gallery_mid::int] END,p_dry_tail);
 IF b.worm_guild_since IS NULL OR b.worm_guild_since>=p_at THEN RETURN pocket; END IF;
 w:=ARRAY[(pocket->'water'->>0)::int,(pocket->'water'->>1)::int,(pocket->'water'->>2)::int];
 epi:=CASE WHEN b.worms AND b.worm_galleries_since<p_at THEN (colony#>>'{worms,points}')::int ELSE 0 END;
 endo:=CASE WHEN b.worm_endogeic_since<p_at THEN 3 ELSE 0 END;
 ane:=CASE WHEN b.worm_anecic_since<p_at THEN 3 ELSE 0 END;
 surface_count:=CASE WHEN w[1] BETWEEN 42 AND 89 THEN epi ELSE 0 END;
 deep_count:=CASE WHEN w[2] NOT BETWEEN 40 AND 88 THEN endo ELSE 0 END;
 middle_count:=epi-surface_count+endo-deep_count;
 RETURN pocket||jsonb_build_object(
  'worms',ARRAY[surface_count,middle_count,deep_count+ane],
  'wormLayers',jsonb_build_object('epigeic',ARRAY[surface_count,epi-surface_count,0],
   'endogeic',ARRAY[0,endo-deep_count,deep_count],'anecic',ARRAY[0,0,ane]));
  $sql$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_worm_guild_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_worm_guild_snapshot(public.kq_living_beds,timestamptz),
 public.kq_bed_guild_galleries(public.kq_bed_habitat_history,public.kq_living_beds,numeric,boolean,timestamptz,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
