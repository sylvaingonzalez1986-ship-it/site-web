BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.kq_living_beds ADD COLUMN mulch_mix jsonb;
CREATE FUNCTION public.mulch_mix_pose() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE j jsonb:=NEW.mulch_mix;
 cut timestamptz:=public.rpc_kq_game_clock_cutover();
 a record; b record; da numeric; db numeric; w numeric; fast boolean;
BEGIN
 IF (NEW.mulch_code,NEW.mulch_since) IS NOT DISTINCT FROM (OLD.mulch_code,OLD.mulch_since) THEN
  IF OLD.mulch_mix IS NOT NULL AND NEW.mulch_topups IS DISTINCT FROM OLD.mulch_topups THEN
   RAISE EXCEPTION 'mix_topups_unsupported'; END IF;
  RETURN NEW;
 END IF;
 NEW.mulch_mix:=NULL;
 IF NEW.mulch_code IS NULL OR j IS NULL OR j IS NOT DISTINCT FROM OLD.mulch_mix THEN RETURN NEW; END IF;
 IF NEW.mulch_code IS DISTINCT FROM j->>'a' THEN RAISE EXCEPTION 'mix_pose_wrong_bed'; END IF;
 SELECT * INTO STRICT a FROM public.kq_bed_mulch_options() WHERE code=j->>'a';
 SELECT * INTO STRICT b FROM public.kq_bed_mulch_options() WHERE code=j->>'b';
 w:=(j->>'pct')::numeric/100;
 -- Conserver le modificateur de durée du jeu à la pose, indépendamment par matière.
 fast:=public.kq_game_elapsed_seconds(NEW.mulch_since,NEW.mulch_until,cut)<a.days*86400;
 da:=CASE WHEN fast THEN ceil(a.days*.75) ELSE a.days END*86400;
 db:=CASE WHEN fast THEN ceil(b.days*.75) ELSE b.days END*86400;
 NEW.mulch_mix:=j||jsonb_build_object('sa',da,'sb',db,'fast',fast,
  'seconds',w*da+(1-w)*db,'slow',round(w*a.slow+(1-w)*b.slow),
  'food',round(w*a.food+(1-w)*b.food),'shadeSeconds',CASE WHEN b.code='straw' THEN (1-w)*db/4 WHEN a.code='straw' THEN w*da/4 ELSE 0 END,
  'referenceCents',w*a.cents+(1-w)*b.cents);
 NEW.mulch_until:=public.kq_game_elapsed_deadline(NEW.mulch_since,w*da+(1-w)*db,cut);
 RETURN NEW;
END $$;
CREATE TRIGGER aa_mulch_mix_pose BEFORE UPDATE OF mulch_code,mulch_since,mulch_topups ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.mulch_mix_pose();

-- Les composantes subissent le même travail biologique h.mulch_work, chacune
-- avec son budget propre. Somme des fractions réelles AVANT tout arrondi entier.
CREATE FUNCTION public.kq_mulch_mix_curve(j jsonb,work int) RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH parts AS (
  SELECT x.*,q.code,q.w,least(1,greatest(0,work*5400::numeric/(.80*q.span))) AS t,m.matter
  FROM (VALUES(j->>'a',(j->>'pct')::numeric/100,(j->>'sa')::numeric),
              (j->>'b',1-(j->>'pct')::numeric/100,(j->>'sb')::numeric)) q(code,w,span)
  CROSS JOIN LATERAL public.kq_mulch_nutrient_profile(q.code) x
  JOIN public.kq_bed_mulch_options() m ON m.code=q.code
 ), totals AS (
  SELECT floor(sum(100*w*power(t,shape)))::int decayed,
   floor(sum(w*n*power(greatest(0,(t-.15)/.85),shape)))::int n,
   floor(sum(w*p*power(greatest(0,(t-.10)/.90),shape)))::int p,
   floor(sum(w*k*power(t,CASE WHEN code IN ('straw','leaves') THEN shape*.45 ELSE shape END)))::int k,
   floor(sum(w*n))::int max_n,floor(sum(w*p))::int max_p,floor(sum(w*k))::int max_k,
   floor(sum(w*matter*power(t,shape)))::int matter
  FROM parts
 )
 SELECT jsonb_build_object('decomposedPercent',decayed,'reactive',true,'matter',matter,
  'released',jsonb_build_object('n',n,'p',p,'k',k),
  'remaining',jsonb_build_object('n',max_n-n,'p',max_p-p,'k',max_k-k)) FROM totals
$$;

-- Les témoins utilisent les définitions du moteur intactes.
DO $$ DECLARE n text; src text;
BEGIN
 FOREACH n IN ARRAY ARRAY['kq_bed_mulch_release','kq_bed_mulch_matter','kq_bed_clover_shaded','kq_bed_mycorrhiza_p'] LOOP
  SELECT pg_get_functiondef(oid) INTO STRICT src FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=n;
  EXECUTE replace(src,'FUNCTION public.'||n||'(','FUNCTION public.kq_mix_single_'||n||'(');
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.kq_bed_mulch_release(b public.kq_living_beds,p_at timestamptz)
 RETURNS jsonb LANGUAGE plpgsql STABLE STRICT SET search_path='' AS $$
BEGIN
 IF b.mulch_mix IS NULL THEN RETURN public.kq_mix_single_kq_bed_mulch_release(b,p_at); END IF;
 IF NOT b.mulch_nutrient_tracked THEN RETURN NULL; END IF;
 RETURN public.kq_mulch_mix_curve(b.mulch_mix,public.kq_bed_mulch_work_at(b,p_at))-'matter';
END $$;
CREATE OR REPLACE FUNCTION public.kq_bed_mulch_matter(b public.kq_living_beds,p_at timestamptz)
 RETURNS int LANGUAGE plpgsql STABLE SET search_path='' AS $$
BEGIN
 IF b.mulch_mix IS NULL THEN RETURN public.kq_mix_single_kq_bed_mulch_matter(b,p_at); END IF;
 RETURN least(4,b.mulch_matter+(public.kq_mulch_mix_curve(b.mulch_mix,public.kq_bed_mulch_work_at(b,p_at))->>'matter')::int);
END $$;
CREATE OR REPLACE FUNCTION public.kq_bed_clover_shaded(b public.kq_living_beds,p_at timestamptz,p_cut timestamptz)
 RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN b.mulch_mix IS NULL THEN public.kq_mix_single_kq_bed_clover_shaded(b,p_at,p_cut)
 ELSE b.mulch_since<=p_at AND public.kq_game_elapsed_seconds(b.mulch_since,p_at,p_cut)<(b.mulch_mix->>'shadeSeconds')::numeric END
$$;
CREATE OR REPLACE FUNCTION public.kq_bed_mycorrhiza_p(h public.kq_bed_habitat_history,b public.kq_living_beds,p_at timestamptz,p_cut timestamptz)
 RETURNS int LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN b.mulch_mix IS NULL THEN public.kq_mix_single_kq_bed_mycorrhiza_p(h,b,p_at,p_cut)
 WHEN b.mulch_reactive AND b.mulch_nutrient_tracked AND b.mulch_since<p_at AND h.mulch_work_since=b.mulch_since AND h.mulch_work_code=b.mulch_code
 THEN (public.kq_mulch_mix_curve(b.mulch_mix,h.mulch_work)#>>'{released,p}')::int ELSE 0 END
$$;

-- Une couverture, une seule horloge, un seul apport de carbone et un seul
-- ralentissement de la consommation d'eau. Capturer aussi le cas du semis ultérieur.
DO $guard$ DECLARE n text; src text; x text; y text;
BEGIN
 FOR n,x,y IN SELECT * FROM (VALUES
 ('kq_living_bed_sow','SELECT m.slow FROM','SELECT coalesce((b.mulch_mix->>''slow'')::int,m.slow) FROM'),
 ('kq_medium_before_decomposers','''slow'',m.slow)','''slow'',coalesce((live.mulch_mix->>''slow'')::int,m.slow))'),
 ('kq_bed_woodlouse_capacity','SELECT food FROM','SELECT coalesce((b.mulch_mix->>''food'')::int,food) FROM'),
 ('kq_bed_colony_state','coalesce(m.food,0)','coalesce((b.mulch_mix->>''food'')::int,m.food,0)'),
 ('kq_bed_pockets_sample','CASE b.mulch_code WHEN ''leaves'' THEN 100 WHEN ''residues'' THEN 85 WHEN ''straw'' THEN 65 ELSE 40 END',
  'CASE WHEN b.mulch_mix IS NOT NULL THEN (b.mulch_mix->>''pct'')::numeric*CASE WHEN b.mulch_mix->>''a''=''straw'' THEN .65 ELSE 1 END+(100-(b.mulch_mix->>''pct'')::numeric)*CASE WHEN b.mulch_mix->>''b''=''straw'' THEN .65 ELSE .40 END ELSE CASE b.mulch_code WHEN ''leaves'' THEN 100 WHEN ''residues'' THEN 85 WHEN ''straw'' THEN 65 ELSE 40 END END')
 ) changes(name,needle,replacement) LOOP
  SELECT pg_get_functiondef(oid) INTO STRICT src FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=n;
  IF length(src)-length(replace(src,x,''))<>length(x) THEN RAISE EXCEPTION 'mix_drift %',n; END IF;
  EXECUTE replace(src,x,y);
 END LOOP;
END $guard$;

-- Exact whole-unit purchasing and hundredths of game coverage for leftovers.
CREATE FUNCTION public.kq_bed_mulch_mix_quote(p_area int,p_parts jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE a jsonb; b jsonb; part jsonb; m record; units int; p int;
 cents bigint:=0; mins int:=15*p_area; lines jsonb:='[]';
BEGIN
 IF p_area IS NULL OR p_area<1 OR jsonb_typeof(p_parts) IS DISTINCT FROM 'array'
  OR jsonb_array_length(p_parts)<>2 THEN RAISE EXCEPTION 'kq_bed_mulch_mix_invalid'; END IF;
 a:=p_parts->0; b:=p_parts->1;
 IF (a->>'material',b->>'material') NOT IN (('leaves','straw'),('leaves','chips'),('straw','chips'))
   OR a->>'material' IS NULL OR b->>'material' IS NULL OR a->>'percent' IS NULL OR b->>'percent' IS NULL
   OR a->'percent' NOT IN ('25'::jsonb,'50'::jsonb,'75'::jsonb)
   OR b->'percent' NOT IN ('25'::jsonb,'50'::jsonb,'75'::jsonb)
   OR (a->>'percent')::int+(b->>'percent')::int<>100
 THEN RAISE EXCEPTION 'kq_bed_mulch_mix_invalid'; END IF;
 FOR part IN SELECT value FROM jsonb_array_elements(p_parts) LOOP
  IF part->>'origin' IS NULL OR part->>'origin' NOT IN ('buy','collect','stock')
   OR part-ARRAY['material','origin','percent']<>'{}'::jsonb THEN RAISE EXCEPTION 'kq_bed_mulch_mix_invalid'; END IF;
  SELECT * INTO STRICT m FROM public.kq_bed_mulch_options() WHERE code=part->>'material';
  p:=p_area*(part->>'percent')::int; units:=(p+99)/100;
  IF part->>'origin'='buy' THEN
   IF m.cents IS NULL THEN RAISE EXCEPTION 'kq_bed_mulch_origin'; END IF;
   cents:=cents+m.cents::bigint*units; mins:=mins+15;
  ELSIF part->>'origin'='collect' THEN
   IF m.collect_minutes IS NULL THEN RAISE EXCEPTION 'kq_bed_mulch_origin'; END IF;
   mins:=mins+m.collect_minutes+15*units;
  END IF;
  lines:=lines||jsonb_build_array(part||jsonb_build_object('amount',p,'units',units));
 END LOOP;
 RETURN jsonb_build_object('cents',cents,'minutes',((mins+29)/30)*30,'lines',lines,
  'mix',jsonb_build_object('a',a->>'material','b',b->>'material','pct',(a->>'percent')::int));
END $$;

CREATE FUNCTION public.kq_bed_mulch_mix_stock(p_user uuid,p_quote jsonb)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE part jsonb; current_amount int; next_amount int;
BEGIN
 FOR part IN SELECT value FROM jsonb_array_elements(p_quote->'lines') LOOP
  SELECT units*100+loose INTO current_amount FROM public.kq_bed_mulch_stock
  WHERE user_id=p_user AND code=part->>'material' FOR UPDATE;
  next_amount:=coalesce(current_amount,0)-(part->>'amount')::int
   +CASE WHEN part->>'origin'='stock' THEN 0 ELSE 100*(part->>'units')::int END;
  IF next_amount<0 THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
  INSERT INTO public.kq_bed_mulch_stock AS s(user_id,code,units,loose)
  VALUES(p_user,part->>'material',next_amount/100,next_amount%100)
  ON CONFLICT(user_id,code) DO UPDATE SET units=excluded.units,loose=excluded.loose;
 END LOOP;
END $$;

DO $apply$
DECLARE fn regprocedure; body text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  'm record; work int;', 'mix_quote jsonb; m record; work int;'),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$'bed-mulch','bed-mulch-store','bed-mulch-remove','bed-tidy'$s$,
  $s$'bed-mulch','bed-mulch-mix','bed-mulch-store','bed-mulch-remove','bed-tidy'$s$),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$IF act IN ('bed-mulch','bed-mulch-remove')$s$,$s$IF act IN ('bed-mulch','bed-mulch-mix','bed-mulch-remove')$s$),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$IF act='bed-mulch-remove' THEN
  IF b.mulch_code$s$,
  $s$IF act='bed-mulch-mix' THEN
  IF p_command-ARRAY['action','zoneId','expectedRevision','parts','expectedCents','expectedMinutes']<>'{}'::jsonb
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  IF b.care_due OR b.covered OR b.mulch_code IS NOT NULL THEN RAISE EXCEPTION 'kq_bed_mulch_present'; END IF;
  mix_quote:=public.kq_bed_mulch_mix_quote(b.area,p_command->'parts');
  material:=mix_quote#>>'{mix,a}';
  SELECT * INTO STRICT m FROM public.kq_bed_mulch_options() WHERE code=material;
  work:=(mix_quote->>'minutes')::int; cash:=(mix_quote->>'cents')::bigint;
 ELSIF act='bed-mulch-remove' THEN
  IF b.mulch_code$s$),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$IF origin='stock' AND act='bed-mulch' THEN$s$,
  $s$IF act='bed-mulch-mix' THEN
  PERFORM public.kq_bed_mulch_mix_stock(p_user_id,mix_quote);
 ELSIF origin='stock' AND act='bed-mulch' THEN$s$),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$SET mulch_code=material,mulch_since=at_time,$s$,
  $s$SET mulch_mix=mix_quote->'mix',mulch_code=material,mulch_since=at_time,$s$),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)'::regprocedure,
  $s$IF act='bed-mulch' THEN
   SELECT jsonb_build_object$s$,
  $s$IF act IN ('bed-mulch','bed-mulch-mix') THEN
   SELECT jsonb_build_object$s$),
 ('public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure,
  $s$'code',b.mulch_code,$s$,$s$'code',b.mulch_code,'mix',b.mulch_mix,$s$),
 ('public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure,
  $s$'mulchStock',$s$,$s$'mulchMixAvailable',true,'mulchStock',$s$),
 ('public.kq_bed_mulch_topup_quote(public.kq_living_beds,jsonb,timestamptz)'::regprocedure,
  $s$IF NOT b.mulch_reactive$s$,$s$IF b.mulch_mix IS NOT NULL THEN RETURN jsonb_build_object('reason','mixed','remainingPercent',100-coalesce((layer->>'decomposedPercent')::int,0),'addedPercent',0); END IF;
 IF NOT b.mulch_reactive$s$),
 ('public.kq_bed_log_receipt()'::regprocedure,$s$WHEN 'bed-mulch-topup' THEN$s$,
  $s$WHEN 'bed-mulch-mix' THEN k:='mulch'; detail:=(NEW.command#>>'{parts,0,material}')||':'||(NEW.command#>>'{parts,0,percent}')||'+'||(NEW.command#>>'{parts,1,material}')||':'||(NEW.command#>>'{parts,1,percent}');
  WHEN 'bed-mulch-topup' THEN$s$)
 ) changes(f,a,z) LOOP
  body:=pg_get_functiondef(fn);
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'mulch_mix_drift: % / %',fn,needle; END IF;
  EXECUTE replace(body,needle,replacement);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_mulch_mix_stock(uuid,jsonb),public.kq_bed_mulch_mix_quote(int,jsonb),
 public.kq_mulch_mix_curve(jsonb,int),public.mulch_mix_pose() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_mix_single_kq_bed_mulch_release(public.kq_living_beds,timestamptz),
 public.kq_mix_single_kq_bed_mulch_matter(public.kq_living_beds,timestamptz),
 public.kq_mix_single_kq_bed_clover_shaded(public.kq_living_beds,timestamptz,timestamptz),
 public.kq_mix_single_kq_bed_mycorrhiza_p(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
