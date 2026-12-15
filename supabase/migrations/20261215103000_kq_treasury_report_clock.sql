BEGIN;

-- Reframe existing journal entries on the common game calendar. No journal,
-- balance, asset or payment is changed by this migration.
DO $migration$
DECLARE body TEXT; old_fragment TEXT; new_fragment TEXT; i INTEGER;
 signature REGPROCEDURE:='public.rpc_kq_treasury_snapshot(uuid,text,integer,integer)'::regprocedure;
 old_fragments TEXT[]:=ARRAY[
  'opening JSONB; closing JSONB;',
  $old$month_start:=origin+FLOOR(GREATEST(0,EXTRACT(EPOCH FROM (now()-origin)))/432000)*interval '120 hours';
 period_from:=CASE p_period WHEN 'current' THEN GREATEST(started,month_start) WHEN 'previous' THEN GREATEST(started,month_start-interval '120 hours') ELSE started END;$old$,
  $old$step_seconds:=CASE WHEN p_period='all' THEN 432000*GREATEST(1,CEIL(EXTRACT(EPOCH FROM (period_to-period_from))/432000/1200))::BIGINT ELSE 14400 END;
 WITH buckets AS (
  SELECT GREATEST(period_from,stamp) AS bucket_from,LEAST(period_to,stamp+step_seconds*interval '1 second') AS bucket_to
  FROM generate_series(origin+FLOOR(EXTRACT(EPOCH FROM (period_from-origin))/step_seconds)*step_seconds*interval '1 second',
   period_to,step_seconds*interval '1 second') stamp WHERE period_to>period_from AND stamp<period_to AND stamp+step_seconds*interval '1 second'>period_from
 ), flows AS ($old$,
  $old$'businessStartedAt',origin,
  'period',$old$
 ];
 new_fragments TEXT[]:=ARRAY[
  'cutover TIMESTAMPTZ; month_index BIGINT; previous_start TIMESTAMPTZ; opening JSONB; closing JSONB;',
  $new$cutover:=public.rpc_kq_game_clock_cutover();
 month_index:=FLOOR(public.kq_game_elapsed_seconds(origin,now(),cutover)/432000)::BIGINT;
 month_start:=public.kq_game_elapsed_deadline(origin,month_index*432000,cutover);
 -- The common deadline rounds to a full millisecond. Do not start a month
 -- during the possible sub-millisecond gap between the two clock functions.
 IF month_index>0 AND month_start>now() THEN
  month_index:=month_index-1;
  month_start:=public.kq_game_elapsed_deadline(origin,month_index*432000,cutover);
 END IF;
 previous_start:=public.kq_game_elapsed_deadline(origin,GREATEST(0,month_index-1)*432000,cutover);
 period_from:=CASE p_period WHEN 'current' THEN GREATEST(started,month_start) WHEN 'previous' THEN GREATEST(started,previous_start) ELSE started END;$new$,
  $new$step_seconds:=CASE WHEN p_period='all' THEN 432000*GREATEST(1,CEIL(
  (public.kq_game_elapsed_seconds(origin,period_to,cutover)-public.kq_game_elapsed_seconds(origin,period_from,cutover))/432000/1200))::BIGINT ELSE 14400 END;
 WITH marks AS (
  SELECT CASE WHEN bucket=0 THEN LEAST(origin,period_from)
          ELSE public.kq_game_elapsed_deadline(origin,bucket*step_seconds,cutover) END AS stamp,
         public.kq_game_elapsed_deadline(origin,(bucket+1)*step_seconds,cutover) AS next_stamp
  FROM generate_series(
   GREATEST(0,FLOOR(public.kq_game_elapsed_seconds(origin,period_from,cutover)/step_seconds)::BIGINT-1),
   FLOOR(public.kq_game_elapsed_seconds(origin,period_to,cutover)/step_seconds)::BIGINT
  ) bucket
 ), buckets AS (
  SELECT GREATEST(period_from,stamp) AS bucket_from,LEAST(period_to,next_stamp) AS bucket_to
  FROM marks WHERE period_to>period_from AND stamp<period_to AND next_stamp>period_from
  UNION ALL
  SELECT period_from,period_to WHERE period_to=period_from AND p_period<>'previous'
   AND EXISTS(SELECT 1 FROM public.kq_treasury_journal j
              WHERE j.user_id=p_user_id AND j.occurred_at=period_to AND j.kind<>'opening')
 ), flows AS ($new$,
  $new$'businessStartedAt',origin,'gameClockCutoverAt',cutover,
  'period',$new$
 ];
BEGIN
 SELECT replace(pg_get_functiondef(signature),E'\r\n',E'\n') INTO body;
 IF (SELECT bool_and(strpos(body,fragment)>0) FROM unnest(new_fragments) fragment) THEN RETURN; END IF;
 FOR i IN 1..array_length(old_fragments,1) LOOP
  old_fragment:=old_fragments[i];
  new_fragment:=new_fragments[i];
  IF (length(body)-length(replace(body,old_fragment,'')))/length(old_fragment)<>1 THEN
   RAISE EXCEPTION 'treasury_report_clock_drift: fragment %',i;
  END IF;
  body:=replace(body,old_fragment,new_fragment);
 END LOOP;
 EXECUTE body;
END
$migration$;

COMMIT;
