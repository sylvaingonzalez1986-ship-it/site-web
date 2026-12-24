BEGIN;
SET LOCAL lock_timeout='5s';

-- Accumulate exposure on the existing habitat clock, including its compact
-- dry-tail branch. NULL means a crop already in flight at upgrade time.
-- One private, bounded-size set of counters: dry / too wet / insufficient air.
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN root_exposure int[];

-- A period ends at the server's dated balance. Subtract the preceding
-- cumulative observation; never count a sample twice when catching up.
CREATE FUNCTION public.kq_root_period_v1(h public.kq_bed_habitat_history, prior jsonb,
 t timestamptz, water numeric, air int, first_period boolean) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 offset_slot int:=coalesce((prior#>>'{access,period,slot}')::int,0);
 n int:=h.slot-offset_slot;
 dry int:=h.root_exposure[1]-coalesce((prior#>>'{access,period,totals,0}')::int,0);
 wet int:=h.root_exposure[2]-coalesce((prior#>>'{access,period,totals,1}')::int,0);
 low_air int:=h.root_exposure[3]-coalesce((prior#>>'{access,period,totals,2}')::int,0);
BEGIN
 IF h.root_exposure IS NULL OR (NOT first_period AND prior#>'{access,period}' IS NULL)
    OR least(n,dry,wet,low_air)<0 OR dry+wet+low_air>n THEN RETURN NULL; END IF;
 -- Include the current fraction of a habitat slot only if the closing
 -- instant is not already represented by a full tick.
 IF n=0 OR public.kq_game_elapsed_seconds(h.since,t,public.rpc_kq_game_clock_cutover())>h.slot*21600::numeric THEN
  n:=n+1;
  IF water<42 THEN dry:=dry+1;
  ELSIF water>=90 THEN wet:=wet+1;
  ELSIF air<30 THEN low_air:=low_air+1; END IF;
 END IF;
 RETURN jsonb_build_object('slot',h.slot,'totals',h.root_exposure,'open',n-dry-wet-low_air,
  'samples',n,'dry',dry,'wet',wet,'lowAir',low_air);
END $$;

-- Split each element's potential over the observed interval. Round once,
-- not on every tick. Unused capacity is not a debit or a deficiency.
CREATE FUNCTION public.kq_root_capacity_v1(need int, period jsonb, blocked boolean)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN period IS NOT NULL THEN round(need::numeric*(period->>'open')::int/(period->>'samples')::int)::int
  WHEN blocked THEN 0 ELSE need END
$$;

CREATE FUNCTION public.kq_root_period_balance_v1(initial_points int,total bigint,prior jsonb,need int,
 t timestamptz,blocked boolean,period jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE capacity int:=public.kq_root_capacity_v1(need,period,blocked); balance jsonb;
BEGIN
 IF period IS NULL THEN RETURN public.kq_root_pk_balance(initial_points,total,prior,need,t,blocked); END IF;
 balance:=public.kq_root_pk_balance(initial_points,total,prior,capacity,t,capacity=0);
 IF balance IS NULL OR capacity=need THEN RETURN balance; END IF;
 -- A stock shortage below the accessible share remains a genuine shortfall.
 IF (balance->>'taken')::int<capacity THEN
  RETURN balance||jsonb_build_object('demand',need,'accessLimit',capacity);
 END IF;
 RETURN balance||jsonb_build_object('demand',need,'accessLimit',capacity,'status','access-limited',
  'shortStreak',0,'deficiencyActive',coalesce((prior->>'deficiencyActive')::boolean,false));
END $$;
REVOKE ALL ON FUNCTION
 public.kq_root_period_v1(public.kq_bed_habitat_history,jsonb,timestamptz,numeric,int,boolean),
 public.kq_root_capacity_v1(int,jsonb,boolean),
 public.kq_root_period_balance_v1(int,bigint,jsonb,int,timestamptz,boolean,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_checkpoint()'::regprocedure,
  $s$previous(user_id,zone_id,run_id,since)$s$,
  $s$previous(user_id,zone_id,run_id,since,root_exposure)$s$),
 ('public.kq_bed_habitat_checkpoint()'::regprocedure,
  $s$ON CONFLICT(user_id,zone_id) DO UPDATE SET run_id=excluded.run_id,$s$,
  $s$ON CONFLICT(user_id,zone_id) DO UPDATE SET root_exposure=excluded.root_exposure,run_id=excluded.run_id,$s$),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)'::regprocedure,
  $s$h.slot:=terminal;$s$,
  $s$IF h.root_exposure IS NOT NULL THEN h.root_exposure[1]:=h.root_exposure[1]+terminal-i+1; END IF;
   h.slot:=terminal;$s$),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)'::regprocedure,
  $s$h.slot:=i;$s$,
  $s$h.slot:=i;
  IF h.root_exposure IS NOT NULL THEN
   IF water<42 THEN h.root_exposure[1]:=h.root_exposure[1]+1;
   ELSIF water>=90 THEN h.root_exposure[2]:=h.root_exposure[2]+1;
   ELSIF air_index<30 THEN h.root_exposure[3]:=h.root_exposure[3]+1; END IF;
  END IF;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$habitat public.kq_bed_habitat_history;$s$,
  $s$habitat public.kq_bed_habitat_history; period jsonb; capacity int;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$IF water>=42 AND water<90 AND air>=30 AND demand>available+credited$s$,
  $s$IF capacity>available+credited$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$soil_taken:=least(demand-available-credited,soil_available)$s$,
  $s$soil_taken:=least(capacity-available-credited,soil_available)$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$soil_taken:=NULL;$s$,
  $s$period:=public.kq_root_period_v1(habitat,previous,anchor,water,air,i=0);
   capacity:=public.kq_root_capacity_v1(demand,period,water<42 OR water>=90 OR air<30);
   soil_taken:=NULL;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$IF water<42 OR water>=90 OR air<30 THEN
    uptake:=0;$s$,
  $s$IF capacity<demand AND available+credited+coalesce(soil_taken,0)>=capacity THEN
    uptake:=capacity;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$'access',jsonb_build_object('water',water,$s$,
  $s$'accessLimit',CASE WHEN period IS NOT NULL AND capacity<demand THEN capacity END,
    'access',jsonb_build_object('period',period,'water',water,$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$IF NOT blocked AND (j#>>'{slow,p}')$s$,
  $s$IF (j#>>'{slow,p}')$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$< public.kq_plant_root_stage_demand(e,(ARRAY[1,3,5,4])[i+1])$s$,
  $s$< public.kq_root_capacity_v1(public.kq_plant_root_stage_demand(e,(ARRAY[1,3,5,4])[i+1]),n#>'{access,period}',blocked)$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$p:=public.kq_root_pk_balance(0,$s$,$s$p:=public.kq_root_period_balance_v1(0,$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$k:=public.kq_root_pk_balance(0,$s$,$s$k:=public.kq_root_period_balance_v1(0,$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$(ARRAY[1,3,5,4])[i+1]),t,blocked);$s$,
  $s$(ARRAY[1,3,5,4])[i+1]),t,blocked,n#>'{access,period}');$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$(ARRAY[1,4,6,6])[i+1]),t,blocked);$s$,
  $s$(ARRAY[1,4,6,6])[i+1]),t,blocked,n#>'{access,period}');$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$balance:=public.kq_root_pk_balance(initial_reserve,$s$,
  $s$balance:=public.kq_root_period_balance_v1(initial_reserve,$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$t,n->>'status'='access-limited');$s$,
  $s$t,n->>'status'='access-limited',n#>'{access,period}');$s$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_root_period_drift: % / %',fn,needle;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
 -- Seed only new planned runs, never reconstruct existing saves. Match the
 -- end of the VALUES line without depending on the fixture's clock name.
 fn:='public.kq_bed_habitat_checkpoint()'::regprocedure;
 def:=pg_get_functiondef(fn);
 needle:=E')\n   ON CONFLICT(user_id,zone_id) DO UPDATE SET root_exposure=';
 replacement:=$s$,CASE WHEN NEW.state#>>'{cultureCycle,events,0,opensAt}' IS NOT NULL
    AND NEW.state#>'{cultureCycle,rootNitrogenVersion}'='1'
    AND NEW.state#>'{cultureCycle,rootPKVersion}'='1'
    AND NEW.state#>'{cultureCycle,rootMgVersion}'='1'
    AND NEW.state#>'{cultureCycle,migratedAt}' IS NULL THEN ARRAY[0,0,0] END)
   ON CONFLICT(user_id,zone_id) DO UPDATE SET root_exposure=$s$;
 IF length(def)-length(replace(def,needle,''))<>length(needle) THEN RAISE EXCEPTION 'kq_root_period_sow_drift'; END IF;
 EXECUTE replace(def,needle,replacement);
 -- All writers of a projected habitat cursor must save its counters, too.
 FOREACH fn IN ARRAY ARRAY[
  'public.kq_bed_habitat_checkpoint()'::regprocedure,
  'public.kq_bed_gallery_before_care()'::regprocedure,
  'public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb)'::regprocedure,
  'public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure
 ] LOOP
  def:=pg_get_functiondef(fn);
  needle:='slot=h.slot,';
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN RAISE EXCEPTION 'kq_root_period_writer_drift: %',fn; END IF;
  EXECUTE replace(def,needle,'slot=h.slot,root_exposure=h.root_exposure,');
 END LOOP;
END $apply$;
COMMIT;
