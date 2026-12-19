BEGIN;
SET LOCAL lock_timeout='5s';

-- Apply the corrections after both prior migrations, including on databases
-- where the two experimental readings were already installed.
DO $apply$
DECLARE
 body text:=pg_get_functiondef('public.kq_bed_food_valid(jsonb)'::regprocedure);
 needle text:=$old$
 IF v ? 'bacteria' THEN
  IF jsonb_typeof(v->'bacteria') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(v->'bacteria')<>3 THEN RETURN false; END IF;
  FOR amount IN SELECT value FROM jsonb_array_elements(v->'bacteria') LOOP
   IF jsonb_typeof(amount)<>'number' OR amount::text !~ '^[0-8]$' THEN RETURN false; END IF;
   total:=total+amount::text::numeric;
  END LOOP;
 END IF;
$old$;
 replacement text:=$new$
 IF (v ? 'bacteria') <> (v ? 'bacterialRespiration') THEN RETURN false; END IF;
 IF v ? 'bacteria' THEN
  IF jsonb_typeof(v->'bacterialRespiration') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(v->'bacterialRespiration')<>3 THEN RETURN false; END IF;
  IF jsonb_typeof(v->'bacteria') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(v->'bacteria')<>3 THEN RETURN false; END IF;
  FOR i IN 0..2 LOOP
   amount:=v->'bacteria'->i;
   IF jsonb_typeof(amount)<>'number' OR amount::text !~ '^[0-8]$' THEN RETURN false; END IF;
   total:=total+amount::text::numeric;
   amount:=v->'bacterialRespiration'->i;
   IF jsonb_typeof(amount)<>'number' OR amount::text !~ '^[0-2]$' THEN RETURN false; END IF;
   IF amount::text::int>(CASE WHEN (v->'bacteria'->>i)::int>=4 THEN 2
                          WHEN (v->'bacteria'->>i)::int>0 THEN 1 ELSE 0 END) THEN RETURN false; END IF;
  END LOOP;
 END IF;
$new$;
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_bacterial_reading_drift';
 END IF;
 EXECUTE replace(body,needle,replacement);
 body:=pg_get_functiondef('public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)'::regprocedure);
 FOR needle,replacement IN SELECT * FROM (VALUES
  -- In a dry catch-up, retain the final slot, as for individual checkpoints.
  ($s$'feeding',jsonb_build_object('at',t,$s$,$s$'feeding',jsonb_build_object('at',litter_at,$s$),
  -- Match the dry shortcut in kq_bed_habitat_project, regardless of adjacent layers.
  ('IF NOT dry AND w[j] BETWEEN 36 AND 89','IF NOT dry AND w[j] BETWEEN 38 AND 89')
 ) changes(a,b) LOOP
  IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_bacterial_activity_drift';
  END IF;
  body:=replace(body,needle,replacement);
 END LOOP;
 EXECUTE body;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_food_valid(jsonb),
 public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
