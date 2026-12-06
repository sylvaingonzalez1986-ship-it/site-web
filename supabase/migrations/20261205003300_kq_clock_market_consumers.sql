BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION pg_temp.kq_clock_market_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT, expected INTEGER DEFAULT 1)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>expected
 THEN RAISE EXCEPTION 'clock_market_consumer_changed: % / %',target,old_text; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

-- Keep the existing indexed civil upper bound as a coarse scan. A sale
-- remains within its quota only while its full game-time window is active.
SELECT pg_temp.kq_clock_market_patch('public.kq_warehouse_wholesale_budget(uuid)',
 $a$min(s.created_at)+interval '24 hours'$a$,
 $b$public.kq_game_elapsed_deadline(min(s.created_at),86400,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_market_patch('public.kq_warehouse_wholesale_budget(uuid)',
 $a$s.created_at>now()-interval '24 hours'$a$,
 $b$s.created_at>now()-interval '24 hours'
  AND public.kq_game_elapsed_deadline(s.created_at,86400,public.rpc_kq_game_clock_cutover())>now()$b$);

SELECT pg_temp.kq_clock_market_patch('public.kq_customer_demand_match(uuid,uuid,text,numeric,integer,timestamptz,boolean)',
 $a$CASE WHEN s.route=b.route THEN b.processing_ready_at ELSE NULL END$a$,
 $b$CASE WHEN s.route=b.route THEN public.kq_processing_clock_deadline(b.processing_started_at,b.processing_ready_at) ELSE NULL END$b$);
SELECT pg_temp.kq_clock_market_patch('public.kq_mission_metrics_before_progression(uuid)',
 $a$b.processing_ready_at IS NULL OR b.processing_ready_at<=now()$a$,
 $b$b.processing_ready_at IS NULL OR public.kq_processing_clock_deadline(b.processing_started_at,b.processing_ready_at)<=now()$b$);
SELECT pg_temp.kq_clock_market_patch('public.kq_korrigan_lots(uuid,timestamptz)',
 $a$GREATEST(0,extract(epoch FROM p_at-account.demand_updated_at))$a$,
 $b$public.kq_game_elapsed_seconds(account.demand_updated_at,p_at,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_market_patch('public.kq_korrigan_lots(uuid,timestamptz)',
 $a$batch.processing_ready_at<=p_at$a$,
 $b$public.kq_processing_clock_deadline(batch.processing_started_at,batch.processing_ready_at)<=p_at$b$);
SELECT pg_temp.kq_clock_market_patch('public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)',
 $a$(j.segments->-1->>'readyAt')::timestamptz>p_at$a$,
 $b$public.kq_processing_clock_deadline((j.segments->-1->>'startedAt')::TIMESTAMPTZ,(j.segments->-1->>'readyAt')::TIMESTAMPTZ)>p_at$b$,2);
COMMIT;
