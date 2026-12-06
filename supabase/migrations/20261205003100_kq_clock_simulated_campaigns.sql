BEGIN;
SET LOCAL lock_timeout='5s';

-- Only fictitious shop ads and marketing. Real publications, the Paris
-- quota and all real checkout campaigns remain on their civil clocks.
CREATE FUNCTION public.kq_retime_simulated_ad(p_ad JSONB,p_cutover TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN p_ad IS NULL OR p_cutover IS NULL
              OR (p_ad->>'startedAt')::TIMESTAMPTZ>=p_cutover
              OR (p_ad->>'endsAt')::TIMESTAMPTZ<=p_cutover
              OR p_ad ? 'gameClockCutoverAt'
             THEN p_ad
             ELSE p_ad||jsonb_strip_nulls(jsonb_build_object(
               'gameClockCutoverAt',p_cutover,
               'launchesAt',public.kq_retime_culture_deadline((p_ad->>'launchesAt')::TIMESTAMPTZ,p_cutover),
               'endsAt',public.kq_retime_culture_deadline((p_ad->>'endsAt')::TIMESTAMPTZ,p_cutover))) END;
$$;
REVOKE ALL ON FUNCTION public.kq_retime_simulated_ad(JSONB,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_clock_promo_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_promo_definition_changed: % / %',target,old_text; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_clock_promo_patch('public.kq_online_business_at(uuid,timestamptz)',
 $a$game_clock_cutover_at=cutover,revision=revision+1$a$,
 $b$advertising=public.kq_retime_simulated_ad(a.advertising,cutover),
   game_clock_cutover_at=cutover,revision=revision+1$b$);
SELECT pg_temp.kq_clock_promo_patch('public.kq_business_command(uuid,text,jsonb)',
 $a$'endsAt',now()+hours*interval '1 hour','boostPercent',boost$a$,
 $b$'endsAt',public.kq_game_elapsed_deadline(now(),hours*3600,CASE WHEN now()>=public.rpc_kq_game_clock_cutover() THEN public.rpc_kq_game_clock_cutover() END),'boostPercent',boost$b$);

SELECT pg_temp.kq_clock_promo_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$IF o.marketing IS NOT NULL AND (o.marketing->>'endsAt')::TIMESTAMPTZ<=cursor_at THEN$a$,
 $b$IF cursor_at>=cutover AND public.kq_retime_simulated_ad(o.marketing,cutover) IS DISTINCT FROM o.marketing THEN
   UPDATE public.kq_online_accounts SET marketing=public.kq_retime_simulated_ad(o.marketing,cutover),revision=revision+1
    WHERE user_id=p_user RETURNING * INTO o;
  END IF;
  IF o.marketing IS NOT NULL AND (o.marketing->>'endsAt')::TIMESTAMPTZ<=cursor_at THEN$b$);

SELECT pg_temp.kq_clock_promo_patch('public.kq_online_marketing_plan(uuid,jsonb,timestamptz)',
 $a$(e->>'startedAt')::TIMESTAMPTZ
    +COALESCE(e->>'cooldownHours',spec->>'cooldownHours')::INTEGER*interval '1 hour'>p_at$a$,
 $b$public.kq_game_elapsed_deadline((e->>'startedAt')::TIMESTAMPTZ,
    COALESCE(e->>'cooldownHours',spec->>'cooldownHours')::INTEGER*3600,public.rpc_kq_game_clock_cutover())>p_at$b$);
SELECT pg_temp.kq_clock_promo_patch('public.kq_online_marketing_plan(uuid,jsonb,timestamptz)',
 $a$launches:=p_at+(spec->>'preparationHours')::INTEGER*interval '1 hour';$a$,
 $b$launches:=public.kq_game_elapsed_deadline(p_at,(spec->>'preparationHours')::INTEGER*3600,
  CASE WHEN p_at>=public.rpc_kq_game_clock_cutover() THEN public.rpc_kq_game_clock_cutover() END);$b$);
SELECT pg_temp.kq_clock_promo_patch('public.kq_online_marketing_plan(uuid,jsonb,timestamptz)',
 $a$'endsAt',launches+(spec->>'durationHours')::INTEGER*interval '1 hour'$a$,
 $b$'endsAt',public.kq_game_elapsed_deadline(launches,(spec->>'durationHours')::INTEGER*3600,
  CASE WHEN p_at>=public.rpc_kq_game_clock_cutover() THEN public.rpc_kq_game_clock_cutover() END)$b$);
SELECT pg_temp.kq_clock_promo_patch('public.kq_online_snapshot(uuid)',
 $a$(e->>'startedAt')::TIMESTAMPTZ+COALESCE(e->>'cooldownHours',public.kq_online_marketing_catalog(e->>'code')->>'cooldownHours')::INTEGER*interval '1 hour'$a$,
 $b$public.kq_game_elapsed_deadline((e->>'startedAt')::TIMESTAMPTZ,COALESCE(e->>'cooldownHours',public.kq_online_marketing_catalog(e->>'code')->>'cooldownHours')::INTEGER*3600,public.rpc_kq_game_clock_cutover())$b$);
COMMIT;
