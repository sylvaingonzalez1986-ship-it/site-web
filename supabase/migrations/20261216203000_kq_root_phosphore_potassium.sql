BEGIN;
SET LOCAL lock_timeout='5s';

-- Guard history after either replacement or removal of a cover. The aggregate
-- returned counters are not a time series and must not be used back in time.
ALTER TABLE public.kq_living_beds ADD COLUMN mulch_pk_changed_at timestamptz;
CREATE FUNCTION public.kq_mark_mulch_pk_change() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF (NEW.mulch_code,NEW.mulch_since) IS DISTINCT FROM (OLD.mulch_code,OLD.mulch_since) THEN
  NEW.mulch_pk_changed_at:=clock_timestamp();
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzz_mulch_pk_time BEFORE UPDATE OF mulch_code,mulch_since ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_mark_mulch_pk_change();

-- Fictional points: sample the same cumulative return exactly once per stage.
-- The initial cumulative total is the baseline, not a second credit at sowing.
CREATE FUNCTION public.kq_root_pk_balance(p_initial int,p_total bigint,p_previous jsonb,
 p_demand int,p_at timestamptz,p_blocked boolean) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 before_points bigint:=coalesce((p_previous->>'remaining')::bigint,p_initial);
 last_return bigint:=coalesce((p_previous->>'observedReturn')::bigint,p_total);
 credit bigint; taken bigint; streak int;
 active boolean:=coalesce((p_previous->>'deficiencyActive')::boolean,false);
 state_label text;
BEGIN
 IF p_total IS NULL OR p_total<0 OR p_total>1000000000 OR p_total<last_return THEN RETURN NULL; END IF;
 credit:=p_total-last_return;
 IF p_blocked THEN
  taken:=0; streak:=0; state_label:='access-limited';
 ELSE
  taken:=least(p_demand,before_points+credit);
  IF taken<p_demand THEN
   streak:=least(2,1+coalesce((p_previous->>'shortStreak')::int,0));
   active:=active OR streak>=2;
   state_label:=CASE WHEN active THEN 'deficient' ELSE 'short' END;
  ELSE
   streak:=0; state_label:=CASE WHEN active THEN 'recovering' ELSE 'covered' END;
   active:=false;
  END IF;
 END IF;
 RETURN jsonb_build_object('at',p_at,'demand',p_demand,'availableBefore',before_points,'credited',credit,
  'taken',taken,'remaining',before_points+credit-taken,'shortStreak',streak,
  'deficiencyActive',active,'status',state_label,'observedReturn',p_total);
END $$;

CREATE FUNCTION public.kq_root_pk_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 i int; e jsonb; existing jsonb; previous jsonb; n jsonb; t timestamptz;
 b public.kq_living_beds%rowtype; totals jsonb; p jsonb; k jsonb; blocked boolean;
BEGIN
 IF OLD.campaign_id IS NOT NULL OR OLD.state#>'{cultureCycle,rootPKVersion}' IS DISTINCT FROM '1'::jsonb
  OR jsonb_typeof(NEW.state#>'{cultureCycle,events}') IS DISTINCT FROM 'array' THEN RETURN NEW; END IF;
 IF jsonb_array_length(NEW.state#>'{cultureCycle,events}')<>5 THEN RETURN NEW; END IF;
 NEW.state:=jsonb_set(NEW.state,'{cultureCycle,rootPKVersion}','1'::jsonb);
 FOR i IN 0..3 LOOP
  existing:=OLD.state#>ARRAY['cultureCycle','events',i::text,'rootPK'];
  IF existing IS NOT NULL THEN
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootPK'],existing);
   CONTINUE;
  END IF;
  NEW.state:=NEW.state #- ARRAY['cultureCycle','events',i::text,'rootPK'];
  IF current_setting('kq.culture_cycle_settling',true) IS DISTINCT FROM OLD.id::text
    OR (OLD.state#>>ARRAY['cultureCycle','events',i::text,'status']) IS DISTINCT FROM 'upcoming' THEN CONTINUE; END IF;
  e:=NEW.state#>ARRAY['cultureCycle','events',i::text];
  n:=e->'rootNitrogen';
  IF (e->>'status') IS DISTINCT FROM 'available' OR n IS NULL THEN CONTINUE; END IF;
  t:=(n->>'at')::timestamptz;
  SELECT bed.* INTO b FROM public.kq_living_beds bed
   WHERE bed.user_id=OLD.user_id AND bed.zone_id=OLD.warehouse_zone_id AND bed.active_run=OLD.id;
  IF NOT FOUND OR t IS NULL OR b.mulch_pk_changed_at>t OR b.mulch_since>t THEN CONTINUE; END IF;
  IF b.mulch_reactive AND EXISTS(SELECT FROM public.kq_bed_habitat_history h
   WHERE h.user_id=b.user_id AND h.zone_id=b.zone_id AND h.run_id=OLD.id
    AND (h.since>t OR h.closed_at IS NOT NULL OR h.slot*21600::numeric>
    public.kq_game_elapsed_seconds(h.since,t,public.rpc_kq_game_clock_cutover()))) THEN CONTINUE; END IF;
  previous:=CASE WHEN i>0 THEN OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootPK'] END;
  IF i>0 AND previous IS NULL THEN CONTINUE; END IF;
  totals:=public.kq_bed_mulch_nutrients(b,t)->'returned';
  blocked:=n->>'status'='access-limited';
  p:=public.kq_root_pk_balance(b.reserve*3,(totals->>'p')::bigint,previous->'p',(ARRAY[1,3,5,4])[i+1],t,blocked);
  k:=public.kq_root_pk_balance(b.reserve*5,(totals->>'k')::bigint,previous->'k',(ARRAY[1,4,6,6])[i+1],t,blocked);
  IF p IS NOT NULL AND k IS NOT NULL THEN
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootPK'],jsonb_build_object('p',p,'k',k));
  END IF;
 END LOOP;
 NEW.state:=NEW.state#-'{cultureCycle,events,4,rootPK}';
 RETURN NEW;
END $$;
-- Runs after the authoritative nitrogen checkpoint: shared habitat decision,
-- independent balances. Mycorrhizal P is not a second supply.
CREATE TRIGGER kq_zzz_root_pk_checkpoint BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_root_pk_checkpoint();
REVOKE ALL ON FUNCTION public.kq_mark_mulch_pk_change(), public.kq_root_pk_balance(int,bigint,jsonb,int,timestamptz,boolean),
 public.kq_root_pk_checkpoint() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
