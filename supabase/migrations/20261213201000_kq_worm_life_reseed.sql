BEGIN;
-- Only a previously tracked, closed and empty family may be reintroduced.
-- Legacy flags without an individual census are not evidence of extinction.
CREATE FUNCTION public.kq_bed_worm_extinct(life jsonb,guild text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_array_length(life->guild->'animals')=0
                 AND (life->guild->>'deaths')::int>0,false)
$$;

CREATE FUNCTION public.kq_bed_restart_worm_family(previous jsonb,guild text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH template AS (
  SELECT public.kq_worm_life_step(NULL,guild,62,false,0,false) s,
   (previous->>'serial')::int n
 )
 SELECT previous||jsonb_build_object('serial',n+2,'cooldown',s->'cooldown','animals',
  (SELECT jsonb_agg(a||jsonb_build_object('id',n+(a->>'id')::int) ORDER BY (a->>'id')::int)
     FROM jsonb_array_elements(s->'animals') a))
 FROM template
 WHERE public.kq_bed_worm_extinct(jsonb_build_object(guild,previous),guild)
$$;

DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array('offer jsonb; packs bigint;', 'reseed text; replacement_life jsonb; offer jsonb; packs bigint;'),
  jsonb_build_array('    IF b.care_due OR (CASE coalesce(p_command->>'||quote_literal('guild')||','||quote_literal('epigeic')||')', $s$
    IF p_command ? 'guild' AND NOT b.care_due THEN
     SELECT public.kq_bed_restart_worm_family(h.worm_life->(p_command->>'guild'),p_command->>'guild')
      INTO replacement_life
     FROM public.kq_bed_habitat_history h
     WHERE h.user_id=p_user_id AND h.zone_id=zid AND h.closed_at IS NOT NULL
       AND public.kq_bed_worm_extinct(h.worm_life,p_command->>'guild')
     FOR UPDATE;
     IF replacement_life IS NOT NULL THEN reseed:=p_command->>'guild'; END IF;
    END IF;
    IF b.care_due OR (reseed IS NULL AND (CASE coalesce(p_command->>'guild','epigeic')$s$),
  jsonb_build_array('ELSE b.worms END)', 'ELSE b.worms END))'),
  jsonb_build_array('  INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);', $s$
  IF reseed IS NOT NULL THEN
   UPDATE public.kq_bed_habitat_history h SET
    worm_life=jsonb_set(h.worm_life,ARRAY[reseed],replacement_life),
    pockets=public.kq_bed_worm_life_layers(h.pockets,jsonb_set(h.worm_life,ARRAY[reseed],replacement_life))
   WHERE h.user_id=p_user_id AND h.zone_id=zid;
  END IF;
  INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);$s$))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'recycleSteady',c.state->>'recycleSteady'='true' AND h.summary->>'pressure'='none',$s$,
   $s$'recycleSteady',c.state->>'recycleSteady'='true' AND h.summary->>'pressure'='none'
     AND public.kq_bed_worm_has_adult(h.summary->'wormLife','epigeic'),$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_worm_reseed_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_worm_extinct(jsonb,text),public.kq_bed_restart_worm_family(jsonb,text)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
