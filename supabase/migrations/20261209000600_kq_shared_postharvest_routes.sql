BEGIN;
SET LOCAL lock_timeout='5s';

-- In-flight legacy campaigns can finish normally. A completed campaign is
-- never backfilled. A new qualifying completion takes one snapshot per lot,
-- using that member's own harvest mass before the flower is inserted.
CREATE FUNCTION public.kq_freeze_campaign_drying() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE layout jsonb; projection jsonb; at_time timestamptz;
BEGIN
 NEW.state:=NEW.state-'campaignDrying';
 IF OLD.state ? 'campaignDrying' THEN
  NEW.state:=NEW.state||jsonb_build_object('campaignDrying',OLD.state->'campaignDrying');
  RETURN NEW;
 END IF;
 IF OLD.status::text<>'active' OR NEW.state->>'phase' IS DISTINCT FROM 'complete'
  OR NEW.campaign_id IS NULL OR jsonb_typeof(NEW.state->'campaign') IS DISTINCT FROM 'object'
  OR coalesce((NEW.state->>'harvestGrams')::numeric,0)<=0 THEN RETURN NEW; END IF;
 SELECT w.state INTO layout FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
 IF layout->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb THEN RETURN NEW; END IF;
 projection:=public.kq_drying_load_projection(layout->'dryingClimate',
   greatest(1,round((NEW.state->>'harvestGrams')::numeric)::integer),
   round(public.kq_warehouse_drying_capacity_grams(layout))::integer,
   CASE WHEN layout ? 'floor' THEN 250 ELSE 2500 END);
 IF projection->'version' IS DISTINCT FROM '2'::jsonb THEN RETURN NEW; END IF;
 at_time:=date_trunc('milliseconds',transaction_timestamp());
 NEW.state:=NEW.state||jsonb_build_object('campaignDrying',jsonb_build_object('climate',projection,
  'harvestedAt',at_time,'readyAt',public.kq_game_elapsed_deadline(at_time,
    (projection->>'baseMinutes')::integer*60,public.rpc_kq_game_clock_cutover())));
 RETURN NEW;
END $$;
CREATE TRIGGER kq_freeze_campaign_drying BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_campaign_drying();

CREATE FUNCTION public.kq_drying_transfer_ready_at(p_state jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN jsonb_typeof($1->'campaign')='object' AND $1#>'{campaignDrying,climate,version}'='2'::jsonb
   THEN $1#>>'{campaignDrying,readyAt}'
  WHEN jsonb_typeof($1->'campaign') IS DISTINCT FROM 'object' AND $1#>'{cultureCycle,dryingClimate,version}'='2'::jsonb
   THEN $1#>>'{cultureCycle,dryingReadyAt}'
 END
$$;

CREATE OR REPLACE FUNCTION public.kq_drying_requires_transfer(p_state jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(public.kq_drying_transfer_ready_at($1) IS NOT NULL AND ($1->>'harvestGrams')::numeric>0,false)
$$;

CREATE OR REPLACE FUNCTION public.kq_drying_pending_transfers(p_owner uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('flowerId',f.id,'varietyName',f.variety_name,
  'units',public.kq_storage_harvest_units(f.id),'readyAt',public.kq_drying_transfer_ready_at(r.state),
  'source',CASE WHEN r.state ? 'campaignDrying' THEN 'campaign' ELSE 'manual' END) ORDER BY f.created_at,f.id),'[]'::jsonb)
 FROM public.kq_flowers f JOIN public.kq_runs r ON r.id=f.run_id
 WHERE f.owner_id=$1 AND f.status::text='available' AND public.kq_drying_requires_transfer(r.state)
  AND NOT EXISTS(SELECT 1 FROM public.kq_storage_lots s WHERE s.flower_id=f.id)
$$;

-- Staff already book capacity in the same warehouse. Do not treat a manual
-- lot awaiting transfer as free space, or count modern affinage as drying.
CREATE FUNCTION public.kq_staff_shared_drying_grams(p_user uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(sum((lot->>'units')::numeric),0)/10
 FROM jsonb_array_elements(public.kq_drying_pending_transfers($1)) lot
$$;

CREATE FUNCTION public.kq_keep_staff_drying_settings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF OLD.state->'dryingClimate' IS DISTINCT FROM NEW.state->'dryingClimate'
  AND public.kq_staff_production_reservation(OLD.user_id) IS NOT NULL
 THEN RAISE EXCEPTION 'staff_production_occupied'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_keep_staff_drying_settings BEFORE UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_keep_staff_drying_settings();

CREATE FUNCTION pg_temp.kq_postharvest_patch(target regprocedure, old_text text, new_text text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE body text:=pg_get_functiondef(target);
BEGIN
 IF length(body)-length(replace(body,old_text,''))<>length(old_text)
 THEN RAISE EXCEPTION 'kq_postharvest_anchor_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_postharvest_patch('public.rpc_kq_transfer_dried_lot(uuid,uuid)',
 $s$(source#>>'{cultureCycle,dryingReadyAt}')::timestamptz$s$,
 $s$public.kq_drying_transfer_ready_at(source)::timestamptz$s$);

SELECT pg_temp.kq_postharvest_patch('public.kq_storage_postharvest_lot()',
 $s$COALESCE((r.state#>>'{cultureCycle,dryingClimate,qualityDeltaCenti}')::numeric,0)/100$s$,
 $s$COALESCE((r.state#>>'{campaignDrying,climate,qualityDeltaCenti}')::numeric,
    (r.state#>>'{cultureCycle,dryingClimate,qualityDeltaCenti}')::numeric,0)/100$s$);

SELECT pg_temp.kq_postharvest_patch('public.kq_storage_postharvest_lot()',
 $s$profile:=public.kq_warehouse_postharvest_profile(layout,NEW.state->'capacity');$s$,
 $s$NEW.state:=NEW.state||COALESCE((SELECT jsonb_build_object('harvestedAt',r.state#>'{campaignDrying,harvestedAt}')
      FROM public.kq_flowers f JOIN public.kq_runs r ON r.id=f.run_id WHERE f.id=NEW.flower_id
        AND r.state#>'{campaignDrying,harvestedAt}' IS NOT NULL),'{}'::jsonb);
  profile:=public.kq_warehouse_postharvest_profile(layout,NEW.state->'capacity');$s$);

SELECT pg_temp.kq_postharvest_patch('public.kq_staff_production_facility_before_equipment(uuid)',
 $s$'reservedDryingGrams',public.kq_zone_reserved_harvest(p_user)+COALESCE($s$,
 $s$'reservedDryingGrams',public.kq_zone_reserved_harvest(p_user)+public.kq_staff_shared_drying_grams(p_user)+COALESCE($s$);
-- Production's grouped clock release has already replaced nominal deadlines.
-- Keep whichever deadline formula is installed; only narrow the selected lot set.
DO $storage_gate$
DECLARE target regprocedure; owner_expr text; old_filter text; body text;
BEGIN
 FOR target,owner_expr IN VALUES
  ('public.kq_staff_production_facility_before_equipment(uuid)'::regprocedure,'p_user'),
  ('public.kq_staff_production_run_guard()'::regprocedure,'NEW.user_id')
 LOOP
  body:=pg_get_functiondef(target);
  old_filter:='WHERE s.user_id='||owner_expr||' AND public.kq_storage_effective_ready(s.state)>now()';
  IF strpos(body,old_filter)=0 THEN
    old_filter:='WHERE s.user_id='||owner_expr||$sql$ AND (s.state->>'readyAt')::TIMESTAMPTZ>now()$sql$;
  END IF;
  PERFORM pg_temp.kq_postharvest_patch(target,old_filter,
    replace(old_filter,' AND ',' AND NOT(s.state ? ''dryingTransfer'') AND '));
 END LOOP;
END $storage_gate$;
SELECT pg_temp.kq_postharvest_patch('public.kq_staff_production_run_guard()',
 $s$pending:=public.kq_zone_reserved_harvest(NEW.user_id);$s$,
 $s$pending:=public.kq_zone_reserved_harvest(NEW.user_id)+public.kq_staff_shared_drying_grams(NEW.user_id);$s$);

REVOKE ALL ON FUNCTION public.kq_freeze_campaign_drying(),public.kq_drying_transfer_ready_at(jsonb),
 public.kq_drying_requires_transfer(jsonb),public.kq_drying_pending_transfers(uuid),
 public.kq_staff_shared_drying_grams(uuid),public.kq_keep_staff_drying_settings() FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
