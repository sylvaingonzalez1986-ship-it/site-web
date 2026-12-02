BEGIN;

-- The same paid hours, leave, shifts and contract dates used by warehouse work.
-- The enclosing equipment lock serializes booking with payroll and other jobs.
CREATE FUNCTION public.kq_irrigation_staff_reason(p_user uuid,staff jsonb,worker jsonb,
 starts timestamptz,finish timestamptz,hours numeric) RETURNS text
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE day_no int:=public.kq_player_work_day(p_user,starts); planned numeric;
BEGIN
 IF worker IS NULL OR worker->>'status' IS DISTINCT FROM 'active'
  OR (worker->>'hiredAt')::timestamptz>starts OR (worker->>'endsAt')::timestamptz<finish
 THEN RETURN 'Contrat indisponible pour ce passage.'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(staff->'payroll') p WHERE (p->>'dueAt')::timestamptz<=starts
   AND (p->>'paidCents')::bigint<(p->>'totalCents')::bigint)
  OR (worker->>'nextPayrollAt')::timestamptz<=starts THEN RETURN 'Paie à régulariser.'; END IF;
 IF (day_no-1)%7>=least(5,(worker->>'weeklyHours')::int/7)
  OR public.kq_player_work_day(p_user,finish)<>day_no
  OR EXISTS(SELECT FROM jsonb_array_elements(worker->'leave') l WHERE day_no BETWEEN (l->>'startDay')::int AND (l->>'endDay')::int)
 THEN RETURN 'Salarié hors service pour ce passage.'; END IF;
 SELECT coalesce(sum((d#>>'{assignment,hours}')::numeric),0) INTO planned FROM jsonb_array_elements(staff->'dayPlans') d
 WHERE d->>'assigneeId'=worker->>'id' AND (d->>'day')::int=day_no;
 IF 7+coalesce((worker->'workDays'->day_no::text->>'extraHours')::numeric,0)
  <hours+planned+coalesce((worker->'workDays'->day_no::text->>'usedHours')::numeric,0)
 THEN RETURN 'Heures disponibles insuffisantes.'; END IF;
 RETURN NULL;
END $$;

CREATE FUNCTION public.kq_irrigation_actor_quote(p_user uuid,plan jsonb,cmd jsonb,at_time timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE actor text:=coalesce(cmd->>'actorId','player'); q jsonb; staff jsonb; worker jsonb; issue text;
BEGIN
 q:=public.kq_warehouse_care_quote(p_user,plan,cmd->>'kind',cmd->'zoneIds',at_time,cmd->>'productCode');
 IF actor='player' THEN RETURN q; END IF;
 SELECT state INTO staff FROM public.kq_staff_accounts WHERE user_id=p_user;
 SELECT e INTO worker FROM jsonb_array_elements(staff->'employees') e WHERE 'employee:'||(e->>'id')=actor;
 issue:=public.kq_irrigation_staff_reason(p_user,staff,worker,at_time,at_time+make_interval(secs=>(q->>'durationSeconds')::int),(q->>'workHours')::numeric);
 IF issue IS NOT NULL THEN
  q:=q||jsonb_build_object('accepted','[]'::jsonb,'durationSeconds',0,'workHours',0,'inputDoses',0,
   'targets',(SELECT jsonb_agg(t||jsonb_build_object('accepted',false,'reason',issue,'waterLitres',0,'inputDoses',0))
     FROM jsonb_array_elements(q->'targets') t));
 END IF;
 RETURN q||jsonb_build_object('quoteKey',md5((q->>'quoteKey')||actor||coalesce(issue,'')));
END $$;

CREATE FUNCTION public.kq_irrigation_charge_staff(p_user uuid,actor text,starts timestamptz,finish timestamptz,hours numeric)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE staff jsonb; worker jsonb; idx int; day_no text:=public.kq_player_work_day(p_user,starts)::text; day_record jsonb; issue text;
BEGIN
 SELECT state INTO staff FROM public.kq_staff_accounts WHERE user_id=p_user FOR UPDATE;
 SELECT e,(ord-1)::int INTO worker,idx FROM jsonb_array_elements(staff->'employees') WITH ORDINALITY AS employees(e,ord)
 WHERE actor='employee:'||(e->>'id');
 issue:=public.kq_irrigation_staff_reason(p_user,staff,worker,starts,finish,hours);
 IF issue IS NOT NULL THEN RETURN issue; END IF;
 day_record:=coalesce(worker->'workDays'->day_no,'{"usedHours":0,"extraHours":0}'::jsonb);
 day_record:=day_record||jsonb_build_object('usedHours',coalesce((day_record->>'usedHours')::numeric,0)+hours);
 worker:=jsonb_set(worker,'{workDays}',coalesce(worker->'workDays','{}'::jsonb)||jsonb_build_object(day_no,day_record));
 UPDATE public.kq_staff_accounts SET state=jsonb_set(staff,ARRAY['employees',idx::text],worker),
  revision=revision+1,updated_at=clock_timestamp() WHERE user_id=p_user;
 RETURN NULL;
END $$;

DO $migration$
DECLARE body text; anchor text; change text;
BEGIN
 body:=pg_get_functiondef('public.kq_warehouse_manual_care_orders(uuid,jsonb)'::regprocedure);
 anchor:=$s$public.kq_warehouse_care_quote(p_user_id,plan,p_command->>'kind',p_command->'zoneIds',at,product)$s$;
 IF length(body)-length(replace(body,anchor,''))<>2*length(anchor) THEN RAISE EXCEPTION 'irrigation quote changed'; END IF;
 body:=replace(body,anchor,'public.kq_irrigation_actor_quote(p_user_id,plan,p_command,at)');
 anchor:=$s$p_command->>'kind','player',(entry->>'runId')$s$;
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'irrigation enqueue changed'; END IF;
 EXECUTE replace(body,anchor,$s$p_command->>'kind',coalesce(p_command->>'actorId','player'),(entry->>'runId')$s$);
 body:=pg_get_functiondef('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)'::regprocedure);
 -- Busy intervals from Personnel, trim and cleaning delay the same actor only.
 FOR anchor,change IN SELECT * FROM (VALUES
  ($s$t->>'employeeId'='player'$s$,$s$t->>'employeeId'=regexp_replace(work.actor,'^employee:','') AND t->'cultureShift' IS DISTINCT FROM 'true'::jsonb AND t->'processingShift' IS DISTINCT FROM 'true'::jsonb$s$),
  ($s$coalesce(s#>>'{actor,id}','player')='player'$s$,$s$coalesce(s#>>'{actor,id}','player')=regexp_replace(work.actor,'^employee:','')$s$),
  ($s$w.actor='player'$s$,$s$w.actor=work.actor$s$),
  ($s$PERFORM public.kq_player_work_charge_at(p_user,(rules->>'workHours')::numeric,starts);$s$,
   $s$IF work.actor='player' THEN
      PERFORM public.kq_player_work_charge_at(p_user,(rules->>'workHours')::numeric,starts);
     ELSE
      issue:=public.kq_irrigation_charge_staff(p_user,work.actor,starts,finish,(rules->>'workHours')::numeric);
      IF issue IS NOT NULL THEN
       UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
       EXIT;
      END IF;
     END IF;$s$)
 ) edits(a,b) LOOP
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'irrigation scheduler changed %',anchor; END IF;
  body:=replace(body,anchor,change);
 END LOOP;
 EXECUTE body;
 body:=pg_get_functiondef('public.rpc_kq_warehouse_care_orders(uuid,jsonb)'::regprocedure);
 anchor:=$s$'network',network,$s$;
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'irrigation snapshot changed'; END IF;
 EXECUTE replace(body,anchor,$s$'network',network,'operators',
   jsonb_build_array(jsonb_build_object('actorId','player','name','Mon personnage'))||
   coalesce((SELECT jsonb_agg(jsonb_build_object('actorId','employee:'||(e->>'id'),'name',e->>'name') ORDER BY e->>'name')
     FROM public.kq_staff_accounts s CROSS JOIN LATERAL jsonb_array_elements(s.state->'employees') e
     WHERE s.user_id=p_user_id AND e->>'status'='active'),'[]'::jsonb),$s$);
END $migration$;
REVOKE ALL ON FUNCTION public.kq_irrigation_staff_reason(uuid,jsonb,jsonb,timestamptz,timestamptz,numeric),
 public.kq_irrigation_actor_quote(uuid,jsonb,jsonb,timestamptz),public.kq_irrigation_charge_staff(uuid,text,timestamptz,timestamptz,numeric)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
