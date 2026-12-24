BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional points per planted surface. Keep the two existing end profiles,
-- interpolate the mineral stocks between them, cap at 15 L/m². Excess still
-- changes the physical profile. Round cumulative bonuses, then difference
-- them so scheduled releases always sum to the finite slow stock.
CREATE FUNCTION public.kq_bed_mix_minerals_v1(compost int) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 WITH bonus AS (
  SELECT key, value::int AS u, value::int * greatest(0,least(15,compost)) AS x
  FROM jsonb_each_text(public.kq_resource_step(1))
 ), points AS (
  SELECT key,u,round(x/15.0)::int AS a,round(2*x/15.0)::int AS b,
   round(3*x/15.0)::int AS c FROM bonus
 )
 SELECT jsonb_build_object(
   'available',jsonb_object_agg(key,3*u+a),
   'slow',jsonb_object_agg(key,3*u+c),
   'byStep',CASE WHEN compost BETWEEN 1 AND 14 THEN jsonb_build_object(
      '3',jsonb_object_agg(key,2*u+a),
      '2',jsonb_object_agg(key,u+b-a),
      '1',jsonb_object_agg(key,c-b))
    ELSE '{}'::jsonb END)
 FROM points
$$;
REVOKE ALL ON FUNCTION public.kq_bed_mix_minerals_v1(int) FROM PUBLIC,anon,authenticated,service_role;

-- The server calculates, signs into the quote and stores the same profile.
-- No existing mix, balance, pending order or material deadline is rewritten.
DO $apply$
DECLARE fn regprocedure; body text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_bed_mix_profile(int,int,int,int)'::regprocedure,
  $s$'reserve',CASE WHEN compost BETWEEN 15 AND 40 THEN 4 ELSE 3 END,$s$,
  $s$'reserve',CASE WHEN compost>=15 THEN 4 ELSE 3 END,
  'minerals',public.kq_bed_mix_minerals_v1(compost),$s$),
 ('public.kq_resource_open(public.kq_living_beds,boolean)'::regprocedure,
  $s$IF legacy THEN$s$,
  $s$IF NOT legacy AND b.mix#>'{profile,minerals}' IS NOT NULL THEN
  v:=b.mix#>'{profile,minerals,available}';
  s:=b.mix#>'{profile,minerals,slow}';
 END IF;
 IF legacy THEN$s$),
 ('public.kq_resource_open(public.kq_living_beds,boolean)'::regprocedure,
  $s$'nextStep',greatest(0,b.reserve-1)$s$,
  $s$'nextStep',CASE WHEN NOT legacy AND b.mix#>'{profile,minerals,byStep,3}' IS NOT NULL
    THEN 3 ELSE greatest(0,b.reserve-1) END$s$),
 ('public.kq_bed_resource_transition()'::regprocedure,
  $s$earned:=public.kq_resource_step(step);$s$,
  $s$earned:=coalesce(OLD.mix#>ARRAY['profile','minerals','byStep',step::text],
    public.kq_resource_step(step));$s$),
 -- Expose the real release curve to the UI without changing the historical
 -- 86 400 reference-second unit of the catalogue or a paid protection date.
 ('public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure,
  $s$'days',m.days,'slow',m.slow,$s$,
  $s$'days',m.days,'slow',m.slow,
  'releaseShape',(SELECT x.shape FROM public.kq_mulch_nutrient_profile(m.code) x),$s$)
 ) changes(f,x,y)
 LOOP
  body:=pg_get_functiondef(fn);
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_bed_input_drift % %',fn,needle; END IF;
  EXECUTE replace(body,needle,replacement);
 END LOOP;
END $apply$;
COMMIT;
