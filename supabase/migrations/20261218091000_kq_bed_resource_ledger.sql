BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional points per planted surface. One R step is (6,3,5,2).
-- Allocate once: R available now + (R-1)+...+1 in a finite slow pool.
-- Neither an extra sowing nor the twelve-N maintenance rule can mint a step.
ALTER TABLE public.kq_living_beds ADD COLUMN resource_ledger jsonb;

CREATE FUNCTION public.kq_resource_step(r int) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('n',6*r,'p',3*r,'k',5*r,'mg',2*r)
$$;

CREATE FUNCTION public.kq_resource_add(a jsonb,b jsonb,signum int DEFAULT 1) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_object_agg(i, (a->>i)::bigint+signum*(b->>i)::bigint)
 FROM unnest(ARRAY['n','p','k','mg']) i
$$;

CREATE FUNCTION public.kq_resource_open(b public.kq_living_beds,legacy boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 v jsonb:=public.kq_resource_step(b.reserve);
 s jsonb:=public.kq_resource_step(b.reserve*(b.reserve-1)/2);
 z jsonb:=public.kq_resource_step(0);
 obs jsonb:='{"p":0,"k":0}';
 cycle jsonb; e jsonb; m jsonb; i text; n_cursor text; mg_seen bigint:=0;
BEGIN
 IF legacy THEN
  -- Never grant historical P/K totals. A surviving active checkpoint has
  -- its own provable cursor and remaining balance, including earlier doses.
  obs:=public.kq_bed_mulch_nutrients(b,statement_timestamp())->'returned';
  obs:=jsonb_build_object('p',obs->'p','k',obs->'k');
  SELECT state->'cultureCycle' INTO cycle FROM public.kq_runs
   WHERE id=b.active_run AND user_id=b.user_id AND warehouse_zone_id=b.zone_id;
  IF jsonb_typeof(cycle->'events')='array' THEN
   FOR e IN SELECT value FROM jsonb_array_elements(cycle->'events') LOOP
    FOREACH i IN ARRAY ARRAY['n','p','k','mg'] LOOP
     m:=CASE i WHEN 'n' THEN e->'rootNitrogen' WHEN 'mg' THEN e->'rootMg' ELSE e->'rootPK'->i END;
     IF NOT coalesce(m->>'remaining' ~ '^[0-9]{1,9}$',false) THEN CONTINUE; END IF;
     v:=jsonb_set(v,ARRAY[i],to_jsonb((m->>'remaining')::int));
     IF i='n' THEN n_cursor:=m->>'lastDoseAt';
     ELSIF i='mg' THEN mg_seen:=coalesce((m->>'observedReturn')::bigint,0);
     ELSE obs:=jsonb_set(obs,ARRAY[i],coalesce(m->'observedReturn',obs->i)); END IF;
    END LOOP;
   END LOOP;
  END IF;
 END IF;
 RETURN jsonb_build_object('version',1,'legacy',legacy,'opening',public.kq_resource_add(v,s),
  'available',v,'slow',s,'nextStep',greatest(0,b.reserve-1),'plant',z,'exports',z,
  'inputs',z,'observed',obs,'lastDoseAt',n_cursor,'mgSeen',mg_seen,
  'mycoTakenP',0,'savedN',0,'surfaceTakenN',0,'compostSteps',0);
END $$;

-- A ledger-only write, including the opening migration, is never a care
-- action. In particular it must not advance the wall-clock colony day and
-- indirectly settle habitat at a time later than an overdue root reading.
DO $guard$
DECLARE fn regprocedure:=to_regprocedure('public.kq_bed_colony_checkpoint()');
 body text; needle text:=$a$IF TG_OP='INSERT' THEN$a$;
BEGIN
 IF fn IS NOT NULL THEN
  body:=pg_get_functiondef(fn);
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_resource_colony_drift'; END IF;
  EXECUTE replace(body,needle,$a$IF TG_OP='UPDATE' AND NEW.resource_ledger IS DISTINCT FROM OLD.resource_ledger
   AND NEW.revision=OLD.revision THEN RETURN NEW; END IF;
  $a$||needle);
 END IF;
END $guard$;
UPDATE public.kq_living_beds b SET resource_ledger=public.kq_resource_open(b,true);
ALTER TABLE public.kq_living_beds ALTER COLUMN resource_ledger SET NOT NULL;

CREATE FUNCTION public.kq_resource_valid(j jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT coalesce(j->>'version'='1' AND
  public.kq_resource_add(j->'opening',j->'inputs') =
  public.kq_resource_add(public.kq_resource_add(j->'available',j->'slow'),
                         public.kq_resource_add(public.kq_resource_add(j->'plant',j->'exports'),
                          jsonb_build_object('n',j->'savedN','p',0,'k',0,'mg',0)))
  AND (j->>'savedN')::bigint>=0 AND (j->>'savedN')::bigint%12=0
  AND (SELECT bool_and(coalesce((j->bucket->>i)::bigint>=0,false))
       FROM unnest(ARRAY['opening','inputs','available','slow','plant','exports']) bucket
       CROSS JOIN unnest(ARRAY['n','p','k','mg']) i),false)
$$;
ALTER TABLE public.kq_living_beds ADD CONSTRAINT kq_resource_conservation
 CHECK(public.kq_resource_valid(resource_ledger));

CREATE FUNCTION public.kq_resource_pending(b public.kq_living_beds,t timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object(
 'n',(SELECT 8*coalesce(sum(doses),0) FROM public.kq_root_n_deliveries
  WHERE run_id=b.active_run AND delivered_at<=t
  AND (b.resource_ledger->>'lastDoseAt' IS NULL OR delivered_at>(b.resource_ledger->>'lastDoseAt')::timestamptz)),
 'mg',(SELECT greatest(0,3*coalesce(sum(doses),0)-(b.resource_ledger->>'mgSeen')::bigint)
  FROM public.kq_root_mg_deliveries WHERE run_id=b.active_run AND delivered_at<=t),
 'p',0,'k',0)
$$;

CREATE FUNCTION public.kq_bed_resource_transition() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j jsonb; v jsonb; s jsonb; earned jsonb; i text; step int;
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.resource_ledger:=public.kq_resource_open(NEW,false);
  RETURN NEW;
 END IF;
 j:=OLD.resource_ledger;
 v:=j->'available'; s:=j->'slow';
 IF OLD.active_run IS NOT NULL AND NEW.active_run IS NULL THEN
  -- Receipts delivered after the final root sample remain in this bed.
  earned:=public.kq_resource_pending(OLD,'infinity');
  v:=public.kq_resource_add(v,earned);
  j:=j||jsonb_build_object('inputs',public.kq_resource_add(j->'inputs',earned),
   'exports',public.kq_resource_add(j->'exports',j->'plant'),'plant',public.kq_resource_step(0),
   'lastDoseAt',NULL,'mgSeen',0);
  -- Only a completed crop unlocks the next tranche. Early access to P
  -- reduces what can be released later. No benefit for cancelling.
  IF NEW.cycles=OLD.cycles+1 THEN
   step:=(j->>'nextStep')::int;
   earned:=public.kq_resource_step(step);
   FOREACH i IN ARRAY ARRAY['n','p','k','mg'] LOOP
    earned:=jsonb_set(earned,ARRAY[i],to_jsonb(least((s->>i)::bigint,(earned->>i)::bigint)));
   END LOOP;
   s:=public.kq_resource_add(s,earned,-1);
   v:=public.kq_resource_add(v,earned);
   j:=j||jsonb_build_object('nextStep',greatest(0,step-1));
   -- The external surface sub-account has already been debited by the
   -- nitrogen settlement trigger. Maintenance is locked, never spendable.
   IF NEW.nitrogen_last_saved AND NEW.nitrogen_absorbed=OLD.nitrogen_absorbed+12 THEN
    j:=jsonb_set(j,'{inputs,n}',to_jsonb((j#>>'{inputs,n}')::bigint+12));
    j:=jsonb_set(j,'{savedN}',to_jsonb((j->>'savedN')::bigint+12));
   END IF;
  END IF;
 ELSIF OLD.active_run IS NULL AND NEW.active_run IS NOT NULL THEN
  j:=j||jsonb_build_object('mycoTakenP',0);
 END IF;
 -- Mature purchased compost only. Recycling raises the agronomic index,
 -- never a duplicate mineral grant on top of existing mulch returns.
 IF OLD.feed_ready_at IS NOT NULL AND OLD.feed_ready_at IS DISTINCT FROM NEW.feed_ready_at
    AND OLD.feed_credit=2 AND NEW.reserve>OLD.reserve THEN
  earned:=public.kq_resource_step(2);
  v:=public.kq_resource_add(v,earned);
  j:=j||jsonb_build_object('inputs',public.kq_resource_add(j->'inputs',earned),
   'compostSteps',(j->>'compostSteps')::bigint+2);
 END IF;
 NEW.resource_ledger:=j||jsonb_build_object('available',v,'slow',s);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzzzz_bed_resources BEFORE INSERT OR UPDATE OF active_run,feed_ready_at
 ON public.kq_living_beds FOR EACH ROW EXECUTE FUNCTION public.kq_bed_resource_transition();

-- Release before the foreign-key cascades erase the remaining N and Mg
-- receipts. A BEFORE DELETE trigger must return OLD to allow deletion.
-- No dependency on the names of PostgreSQL's referential-integrity triggers.
DO $apply$
DECLARE fn regprocedure:='public.kq_living_bed_finish()'::regprocedure;
 body text:=pg_get_functiondef(fn); needle text:='RETURN NULL;';
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_resource_finish_drift'; END IF;
 EXECUTE replace(body,needle,$s$IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NULL;$s$);
END $apply$;
DROP TRIGGER kq_living_bed_deleted_run ON public.kq_runs;
CREATE TRIGGER kq_living_bed_deleted_run BEFORE DELETE ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_living_bed_finish();

-- Paid cumulative host access for the current run. Replaced by the food web.
CREATE FUNCTION public.kq_bed_resource_access(b public.kq_living_beds,t timestamptz)
RETURNS int LANGUAGE sql STABLE SET search_path='' AS $$ SELECT 0 $$;

-- Keep the existing guards, delivery windows, stress and surface-N debit.
-- Source each first reading from the persisted stock. In a single catch-up
-- statement earlier NEW stages already contain the authoritative debit.
DO $apply$
DECLARE body text; target text; a text; b text;
BEGIN
 FOR target,a,b IN SELECT * FROM (VALUES
 ('nitrogen','AND NOT (bed.mulch_reactive AND EXISTS','AND NOT ((bed.mulch_reactive OR coalesce(bed.topdress_reactive,false)) AND EXISTS'),
 ('pk','IF b.mulch_reactive AND EXISTS','IF (b.mulch_reactive OR coalesce(b.topdress_reactive,false)) AND EXISTS'),
 ('nitrogen','initial_reserve*6', $s$(bed.resource_ledger#>>'{available,n}')::int$s$),
 ('nitrogen','THEN OLD.state#>ARRAY','THEN NEW.state#>ARRAY'),
 ('mg','THEN OLD.state#>ARRAY','THEN NEW.state#>ARRAY'),
 ('mg','SELECT b.reserve INTO initial_reserve',$s$SELECT (b.resource_ledger#>>'{available,mg}')::int INTO initial_reserve$s$),
 ('mg','initial_reserve*2','initial_reserve'),
 ('pk','THEN OLD.state#>ARRAY','THEN NEW.state#>ARRAY'),
 ('pk','blocked boolean;', 'blocked boolean; j jsonb; advance int; used int:=0;'),
 ('pk',$s$p:=public.kq_root_pk_balance(b.reserve*3,(totals->>'p')::bigint,previous->'p',$s$,
 $s$j:=b.resource_ledger;
  IF i=0 THEN
   previous:=jsonb_build_object(
    'p',jsonb_build_object('remaining',j#>'{available,p}','observedReturn',j#>'{observed,p}'),
    'k',jsonb_build_object('remaining',j#>'{available,k}','observedReturn',j#>'{observed,k}'));
  END IF;
  -- A legacy baseline may postdate an overdue checkpoint. Never rewind it.
  totals:=jsonb_build_object('p',greatest((totals->>'p')::bigint,(previous#>>'{p,observedReturn}')::bigint),
                             'k',greatest((totals->>'k')::bigint,(previous#>>'{k,observedReturn}')::bigint));
  advance:=0;
  IF NOT blocked AND (j#>>'{slow,p}')::int>used
    AND (previous#>>'{p,remaining}')::bigint+(totals->>'p')::bigint-(previous#>>'{p,observedReturn}')::bigint
        < (ARRAY[1,3,5,4])[i+1]
    AND public.kq_bed_resource_access(b,t)>(j->>'mycoTakenP')::int+used THEN
   advance:=1;
   previous:=jsonb_set(previous,'{p,remaining}',to_jsonb((previous#>>'{p,remaining}')::bigint+advance));
  END IF;
  p:=public.kq_root_pk_balance(0,(totals->>'p')::bigint,previous->'p',$s$),
 ('pk','kq_root_pk_balance(b.reserve*5','kq_root_pk_balance(0'),
 ('pk','IF p IS NOT NULL AND k IS NOT NULL THEN',$s$IF p IS NOT NULL AND k IS NOT NULL THEN
   p:=p||jsonb_build_object('mycoTaken',advance);
   used:=used+advance;$s$)
 ) edits(fn,search,repl)
 LOOP
  target:='public.kq_root_'||target||'_checkpoint()';
  body:=pg_get_functiondef(target::regprocedure);
  IF length(body)-length(replace(body,a,''))<>length(a)*(CASE WHEN a='initial_reserve*2' THEN 2 ELSE 1 END)
   THEN RAISE EXCEPTION 'kq_resource_drift: % / %',target,a; END IF;
  EXECUTE replace(body,a,b);
 END LOOP;
END $apply$;

-- Runs after all three reading triggers and before release at the dryer.
-- Mutating an old event or retrying a save never produces a second transfer.
CREATE FUNCTION public.kq_resource_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 idx int; e jsonb; i text; m jsonb; j jsonb; extra int; credit bigint; surface int;
BEGIN
 IF OLD.campaign_id IS NOT NULL OR current_setting('kq.culture_cycle_settling',true) IS DISTINCT FROM OLD.id::text
 OR OLD.state#>'{cultureCycle,rootNitrogenVersion}' IS DISTINCT FROM '1'::jsonb THEN RETURN NEW; END IF;
 FOR idx IN 0..3 LOOP
  e:=NEW.state#>ARRAY['cultureCycle','events',idx::text];
  IF OLD.state#>>ARRAY['cultureCycle','events',idx::text,'status'] IS DISTINCT FROM 'upcoming'
   OR OLD.state#>ARRAY['cultureCycle','events',idx::text,'rootNitrogen'] IS NOT NULL
   OR e->>'status' IS DISTINCT FROM 'available' OR e->'rootNitrogen' IS NULL THEN CONTINUE; END IF;
  IF j IS NULL THEN
   SELECT resource_ledger INTO j FROM public.kq_living_beds
    WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id FOR UPDATE;
   IF NOT FOUND THEN RETURN NEW; END IF;
  END IF;
  FOREACH i IN ARRAY ARRAY['n','p','k','mg'] LOOP
   IF (i IN ('p','k') AND OLD.state#>'{cultureCycle,rootPKVersion}' IS DISTINCT FROM '1'::jsonb)
    OR (i='mg' AND OLD.state#>'{cultureCycle,rootMgVersion}' IS DISTINCT FROM '1'::jsonb) THEN CONTINUE; END IF;
   m:=CASE i WHEN 'n' THEN e->'rootNitrogen' WHEN 'mg' THEN e->'rootMg' ELSE e->'rootPK'->i END;
   IF m IS NULL THEN CONTINUE; END IF;
   extra:=CASE WHEN i='p' THEN (m->>'mycoTaken')::int ELSE 0 END;
   IF (m->>'availableBefore')::bigint IS DISTINCT FROM (j#>>ARRAY['available',i])::bigint+extra
    THEN RAISE EXCEPTION 'kq_resource_desync %',i; END IF;
   surface:=coalesce((m->>'surfaceTaken')::int,0);
   credit:=(m->>'credited')::bigint+surface;
   j:=jsonb_set(j,ARRAY['inputs',i],to_jsonb((j#>>ARRAY['inputs',i])::bigint+credit));
   j:=jsonb_set(j,ARRAY['plant',i],to_jsonb((j#>>ARRAY['plant',i])::bigint+(m->>'taken')::bigint));
   j:=jsonb_set(j,ARRAY['available',i],m->'remaining');
   IF i='n' THEN
    j:=j||jsonb_build_object('lastDoseAt',m->'lastDoseAt','surfaceTakenN',(j->>'surfaceTakenN')::bigint+surface);
   ELSIF i='mg' THEN j:=jsonb_set(j,'{mgSeen}',m->'observedReturn');
   ELSE j:=jsonb_set(j,ARRAY['observed',i],m->'observedReturn');
   END IF;
   IF extra>0 THEN
    j:=jsonb_set(j,'{slow,p}',to_jsonb((j#>>'{slow,p}')::int-extra));
    j:=jsonb_set(j,'{mycoTakenP}',to_jsonb((j->>'mycoTakenP')::int+extra));
   END IF;
  END LOOP;
 END LOOP;
 IF j IS NOT NULL THEN
  UPDATE public.kq_living_beds SET resource_ledger=j
   WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzzz_resource_checkpoint BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_resource_checkpoint();

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_resources;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_resources(p_user); b public.kq_living_beds;
 j jsonb; delta jsonb; totals jsonb; i text; balance jsonb; at_time timestamptz:=statement_timestamp();
BEGIN
 FOR b IN SELECT * FROM public.kq_living_beds WHERE user_id=p_user LOOP
  IF (base->'beds') ? b.zone_id THEN
   -- Read-only projection. Keep the sealed cursors on the row unchanged
   -- so an earlier, overdue stage can never spend a later delivery.
   j:=b.resource_ledger;
   delta:=public.kq_resource_pending(b,at_time);
   totals:=base#>ARRAY['beds',b.zone_id,'mulchNutrients','returned'];
   FOREACH i IN ARRAY ARRAY['p','k'] LOOP
    balance:=public.kq_root_pk_balance(0,(totals->>i)::bigint,
     jsonb_build_object('remaining',j->'available'->i,'observedReturn',j->'observed'->i),0,at_time,true);
    IF balance IS NOT NULL THEN
     delta:=jsonb_set(delta,ARRAY[i],balance->'credited');
     j:=jsonb_set(j,ARRAY['observed',i],balance->'observedReturn');
    END IF;
   END LOOP;
   IF b.feed_ready_at<=at_time AND b.feed_credit=2 THEN
    delta:=public.kq_resource_add(delta,public.kq_resource_step(2));
    j:=j||jsonb_build_object('compostSteps',(j->>'compostSteps')::bigint+2);
   END IF;
   j:=j||jsonb_build_object('available',public.kq_resource_add(j->'available',delta),
    'inputs',public.kq_resource_add(j->'inputs',delta),'projected',true);
   base:=jsonb_set(base,ARRAY['beds',b.zone_id,'resources'],j-ARRAY['lastDoseAt','mgSeen']);
  END IF;
 END LOOP;
 RETURN base;
END $$;
REVOKE ALL ON FUNCTION public.kq_resource_step(int),public.kq_resource_add(jsonb,jsonb,int),
 public.kq_resource_open(public.kq_living_beds,boolean),public.kq_resource_valid(jsonb),
 public.kq_resource_pending(public.kq_living_beds,timestamptz),
 public.kq_bed_resource_transition(),public.kq_bed_resource_access(public.kq_living_beds,timestamptz),
 public.kq_resource_checkpoint(),public.kq_living_bed_snapshot_before_resources(uuid),
 public.kq_living_bed_snapshot(uuid) FROM PUBLIC, anon, authenticated, service_role;

-- A new topdress accumulates exposure on the same six-hour habitat slots
-- as decomposers (including rest). Preserve the contracted curve of all
-- pre-existing deposits: their past water series cannot be reconstructed.
ALTER TABLE public.kq_living_beds ADD COLUMN topdress_reactive boolean;
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN topdress_work jsonb;

CREATE FUNCTION public.kq_bed_topdress_work(h public.kq_bed_habitat_history,
 b public.kq_living_beds,t timestamptz,dry boolean,steps int)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE total numeric:=0; exposure numeric; surface int;
BEGIN
 -- Multi-slot droughts have no favourable exposure, regardless of cadence.
 IF b.topdress_reactive IS NOT TRUE OR t<=b.topdress_since OR steps<>1 OR dry THEN RETURN h; END IF;
 surface:=(h.pockets#>>'{water,0}')::int;
 IF surface IS NULL OR surface<42 OR surface>=90 OR public.kq_bed_habitat_air(coalesce((b.mix#>>'{profile,air}')::int,50),surface)<30 THEN RETURN h; END IF;
 IF (h.topdress_work->>'since')::timestamptz=b.topdress_since THEN
  IF (h.topdress_work->>'at')::timestamptz>=t THEN RETURN h; END IF;
  total:=(h.topdress_work->>'wet')::numeric;
 END IF;
 exposure:=least(21600,greatest(0,public.kq_game_elapsed_seconds(
  greatest(b.topdress_since,CASE WHEN total>0 THEN (h.topdress_work->>'at')::timestamptz END),
  t,public.rpc_kq_game_clock_cutover())));
 h.topdress_work:=jsonb_build_object('since',b.topdress_since,'at',t,'wet',total+exposure);
 RETURN h;
END $$;

CREATE FUNCTION public.kq_topdress_elapsed(b public.kq_living_beds,t timestamptz,cut timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history; r public.kq_runs;
 elapsed numeric:=public.kq_game_elapsed_seconds(b.topdress_since,t,cut); wet numeric:=0;
BEGIN
 IF b.topdress_reactive IS NOT TRUE OR b.topdress_since>=t THEN RETURN elapsed; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
 IF FOUND THEN
  IF h.closed_at IS NOT NULL THEN
   h:=public.kq_bed_rest_project(h,b,t);
  ELSIF b.active_run=h.run_id THEN
   SELECT * INTO r FROM public.kq_runs WHERE id=h.run_id AND user_id=b.user_id AND warehouse_zone_id=b.zone_id;
   IF FOUND THEN h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),t); END IF;
  END IF;
  IF (h.topdress_work->>'since')::timestamptz=b.topdress_since AND (h.topdress_work->>'at')::timestamptz<=t THEN
   wet:=(h.topdress_work->>'wet')::numeric;
  END IF;
 END IF;
 -- Game coefficients: base ageing at 25%, plus 75% during confirmed moist
 -- surface intervals. No credit for unknown water before the first crop.
 RETURN (elapsed+3*least(elapsed,wet))/4;
END $$;

DO $apply$
DECLARE fn regprocedure; body text; a text; z text;
BEGIN
 FOR fn,a,z IN SELECT * FROM (VALUES
 ('public.kq_bed_topdress_layer(public.kq_living_beds,timestamptz)'::regprocedure,
  'public.kq_game_elapsed_seconds(b.topdress_since,p_at,c.cutover)',
  'public.kq_topdress_elapsed(b,p_at,c.cutover)'),
 ('public.kq_medium_before_individual_relocation(uuid,uuid,jsonb)'::regprocedure,
  'IF b.topdress_until>at_time THEN',
  $s$IF b.topdress_until>at_time OR (b.topdress_code IS NOT NULL AND
    coalesce((public.kq_bed_topdress_layer(b,at_time)->>'decomposedPercent')::int,0)<100) THEN$s$),
 ('public.kq_medium_before_individual_relocation(uuid,uuid,jsonb)'::regprocedure,
  'SET topdress_code=material,','SET topdress_reactive=true,topdress_code=material,')
 ) changes(f,x,y)
 LOOP
  body:=pg_get_functiondef(fn);
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_topdress_resource_drift % %',fn,a; END IF;
  EXECUTE replace(body,a,z);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_topdress_work(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int),
 public.kq_topdress_elapsed(public.kq_living_beds,timestamptz,timestamptz) FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
