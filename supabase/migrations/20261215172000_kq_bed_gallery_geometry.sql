BEGIN;

-- Same ecological step and balance. No scan/backfill of legacy rows: known
-- indices become inherited contours at the next projection or checkpoint.
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN gallery_segments jsonb
 CHECK (gallery_segments IS NULL OR (jsonb_typeof(gallery_segments)='array' AND jsonb_array_length(gallery_segments)<=24));

CREATE FUNCTION public.kq_bed_sync_gallery(h public.kq_bed_habitat_history, p_inherited boolean)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE prior jsonb; segments jsonb:='[]'; level int; n int; amt int; ident text; old jsonb; guild text;
 x0 numeric; y0 numeric; x1 numeric; y1 numeric; base_x numeric; actor int; frac numeric;
BEGIN
 IF NOT h.gallery_tracked OR (p_inherited AND h.gallery_segments IS NOT NULL) THEN RETURN h; END IF;
 SELECT jsonb_object_agg(s->>'id',s) INTO prior FROM jsonb_array_elements(coalesce(h.gallery_segments,'[]')) s;
 base_x:=0.18+(abs(hashtextextended(h.user_id::text||':'||h.zone_id,0)%130)::numeric/1000);
 FOR level IN 0..2 LOOP
  FOR n IN 0..7 LOOP
   ident:=level::text||'-'||n::text;
   amt:=greatest(0,least(3,(ARRAY[h.gallery_top,h.gallery_mid,h.gallery_deep])[level+1]-3*n));
   old:=prior->ident;
   frac:=round(amt::numeric/3,6);
   IF old IS NOT NULL THEN
    segments:=segments||jsonb_build_array(old||jsonb_build_object('open',frac,'progress',greatest((old->>'progress')::numeric,frac)));
   ELSIF amt>0 THEN
    guild:=(ARRAY['epigeic','endogeic','anecic'])[level+1];
    actor:=NULL;
    IF NOT p_inherited THEN
     -- Assign a representative worker only in its observed layer. The
     -- delayed drawing is not a historical observation of the exact actor.
     SELECT (a->>'id')::int INTO actor FROM jsonb_array_elements(h.worm_life->guild->'animals') a
      WHERE a->>'stage'='adult' AND (a->>'health')::int>=30 AND (a->>'layer')::int=level
      ORDER BY (a->>'id')::int LIMIT 1;
    END IF;
    IF level=0 THEN
     x0:=base_x+0.07*n; x1:=x0+0.07; y0:=0.10+0.038*mod(n,2); y1:=0.10+0.038*mod(n+1,2);
    ELSIF level=1 THEN
     x0:=base_x+0.07*n; x1:=base_x+0.07*(n+1); y0:=CASE WHEN n=0 THEN 0.10 ELSE 0.38+0.032*mod(n,2) END; y1:=0.38+0.032*mod(n+1,2);
    ELSE
     x0:=CASE WHEN n=0 THEN base_x+0.07 ELSE base_x+0.04+0.09*mod(n,2) END; x1:=base_x+0.04+0.09*mod(n+1,2);
     y0:=CASE WHEN n=0 THEN 0.412 ELSE 0.64+0.036*n END; y1:=0.64+0.036*(n+1);
    END IF;
    segments:=segments||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id',ident,'x1',x0,'y1',y0,'x2',x1,'y2',y1,'progress',frac,'open',frac,'guild',guild,'inherited',p_inherited,'actorId',actor)));
   END IF;
  END LOOP;
 END LOOP;
 h.gallery_segments:=segments;
 RETURN h;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_sync_gallery(public.kq_bed_habitat_history,boolean) FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('IF terminal<=h.slot THEN RETURN h; END IF;',
    'h:=public.kq_bed_sync_gallery(h,true); IF terminal<=h.slot THEN RETURN h; END IF;'),
  jsonb_build_array('air_index:=least(100,public.kq_bed_habitat_air(p_structure,water)+worm_air);',
    'h:=public.kq_bed_sync_gallery(h,false); air_index:=least(100,public.kq_bed_habitat_air(p_structure,water)+worm_air);'),
  jsonb_build_array('h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);',
    'h:=public.kq_bed_sync_gallery(h,false); h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);'))),
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('IF target<=h.rest_slot THEN RETURN h; END IF;',
    'h:=public.kq_bed_sync_gallery(h,true); IF target<=h.rest_slot THEN RETURN h; END IF;'),
  jsonb_build_array('h:=public.kq_bed_guild_galleries(h,b,water,covered_now,sample_at,i%4=0);',
    'h:=public.kq_bed_guild_galleries(h,b,water,covered_now,sample_at,i%4=0); h:=public.kq_bed_sync_gallery(h,false);'),
  jsonb_build_array('h.water_last:=0;h.air_last:=',
    'h:=public.kq_bed_sync_gallery(h,false); h.water_last:=0;h.air_last:='))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('gallery_top=h.gallery_top,','gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('gallery_top=h.gallery_top,','gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,'))),
 ('public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('gallery_top=h.gallery_top,','gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'galleries',CASE WHEN h.gallery_tracked$s$,
                    $s$'gallerySegments',(public.kq_bed_sync_gallery(h,true)).gallery_segments,'galleries',CASE WHEN h.gallery_tracked$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=replace(pg_get_functiondef(fn::regprocedure),E'\r\n',E'\n');
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_gallery_geometry_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
