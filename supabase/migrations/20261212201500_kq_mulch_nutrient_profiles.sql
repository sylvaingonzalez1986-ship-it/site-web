BEGIN;

-- Unitless game points returned by the cover, not measured concentrations,
-- root uptake or the pre-existing 0–4 compost reserve.
ALTER TABLE public.kq_living_beds
 ADD COLUMN mulch_nutrient_tracked boolean NOT NULL DEFAULT false,
 ADD COLUMN mulch_n_returned bigint NOT NULL DEFAULT 0 CHECK(mulch_n_returned>=0),
 ADD COLUMN mulch_p_returned bigint NOT NULL DEFAULT 0 CHECK(mulch_p_returned>=0),
 ADD COLUMN mulch_k_returned bigint NOT NULL DEFAULT 0 CHECK(mulch_k_returned>=0);

CREATE FUNCTION public.kq_mulch_nutrient_profile(p_code text)
RETURNS TABLE(n int,p int,k int,shape numeric)
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT v.n,v.p,v.k,v.shape FROM (VALUES
 ('residues',8,5,5,1.20),('leaves',6,3,7,0.70),
 ('straw',2,2,9,1.00),('chips',1,1,2,1.65),('jute',0,0,0,1.00)
 ) v(code,n,p,k,shape) WHERE v.code=p_code
$$;

CREATE FUNCTION public.kq_bed_mulch_release(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH timing AS (
  SELECT x.n,x.p,x.k,x.shape,least(1,greatest(0,
    public.kq_game_elapsed_seconds(b.mulch_since,p_at,c.cutover)/
    nullif(public.kq_game_elapsed_seconds(b.mulch_since,coalesce(b.mulch_breakdown_until,b.mulch_until),c.cutover),0)
  )) AS t
  FROM public.kq_mulch_nutrient_profile(b.mulch_code) x
  CROSS JOIN (SELECT public.rpc_kq_game_clock_cutover() cutover) c
  WHERE b.mulch_nutrient_tracked AND b.mulch_code<>'jute'
 ), release AS (
  SELECT floor(100*power(t,shape))::int AS pct,
   floor(n*power(greatest(0,(t-.15)/.85),shape))::int AS n,
   floor(p*power(greatest(0,(t-.10)/.90),shape))::int AS p,
   floor(k*power(t,CASE WHEN b.mulch_code IN ('straw','leaves') THEN shape*.45 ELSE shape END))::int AS k,
   n AS max_n,p AS max_p,k AS max_k
  FROM timing
 )
 SELECT jsonb_build_object('decomposedPercent',r.pct,'released',jsonb_build_object('n',r.n,'p',r.p,'k',r.k),
  'remaining',jsonb_build_object('n',r.max_n-r.n,'p',r.max_p-r.p,'k',r.max_k-r.k))
 FROM release r
$$;

CREATE FUNCTION public.kq_bed_mulch_nutrient_checkpoint()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE released jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.mulch_since IS NOT DISTINCT FROM OLD.mulch_since AND NEW.mulch_code IS NOT DISTINCT FROM OLD.mulch_code THEN
   RETURN NEW;
  END IF;
  released:=public.kq_bed_mulch_release(OLD,clock_timestamp())->'released';
  NEW.mulch_n_returned:=OLD.mulch_n_returned+coalesce((released->>'n')::int,0);
  NEW.mulch_p_returned:=OLD.mulch_p_returned+coalesce((released->>'p')::int,0);
  NEW.mulch_k_returned:=OLD.mulch_k_returned+coalesce((released->>'k')::int,0);
 END IF;
 NEW.mulch_nutrient_tracked:=coalesce(NEW.mulch_code IN ('residues','leaves','straw','chips'),false);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzz_mulch_nutrient_checkpoint BEFORE INSERT OR UPDATE OF mulch_code,mulch_since
 ON public.kq_living_beds FOR EACH ROW EXECUTE FUNCTION public.kq_bed_mulch_nutrient_checkpoint();

CREATE FUNCTION public.kq_bed_mulch_nutrients(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('layer',layer,
   'returned',jsonb_build_object(
    'n',b.mulch_n_returned+coalesce((layer#>>'{released,n}')::int,0),
    'p',b.mulch_p_returned+coalesce((layer#>>'{released,p}')::int,0),
    'k',b.mulch_k_returned+coalesce((layer#>>'{released,k}')::int,0)))
 FROM (SELECT public.kq_bed_mulch_release(b,p_at) layer) q
$$;
DO $extend$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor:=$a$'mulchMatter',public.kq_bed_mulch_matter(b,statement_timestamp()),$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_nutrient_snapshot_drift'; END IF;
 body:=replace(body,anchor,anchor||$a$
 'mulchNutrients',public.kq_bed_mulch_nutrients(b,statement_timestamp()),$a$);
 anchor:=$a$'days',m.days,'slow',m.slow,'matter',m.matter,'food',m.food)) FROM public.kq_bed_mulch_options() m),$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_nutrient_option_drift'; END IF;
 EXECUTE replace(body,anchor,$a$'days',m.days,'slow',m.slow,'matter',m.matter,'food',m.food,
  'nutrients',(SELECT jsonb_build_object('n',x.n,'p',x.p,'k',x.k) FROM public.kq_mulch_nutrient_profile(m.code) x)))
  FROM public.kq_bed_mulch_options() m),$a$);
END $extend$;
REVOKE ALL ON FUNCTION public.kq_mulch_nutrient_profile(text),public.kq_bed_mulch_release(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_nutrient_checkpoint(),public.kq_bed_mulch_nutrients(public.kq_living_beds,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
