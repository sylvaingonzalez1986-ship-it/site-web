BEGIN;

ALTER TABLE public.kq_warehouse_cleaning_work ADD COLUMN care_resolved_at timestamptz;

DO $migration$
DECLARE
 body text;
 anchor text;
 edit record;
BEGIN
 body:=replace(pg_get_functiondef('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)'::regprocedure),chr(13),'');
 FOR edit IN SELECT * FROM (VALUES
  ($old$origin timestamptz; busy_until timestamptz;$old$,
   $new$origin timestamptz; busy_until timestamptz; deadline timestamptz;$new$),
  ($old$WHERE w.user_id=p_user;
 LOOP
  SELECT * INTO work$old$,
   $new$WHERE w.user_id=p_user;
 <<missions>>
 LOOP
  SELECT * INTO work$new$),
  ($old$-- The existing work ledger retains two weeks. Very old assignments resume
  -- within the current available accounting window.
  starts:=greatest(work.queued_at,available_at,p_at-interval '24 hours');$old$,
   $new$-- The same order has the same candidate slots after every reconnection.
  -- A visit can start within 24 real hours of being queued.
  starts:=greatest(work.queued_at,available_at);
  deadline:=work.queued_at+interval '24 hours';$new$),
  ($old$   EXIT WHEN starts>p_at OR (starts=p_at AND NOT p_dispatch);$old$,
   $new$   IF starts>deadline AND deadline<=p_at THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',
     reason='Aucun créneau disponible dans les 24 heures suivant la demande.',care_resolved_at=deadline
     WHERE user_id=p_user AND request_key=work.request_key;
    CONTINUE missions;
   END IF;
   EXIT WHEN starts>p_at OR (starts=p_at AND NOT p_dispatch);$new$),
  ($old$IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
    EXIT;$old$,
   $new$IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue,care_resolved_at=starts
     WHERE user_id=p_user AND request_key=work.request_key;
    EXIT;$new$),
  ($old$IF issue IS NOT NULL THEN
       UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
       EXIT;$old$,
   $new$IF issue IS NOT NULL THEN
       UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue,care_resolved_at=starts
        WHERE user_id=p_user AND request_key=work.request_key;
       EXIT;$new$),
  ($old$IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
   END IF;$old$,
   $new$IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue,care_resolved_at=settled_at
     WHERE user_id=p_user AND request_key=work.request_key;
   END IF;$new$),
  ($old$  IF issue IS NOT NULL THEN
   UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
  END IF;$old$,
   $new$  -- Keep structural failures visible immediately. Water and recent doses
  -- are rechecked at the actual work slot, since those states can change.
  IF issue IN ('Culture terminée ou remplacée','Passage bloqué. Vérifie le plan enregistré.') THEN
   UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue,care_resolved_at=p_at
    WHERE user_id=p_user AND request_key=work.request_key;
  END IF;$new$)
 ) changes(before_text,after_text) LOOP
  IF length(body)-length(replace(body,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'irrigation_manual_timeline_anchor: %',edit.before_text; END IF;
  body:=replace(body,edit.before_text,edit.after_text);
 END LOOP;
 EXECUTE body;

 body:=pg_get_functiondef('public.kq_irrigation_manual_history()'::regprocedure);
 anchor:=$old$CASE WHEN NEW.care_status='completed' THEN NEW.ends_at ELSE clock_timestamp() END,$old$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'irrigation_manual_history_anchor'; END IF;
 EXECUTE replace(body,anchor,$new$coalesce(NEW.care_resolved_at,
    CASE WHEN NEW.starts_at IS NOT NULL AND NEW.care_status IN ('completed','blocked') THEN NEW.ends_at END,
    clock_timestamp()),$new$);

 -- The Personnel snapshot feeds the application transaction that compacts past
 -- workdays and removes old plans. Settle the queue before it can drop either.
 body:=pg_get_functiondef('public.rpc_kq_staff_snapshot(uuid)'::regprocedure);
 anchor:=$old$ RETURN public.kq_staff_snapshot(p_user_id);$old$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor)
  OR position('pg_advisory_xact_lock' IN split_part(body,anchor,1))=0
  THEN RAISE EXCEPTION 'irrigation_staff_timeline_anchor'; END IF;
 EXECUTE replace(body,anchor,$new$ IF EXISTS(SELECT FROM public.kq_warehouse_cleaning_work
  WHERE user_id=p_user_id AND care_status IN ('queued','active')) THEN
  PERFORM public.kq_warehouse_care_settle(p_user_id,
   (SELECT state FROM public.kq_warehouse_layouts WHERE user_id=p_user_id),clock_timestamp(),false);
 END IF;
 RETURN public.kq_staff_snapshot(p_user_id);$new$);
END $migration$;

COMMIT;
