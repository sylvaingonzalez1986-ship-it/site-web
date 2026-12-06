BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION pg_temp.kq_clock_sales_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT, expected INTEGER DEFAULT 1)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>expected
 THEN RAISE EXCEPTION 'clock_sales_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

-- Progress, stock and receipts are unchanged at the boundary. The loop
-- already splits at cutover so each bounded segment has exactly one speed.
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$cursor_at TIMESTAMPTZ;$a$,
 $b$cursor_at TIMESTAMPTZ; cutover TIMESTAMPTZ:=public.rpc_kq_game_clock_cutover(); speed INTEGER;$b$);
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$IF cursor_at<public.rpc_kq_game_clock_cutover() THEN
   next_at:=LEAST(next_at,public.rpc_kq_game_clock_cutover());
  END IF;$a$,
 $b$IF cursor_at<cutover THEN next_at:=LEAST(next_at,cutover); END IF;
  speed:=CASE WHEN cursor_at>=cutover THEN 3 ELSE 1 END;$b$);
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$*86400*1000000/rate)$a$,
 $b$*86400*1000000/(rate*speed))$b$,2);
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$elapsed:=extract(epoch FROM(next_at-cursor_at));$a$,
 $b$elapsed:=public.kq_game_elapsed_seconds(cursor_at,next_at,cutover);$b$);

ALTER FUNCTION public.kq_online_quality(public.kq_online_listings,timestamptz) STABLE;

-- Quality decay and the solver's next quality tick must agree on the
-- same elapsed time. Completed order timestamps remain civil timestamps.
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$candidate:=l.created_at+(floor(extract(epoch FROM(cursor_at-l.created_at))/14400)+1)*interval '4 hours';$a$,
 $b$candidate:=public.kq_game_elapsed_deadline(l.created_at,
     (floor(public.kq_game_elapsed_seconds(l.created_at,cursor_at,cutover)/14400)+1)*14400,cutover);$b$);
SELECT pg_temp.kq_clock_sales_patch('public.kq_online_quality(public.kq_online_listings,timestamptz)',
 $a$GREATEST(0,extract(epoch FROM(p_at-p_listing.created_at)))$a$,
 $b$public.kq_game_elapsed_seconds(p_listing.created_at,p_at,public.rpc_kq_game_clock_cutover())$b$);
COMMIT;
