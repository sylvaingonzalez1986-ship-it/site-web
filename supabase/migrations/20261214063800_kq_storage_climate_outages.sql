BEGIN;
SET LOCAL lock_timeout='5s';

-- Each storage room has a single installed climate unit. The open service
-- window runs continuously until a layout change. Project its boundary using
-- the same clock, interruptions and repair history as the instance meter.
-- Changing the layout already checkpoints the old lot *before* replacing
-- its postHarvest profile. No backfill and no clock driven database writes.
CREATE FUNCTION public.kq_storage_attach_climate_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; ambient jsonb; cutoff timestamptz;
BEGIN
 IF coalesce((NEW.state#>>'{postHarvest,climateQualityBonus}')::numeric,0)<=0
  OR NEW.state#>'{postHarvest,cooling}' IS NOT NULL
  OR coalesce((NEW.state#>>'{capacity,totalUnits}')::int,1)<=0 THEN RETURN NEW; END IF;
 SELECT w.state,life.failed_at INTO plan,cutoff
 FROM public.kq_warehouse_layouts w
 JOIN public.kq_postharvest_assets a ON a.user_id=w.user_id
   AND a.bound_slot='storage:'||(w.state->>'storageClimateCode') AND a.code=w.state->>'storageClimateCode'
 JOIN public.kq_postharvest_service_windows s ON s.user_id=a.user_id AND s.fixture_key='asset:'||a.id::text
   AND s.code=a.code AND s.ended_at IS NULL
 CROSS JOIN LATERAL public.kq_postharvest_life(a.user_id,a.id,
   greatest(public.kq_room_life_now(),s.started_at)+interval '130 days') life
 WHERE w.user_id=NEW.user_id AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=w.user_id);
 IF cutoff IS NULL THEN RETURN NEW; END IF;
 -- Storage state, JS Date and weighted exposure all use whole milliseconds.
 IF cutoff>date_trunc('milliseconds',cutoff) THEN cutoff:=date_trunc('milliseconds',cutoff)+interval '1 millisecond'; END IF;
 ambient:=public.kq_warehouse_postharvest_profile(plan-'storageClimateCode',NEW.state->'capacity');
 NEW.state:=jsonb_set(NEW.state,'{postHarvest,cooling}',jsonb_build_object('until',cutoff,
  'aroma',ambient->'aromaRateFactor','chemistry',ambient->'chemistryRateFactor'));
 RETURN NEW;
END $$;
CREATE TRIGGER kq_storage_z_climate_limit BEFORE INSERT OR UPDATE OF state ON public.kq_storage_lots
 FOR EACH ROW EXECUTE FUNCTION public.kq_storage_attach_climate_limit();

ALTER FUNCTION public.kq_storage_settle(jsonb,timestamptz) RENAME TO kq_storage_settle_at_rates;
CREATE FUNCTION public.kq_storage_settle(p_state jsonb,p_until timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE cap jsonb:=p_state#>'{postHarvest,cooling}'; cutoff timestamptz:=(cap->>'until')::timestamptz; at_fault jsonb;
BEGIN
 IF cutoff IS NULL OR p_until<cutoff THEN RETURN public.kq_storage_settle_at_rates(p_state,p_until); END IF;
 at_fault:=public.kq_storage_settle_at_rates(p_state,cutoff);
 at_fault:=jsonb_set(at_fault,'{postHarvest}',(at_fault->'postHarvest')||jsonb_build_object(
   'climateQualityBonus',0,'aromaRateFactor',cap->'aroma','chemistryRateFactor',cap->'chemistry'));
 RETURN public.kq_storage_settle_at_rates(at_fault,p_until);
END $$;

-- A successful repair or a paid same-model swap can restore cooling.
-- The old exposure, earned curing, container and frozen drying score survive.
CREATE FUNCTION public.kq_storage_repaired_climate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; lot record; checkpoint jsonb; nominal jsonb; tick timestamptz; live_asset uuid;
BEGIN
 IF TG_TABLE_NAME='kq_postharvest_assets' THEN
  live_asset:=NEW.replaced_by; tick:=date_trunc('milliseconds',NEW.parked_at);
 ELSE
  live_asset:=NEW.asset_id; tick:=date_trunc('milliseconds',NEW.repaired_at);
 END IF;
 SELECT w.state INTO plan FROM public.kq_postharvest_assets a JOIN public.kq_warehouse_layouts w ON w.user_id=a.user_id
 WHERE a.user_id=NEW.user_id AND a.id=live_asset AND a.bound_slot='storage:'||a.code
  AND a.code=w.state->>'storageClimateCode';
 IF NOT FOUND THEN RETURN NEW; END IF;
 nominal:=public.kq_warehouse_postharvest_profile(plan,NULL);
 FOR lot IN SELECT s.flower_id,s.state FROM public.kq_storage_lots s WHERE s.user_id=NEW.user_id
  AND s.state#>'{postHarvest,cooling}' IS NOT NULL
  AND coalesce((s.state#>>'{capacity,totalUnits}')::int,1)>0
  AND NOT EXISTS(SELECT FROM public.kq_market_lots m WHERE m.flower_id=s.flower_id AND m.status='sold')
  ORDER BY s.flower_id FOR UPDATE OF s
 LOOP
  checkpoint:=public.kq_storage_settle(lot.state,tick);
  UPDATE public.kq_storage_lots SET revision=revision+1,
   state=jsonb_set(checkpoint,'{postHarvest}',((checkpoint->'postHarvest')-'cooling')||jsonb_build_object(
    'climateQualityBonus',nominal->'climateQualityBonus','aromaRateFactor',nominal->'aromaRateFactor',
    'chemistryRateFactor',nominal->'chemistryRateFactor')) WHERE flower_id=lot.flower_id;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_storage_climate_repair AFTER INSERT ON public.kq_postharvest_repairs
 FOR EACH ROW EXECUTE FUNCTION public.kq_storage_repaired_climate();

-- Billing may catch up after several repairs and moves. Subtract the union
-- of outages only, including the final open period. Do not forgive earlier
-- invoices or bill machines that are no longer supplying protection.
CREATE FUNCTION public.kq_storage_powered_seconds(who uuid,start_at timestamptz,end_at timestamptz,cutover timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE total numeric:=public.kq_game_elapsed_seconds(start_at,end_at,cutover); lost numeric;
BEGIN
 IF total IS NULL OR total<=0 OR NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
  THEN RETURN total; END IF;
 WITH spans AS (
  SELECT a.id,greatest(start_at,s.started_at) lo,least(end_at,s.ended_at) hi
  FROM public.kq_postharvest_assets a JOIN public.kq_postharvest_service_windows s
   ON s.user_id=a.user_id AND s.fixture_key='asset:'||a.id::text AND s.code=a.code
  WHERE a.user_id=who AND a.code IN ('SIM-STORAGE-CLIMATE-01','SIM-STORAGE-CLIMATE-02','SIM-STORAGE-CLIMATE-03')
   AND s.started_at<end_at AND (s.ended_at IS NULL OR s.ended_at>start_at)
 ), edges AS (
  SELECT s.id,s.lo,s.hi,p.stop_at FROM spans s CROSS JOIN LATERAL(
    SELECT s.hi AS stop_at UNION SELECT r.repaired_at FROM public.kq_postharvest_repairs r
     WHERE r.user_id=who AND r.asset_id=s.id AND r.repaired_at>s.lo AND r.repaired_at<=s.hi
  ) p
 ), outages AS (
  SELECT range_agg(tstzrange(greatest(e.lo,l.failed_at),e.stop_at,'[)')) AS periods
  FROM edges e CROSS JOIN LATERAL public.kq_postharvest_life(who,e.id,e.stop_at-interval '1 microsecond') l
   WHERE l.failed_at IS NOT NULL AND greatest(e.lo,l.failed_at)<e.stop_at
 ) SELECT sum(public.kq_game_elapsed_seconds(lower(t),upper(t),cutover)) INTO lost
   FROM outages CROSS JOIN LATERAL unnest(periods) t;
 RETURN greatest(0,total-coalesce(lost,0));
END $$;

REVOKE ALL ON FUNCTION public.kq_storage_attach_climate_limit(), public.kq_storage_settle_at_rates(jsonb,timestamptz),
 public.kq_storage_settle(jsonb,timestamptz), public.kq_storage_repaired_climate(),
 public.kq_storage_powered_seconds(uuid,timestamptz,timestamptz,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE def text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
 ('public.kq_storage_climate_settle_until(uuid,timestamptz)'::regprocedure,
  $old$elapsed:=public.kq_game_elapsed_seconds(a.settled_at,stop_at,cutover);$old$,
  $new$elapsed:=public.kq_storage_powered_seconds(p_user,a.settled_at,stop_at,cutover);$new$),
 ('public.kq_storage_climate_snapshot(uuid)'::regprocedure,
  $old$public.kq_storage_climate_quote(l.state)||jsonb_build_object('version',1,$old$,
  $new$public.kq_storage_climate_quote(l.state)||CASE WHEN EXISTS(
    SELECT FROM public.kq_postharvest_assets u
    CROSS JOIN LATERAL public.kq_postharvest_life(p_user,u.id,now()) meter
    WHERE u.user_id=p_user AND u.bound_slot='storage:'||(l.state->>'storageClimateCode')
     AND meter.failed_at IS NOT NULL AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user)
  ) THEN '{"monthlyCostCents":0,"monthlyKwh":0}'::jsonb ELSE '{}'::jsonb END||jsonb_build_object('version',1,$new$),
 ('public.kq_storage_climate_snapshot(uuid)'::regprocedure,
  $old$public.kq_game_elapsed_seconds(a.settled_at,LEAST(now(),a.next_billing_at),public.rpc_kq_game_clock_cutover())$old$,
  $new$public.kq_storage_powered_seconds(p_user,a.settled_at,LEAST(now(),a.next_billing_at),public.rpc_kq_game_clock_cutover())$new$)
 ) changes(target,before_text,after_text) LOOP
  def:=pg_get_functiondef(edit.target);
  IF length(def)-length(replace(def,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'storage climate clock anchor changed: %',edit.target; END IF;
  EXECUTE replace(def,edit.before_text,edit.after_text);
 END LOOP;
END $$;
COMMIT;
