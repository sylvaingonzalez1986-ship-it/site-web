BEGIN;
SET LOCAL lock_timeout='5s';

-- One confirmed release point per family, attached to the physical bed.
-- Coordinates are in the cutaway's 0–1000 space; layer is a game index.
CREATE TABLE public.kq_bed_fauna_placements (
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('epigeic','endogeic','anecic','springtails','woodlice')),
 x int NOT NULL CHECK(x BETWEEN 60 AND 940),
 y int CHECK(y BETWEEN 0 AND 999 AND (y*3)/1000=layer),
 layer int NOT NULL CHECK(layer BETWEEN 0 AND 2),
 introduced_at timestamptz NOT NULL,
 PRIMARY KEY(user_id,zone_id,kind),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_fauna_placements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_fauna_placements FROM PUBLIC,anon,authenticated,service_role;

-- Set the cohort's initial layer once. Its regular transition chooses
-- shelter and movement later; births do not inherit a release site.
CREATE FUNCTION public.kq_bed_fauna_start_layer(cohort jsonb,p_layer int) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_set(cohort,'{animals}',
  (SELECT coalesce(jsonb_agg(a||jsonb_build_object('layer',p_layer) ORDER BY i),'[]'::jsonb)
   FROM jsonb_array_elements(cohort->'animals') WITH ORDINALITY t(a,i)))
$$;
REVOKE ALL ON FUNCTION public.kq_bed_fauna_start_layer(jsonb,int) FROM PUBLIC,anon,authenticated,service_role;

-- The existing command remains responsible for authorization, costs,
-- habitat eligibility and idempotence. Only its new receipt stores a point.
CREATE FUNCTION public.kq_bed_record_fauna_placement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE placement_kind text; start_layer int; site jsonb:=NEW.command->'placement'; z text:=NEW.command->>'zoneId';
BEGIN
 IF site IS NULL THEN RETURN NEW; END IF;
 placement_kind:=CASE NEW.command->>'action'
  WHEN 'bed-worms' THEN coalesce(NEW.command->>'guild','epigeic')
  WHEN 'bed-fauna' THEN 'springtails'
  WHEN 'bed-woodlice' THEN 'woodlice'
  WHEN 'bed-arthropod-reseed' THEN NEW.command->>'kind'
 END;
 IF placement_kind IS NULL THEN RETURN NEW; END IF;
 IF jsonb_typeof(site) IS DISTINCT FROM 'object'
  OR jsonb_typeof(site->'x') IS DISTINCT FROM 'number'
  OR jsonb_typeof(site->'layer') IS DISTINCT FROM 'number'
  OR (site->>'x') !~ '^[0-9]{2,3}$' OR (site->>'x')::int NOT BETWEEN 60 AND 940
  OR (site->>'layer') !~ '^[0-2]$'
  OR (site ? 'y' AND (jsonb_typeof(site->'y') IS DISTINCT FROM 'number'
   OR (site->>'y') !~ '^[0-9]{1,3}$' OR ((site->>'y')::int*3)/1000 IS DISTINCT FROM (site->>'layer')::int))
 THEN RAISE EXCEPTION 'kq_bed_fauna_placement_invalid'; END IF;
 start_layer:=(site->>'layer')::int;
 INSERT INTO public.kq_bed_fauna_placements(user_id,zone_id,kind,x,y,layer,introduced_at)
 VALUES(NEW.user_id,z,placement_kind,(site->>'x')::int,(site->>'y')::int,(site->>'layer')::int,clock_timestamp())
 ON CONFLICT(user_id,zone_id,kind) DO UPDATE SET
 x=EXCLUDED.x,y=EXCLUDED.y,layer=EXCLUDED.layer,introduced_at=EXCLUDED.introduced_at;
 -- Explicit replacements already contain the new family by receipt
 -- insertion. A first introduction instead seeds in the normal cursor.
 IF NEW.command->>'action'='bed-arthropod-reseed' THEN
  UPDATE public.kq_bed_habitat_history h SET
   arthropod_life=jsonb_set(h.arthropod_life,ARRAY[placement_kind],public.kq_bed_fauna_start_layer(h.arthropod_life->placement_kind,start_layer)),
   pockets=jsonb_set(h.pockets,ARRAY[placement_kind],(
    SELECT jsonb_agg(CASE WHEN i=start_layer THEN jsonb_array_length(h.arthropod_life->placement_kind->'animals') ELSE 0 END ORDER BY i)
    FROM generate_series(0,2) i))
  WHERE h.user_id=NEW.user_id AND h.zone_id=z AND h.arthropod_life ? placement_kind;
 ELSIF NEW.command->>'action'='bed-worms' THEN
  UPDATE public.kq_bed_habitat_history h SET
   worm_life=jsonb_set(h.worm_life,ARRAY[placement_kind],public.kq_bed_fauna_start_layer(h.worm_life->placement_kind,start_layer)),
   pockets=public.kq_bed_worm_life_layers(h.pockets,jsonb_set(h.worm_life,ARRAY[placement_kind],
    public.kq_bed_fauna_start_layer(h.worm_life->placement_kind,start_layer)))
  WHERE h.user_id=NEW.user_id AND h.zone_id=z AND h.closed_at IS NOT NULL AND h.worm_life ? placement_kind;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_kq_bed_record_fauna_placement BEFORE INSERT ON public.kq_medium_receipts
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_record_fauna_placement();
REVOKE ALL ON FUNCTION public.kq_bed_record_fauna_placement() FROM PUBLIC,anon,authenticated,service_role;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_fauna_placement;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_fauna_placement(p_user); r record;
BEGIN
 FOR r IN
  SELECT zone_id,jsonb_object_agg(kind,jsonb_strip_nulls(jsonb_build_object('x',x,'y',y,'layer',layer,'introducedAt',introduced_at))) AS points
  FROM public.kq_bed_fauna_placements WHERE user_id=p_user GROUP BY zone_id
 LOOP
  base:=jsonb_set(base,ARRAY['beds',r.zone_id,'faunaPlacements'],r.points);
 END LOOP;
 RETURN base;
END $$;
REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot_before_fauna_placement(uuid),
 public.kq_living_bed_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;

-- The first observation honors the chosen depth. The simulation owns
-- subsequent motion. Older saves and births follow their original rules.
DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_worm_life_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,boolean,int,int,boolean,timestamptz)',jsonb_build_array(
  jsonb_build_array('i int; start_slot int;', 'i int; release_layer int; start_slot int;'),
  jsonb_build_array('  life:=jsonb_set(life,ARRAY[guilds[i]],state);',$p$
  IF life->guilds[i] IS NULL THEN
   SELECT p.layer INTO release_layer FROM public.kq_bed_fauna_placements p
    WHERE p.user_id=b.user_id AND p.zone_id=b.zone_id AND p.kind=guilds[i] AND p.introduced_at<=at_time;
   IF FOUND THEN state:=public.kq_bed_fauna_start_layer(state,release_layer); END IF;
  END IF;
  life:=jsonb_set(life,ARRAY[guilds[i]],state);$p$))),
 ('public.kq_bed_arthropods_advance(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,int,boolean)',jsonb_build_array(
  jsonb_build_array('kind text; counts jsonb;', 'kind text; selected_kind text; release_layer int; next_cohort jsonb; counts jsonb;'),
  jsonb_build_array($s$   life:=jsonb_set(life,ARRAY[kind],public.kq_bed_arthropod_step(life->kind,kind,w,coalesce(food,false),p_steps,p_dry));$s$,$p$
   next_cohort:=public.kq_bed_arthropod_step(life->kind,kind,w,coalesce(food,false),p_steps,p_dry);
   IF life->kind IS NULL THEN
    selected_kind:=kind;
    SELECT p.layer INTO release_layer FROM public.kq_bed_fauna_placements p
     WHERE p.user_id=b.user_id AND p.zone_id=b.zone_id AND p.kind=selected_kind AND p.introduced_at<=p_at;
    IF FOUND THEN next_cohort:=public.kq_bed_fauna_start_layer(next_cohort,release_layer); END IF;
   END IF;
   life:=jsonb_set(life,ARRAY[kind],next_cohort);$p$)))
 ) AS patches(target,changes)
 LOOP
  body:=replace(pg_get_functiondef(fn::regprocedure),E'\r\n',E'\n');
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_fauna_layer_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

-- Inherited contours keep their geometry. New stretches start at the
-- release or append to this release's last endpoint. Indices still govern
-- whether/when work happens; merely clicking does not dig a gallery.
DO $apply$
DECLARE fn regprocedure:='public.kq_bed_sync_gallery(public.kq_bed_habitat_history,boolean)'::regprocedure;
 body text:=replace(pg_get_functiondef(fn),E'\r\n',E'\n'); a text; b text; patch jsonb;
BEGIN
 FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(jsonb_build_array(
  jsonb_build_array('IMMUTABLE','STABLE'),
  jsonb_build_array('actor int; frac numeric;', 'actor int; frac numeric; release_point public.kq_bed_fauna_placements%rowtype; previous_segment jsonb;'),
  jsonb_build_array($s$    segments:=segments||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('id',ident$s$, $s$
    release_point:=NULL;
    IF NOT p_inherited THEN
     SELECT * INTO release_point FROM public.kq_bed_fauna_placements p
     WHERE p.user_id=h.user_id AND p.zone_id=h.zone_id AND p.kind=guild;
     IF FOUND THEN
      SELECT s INTO previous_segment FROM jsonb_array_elements(segments) WITH ORDINALITY t(s,i)
      WHERE s->>'guild'=guild AND s->>'releaseAt'=(to_jsonb(release_point.introduced_at)#>>'{}')
      ORDER BY i DESC LIMIT 1;
      x0:=coalesce((previous_segment->>'x2')::numeric,release_point.x::numeric/1000);
      y0:=coalesce((previous_segment->>'y2')::numeric,release_point.y::numeric/1000,(ARRAY[0.12,0.43,0.75])[release_point.layer+1]);
      x1:=greatest(0.06,least(0.94,x0+CASE WHEN release_point.x>500 THEN -1 ELSE 1 END
       *CASE WHEN level=2 THEN (0.025+0.022*mod(n,2)) ELSE 0.065 END));
      y1:=CASE WHEN level=2 THEN least(0.95,y0+0.11) WHEN level=1 THEN least(0.62,y0+0.05)
       ELSE least(0.91,greatest(0.08,y0+CASE WHEN mod(n,2)=0 THEN -0.035 ELSE 0.035 END)) END;
     END IF;
    END IF;
    segments:=segments||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('releaseAt',release_point.introduced_at,'id',ident$s$)
 )) x LOOP
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_fauna_placement_drift: %',a; END IF;
  body:=replace(body,a,b);
 END LOOP;
 EXECUTE body;
END $apply$;
COMMIT;
