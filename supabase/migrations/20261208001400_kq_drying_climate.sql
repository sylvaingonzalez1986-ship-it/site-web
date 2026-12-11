BEGIN;

-- Pure game balance: the numbers are not physical setpoints. Equipment energy
-- is exposed as an estimate; this migration does not create invoices or debits.
CREATE FUNCTION public.kq_drying_climate_projection(settings jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE n integer; minutes integer; quality integer; watts integer;
BEGIN
 IF jsonb_typeof(settings) IS DISTINCT FROM 'object' OR NOT(settings ?& ARRAY['heat','dehumidify','airflow'])
  OR settings - ARRAY['heat','dehumidify','airflow'] <> '{}'::jsonb
  OR jsonb_typeof(settings->'heat') IS DISTINCT FROM 'boolean'
  OR jsonb_typeof(settings->'dehumidify') IS DISTINCT FROM 'boolean'
  OR jsonb_typeof(settings->'airflow') IS DISTINCT FROM 'boolean'
 THEN RETURN NULL; END IF;
 n:=(settings->>'heat')::boolean::integer*4+(settings->>'dehumidify')::boolean::integer*2+
    (settings->>'airflow')::boolean::integer+1;
 minutes:=(ARRAY[450,360,330,300,360,300,270,240])[n];
 quality:=(ARRAY[-15,0,5,20,-45,-20,-25,-5])[n];
 watts:=(settings->>'heat')::boolean::integer*450+(settings->>'dehumidify')::boolean::integer*200+
    (settings->>'airflow')::boolean::integer*45;
 RETURN settings||jsonb_build_object('version',1,'baseMinutes',minutes,'qualityDeltaCenti',quality,
   'wattHours',round(watts*minutes/60.0)::integer);
END $$;

CREATE FUNCTION public.kq_warehouse_validate_drying_climate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.state ? 'dryingClimate' AND (NEW.state->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb
  OR public.kq_drying_climate_projection(NEW.state->'dryingClimate') IS NULL
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(NEW.state->'serviceZones','[]'::jsonb)) z WHERE z->>'kind'='drying'))
 THEN RAISE EXCEPTION 'warehouse_drying_climate_invalid'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_warehouse_validate_drying_climate BEFORE INSERT OR UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_validate_drying_climate();

-- Capture a batch exactly once on transition into drying. This uses the
-- confirmed room as of harvest, not a mutable later setting or a client bid.
CREATE FUNCTION public.kq_freeze_drying_climate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE projection jsonb; cycle jsonb; at timestamptz; factor integer;
BEGIN
 IF OLD.state#>'{cultureCycle,dryingClimate}' IS NOT NULL THEN
  IF NEW.state ? 'cultureCycle' THEN
   NEW.state:=jsonb_set(NEW.state,'{cultureCycle,dryingClimate}',OLD.state#>'{cultureCycle,dryingClimate}');
  END IF;
  RETURN NEW;
 END IF;
 NEW.state:=NEW.state #- '{cultureCycle,dryingClimate}';
 IF OLD.state->>'stageIndex' IS DISTINCT FROM '4' OR OLD.state->>'phase' IS DISTINCT FROM 'resolved'
  OR NEW.state->>'stageIndex' IS DISTINCT FROM '5' OR NEW.state->>'phase' IS DISTINCT FROM 'prepare'
  OR NEW.state#>>'{cultureCycle,harvestedAt}' IS NULL OR NEW.state#>>'{cultureCycle,dryingReadyAt}' IS NULL
 THEN RETURN NEW; END IF;
 SELECT public.kq_drying_climate_projection(state->'dryingClimate') INTO projection
 FROM public.kq_warehouse_layouts WHERE user_id=NEW.user_id;
 -- Old plans retain exactly the old schedule and quality.
 IF projection IS NULL THEN RETURN NEW; END IF;
 cycle:=NEW.state->'cultureCycle';
 at:=(cycle->>'harvestedAt')::timestamptz;
 factor:=CASE WHEN cycle ? 'spedUpAt' THEN 3 ELSE 1 END;
 cycle:=cycle||jsonb_build_object('dryingClimate',projection,'dryingReadyAt',
  to_char((at+make_interval(secs=>(projection->>'baseMinutes')::integer*60/factor)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 NEW.state:=jsonb_set(NEW.state,'{cultureCycle}',cycle);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_freeze_drying_climate BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_drying_climate();

-- Carry the frozen quality adjustment into the existing storage projection.
-- Keep it an adjustment to commercial quality, not to measured compounds.
DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_update_run_before_campaign(uuid,uuid,timestamptz,text,jsonb,jsonb)'::regprocedure);
 anchor:=$s$'state',p_next_state,'flower'$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_drying_rpc_result_changed'; END IF;
 EXECUTE replace(body,anchor,$s$'state',(SELECT r.state FROM public.kq_runs r WHERE r.id=p_run_id),'flower'$s$);

 body:=pg_get_functiondef('public.kq_storage_postharvest_lot()'::regprocedure);
 anchor:=$s$DECLARE layout JSONB; culture_warehouse JSONB; profile JSONB; drying JSONB;$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_drying_lot_declaration_changed'; END IF;
 body:=replace(body,anchor,anchor||' climate_delta NUMERIC;');
 anchor:=$s$SELECT r.state->'warehouse' INTO culture_warehouse FROM public.kq_flowers f$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_drying_lot_read_changed'; END IF;
 body:=replace(body,anchor,$s$SELECT r.state->'warehouse',
    COALESCE((r.state#>>'{cultureCycle,dryingClimate,qualityDeltaCenti}')::numeric,0)/100
    INTO culture_warehouse,climate_delta FROM public.kq_flowers f$s$);
 anchor:=$s$jsonb_set(profile,'{dryingQualityBonus}',drying->'dryingQualityBonus')$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_drying_lot_quality_changed'; END IF;
 EXECUTE replace(body,anchor,$s$jsonb_set(profile,'{dryingQualityBonus}',to_jsonb(
    COALESCE((drying->>'dryingQualityBonus')::numeric,0)+COALESCE(climate_delta,0)))$s$);
END
$migration$;

REVOKE ALL ON FUNCTION public.kq_drying_climate_projection(jsonb),
 public.kq_warehouse_validate_drying_climate(),public.kq_freeze_drying_climate() FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
