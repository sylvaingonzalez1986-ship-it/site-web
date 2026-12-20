BEGIN;
SET LOCAL lock_timeout='5s';

ALTER TABLE public.kq_living_beds ADD COLUMN companion_mineral_attempted_at timestamptz;
CREATE INDEX kq_bed_rest_companion_mineral_due
 ON public.kq_living_beds(companion_mineral_attempted_at NULLS FIRST,companion_mineral_at,user_id,zone_id)
 WHERE companion_mineral_at IS NOT NULL AND active_run IS NULL AND companion_state IS NOT NULL;

CREATE FUNCTION public.rpc_kq_rest_companion_minerals_due(p_limit integer DEFAULT 10)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 b public.kq_living_beds; r jsonb; anchor timestamptz:=statement_timestamp();
 cut timestamptz:=public.rpc_kq_game_clock_cutover();
 processed int:=0; blocked int:=0; failed int:=0; ticks int:=0;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'kq_companion_mineral_worker_limit'; END IF;
 FOR b IN SELECT * FROM public.kq_living_beds
  WHERE active_run IS NULL AND companion_state IS NOT NULL AND companion_mineral_at IS NOT NULL
   AND public.kq_game_elapsed_deadline(companion_mineral_at,14400,cut)<=anchor
   AND (companion_mineral_attempted_at IS NULL OR companion_mineral_attempted_at<=anchor-interval '15 minutes')
  ORDER BY companion_mineral_attempted_at NULLS FIRST,companion_mineral_at,user_id,zone_id
  LIMIT p_limit FOR UPDATE SKIP LOCKED
 LOOP
  BEGIN
   r:=public.kq_settle_rest_companion_minerals_v1(b.user_id,b.zone_id,anchor,4);
   IF r->>'status'='ok' THEN
    processed:=processed+1;
    ticks:=ticks+(r->>'ticks')::int;
   ELSE blocked:=blocked+1; END IF;
  EXCEPTION WHEN OTHERS THEN
   failed:=failed+1;
  END;
  -- Retry a blocked bed without starving other eligible beds in the next batch.
  UPDATE public.kq_living_beds SET companion_mineral_attempted_at=anchor
   WHERE user_id=b.user_id AND zone_id=b.zone_id;
 END LOOP;
 RETURN jsonb_build_object('processedBeds',processed,'blockedBeds',blocked,'failedBeds',failed,'ticks',ticks);
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_rest_companion_minerals_due(integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_rest_companion_minerals_due(integer) TO service_role;
COMMIT;
