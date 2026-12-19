BEGIN;
SET LOCAL lock_timeout='5s';

-- Game units of carbon per square metre. Extend the existing slot and
-- conservation check in place, keeping old (pre-bacteria) snapshots valid.
DO $apply$
DECLARE
 body text:=pg_get_functiondef('public.kq_bed_food_valid(jsonb)'::regprocedure);
 needle text:=' RETURN total=';
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_bacterial_ledger_drift';
 END IF;
 EXECUTE replace(body,needle,$s$
 IF v ? 'bacteria' THEN
  IF jsonb_typeof(v->'bacteria') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(v->'bacteria')<>3 THEN RETURN false; END IF;
  FOR amount IN SELECT value FROM jsonb_array_elements(v->'bacteria') LOOP
   IF jsonb_typeof(amount)<>'number' OR amount::text !~ '^[0-8]$' THEN RETURN false; END IF;
   total:=total+amount::text::numeric;
  END LOOP;
 END IF;
$s$||needle);
 body:=pg_get_functiondef('public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)'::regprocedure);
 needle:=' h.food_web:=v||jsonb_build_object(';
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_bacterial_feed_drift';
 END IF;
 EXECUTE replace(body,needle,$s$
 -- Only consume C remaining after the other guilds' reserved meals.
 -- Work upwards so fresh growth cannot seed two layers in one slot.
 DECLARE
  mass int[]:=ARRAY[coalesce((v#>>'{bacteria,0}')::int,0),
    coalesce((v#>>'{bacteria,1}')::int,0),coalesce((v#>>'{bacteria,2}')::int,0)];
  breath int[]:=ARRAY[0,0,0]; loss int;
 BEGIN
  FOR j IN REVERSE 3..1 LOOP
   IF NOT dry AND w[j] BETWEEN 36 AND 89
    AND (j=1 OR mass[j]>0 OR mass[j-1]>=3)
    AND organic>=(CASE WHEN mass[j]=0 THEN 2 ELSE 1 END) THEN
    breath[j]:=least(organic,CASE WHEN mass[j]>=4 AND w[j] BETWEEN 50 AND 78 THEN 2 ELSE 1 END);
    growth:=least(8-mass[j],organic-breath[j],1);
    mass[j]:=mass[j]+growth;
    organic:=organic-breath[j]-growth;
    respired:=respired+breath[j];
   ELSE
    loss:=least(mass[j],greatest(steps,0));
    mass[j]:=mass[j]-loss;
    residues:=residues+loss;
   END IF;
  END LOOP;
  v:=v||jsonb_build_object('bacteria',mass,'bacterialRespiration',breath);
 END;
$s$||needle);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_food_valid(jsonb),
 public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
