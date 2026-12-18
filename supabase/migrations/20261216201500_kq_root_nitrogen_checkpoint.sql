BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional per-zone points. The existing reserve seeds a per-crop budget;
-- this routine does not debit it or reuse the mulch-at-harvest account.
-- A recorded delivery can be recognised once, never converted from a shop purchase.
CREATE FUNCTION public.kq_root_nitrogen_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 i int; e jsonb; old_reading jsonb; previous jsonb; reading jsonb;
 anchor timestamptz; applied timestamptz; previous_dose timestamptz;
 initial_reserve int; available int; credited int; demand int; uptake int;
 short_streak int; confirmed boolean; water numeric; air int; status_label text;
 sample jsonb; mix_air int;
BEGIN
 IF OLD.campaign_id IS NOT NULL OR OLD.state#>'{cultureCycle,rootNitrogenVersion}' IS DISTINCT FROM '1'::jsonb
  OR jsonb_typeof(NEW.state#>'{cultureCycle,events}') IS DISTINCT FROM 'array'
  OR jsonb_array_length(NEW.state#>'{cultureCycle,events}')<>5 THEN RETURN NEW; END IF;
 NEW.state:=jsonb_set(NEW.state,'{cultureCycle,rootNitrogenVersion}','1'::jsonb);
 FOR i IN 0..3 LOOP
  e:=NEW.state#>ARRAY['cultureCycle','events',i::text];
  old_reading:=OLD.state#>ARRAY['cultureCycle','events',i::text,'rootNitrogen'];
  -- A recalculation or a later write can neither erase nor change past readings.
  IF old_reading IS NOT NULL THEN
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootNitrogen'],old_reading);
  ELSE
   NEW.state:=NEW.state #- ARRAY['cultureCycle','events',i::text,'rootNitrogen'];
   IF current_setting('kq.culture_cycle_settling',true) IS DISTINCT FROM OLD.id::text
    OR (OLD.state#>>ARRAY['cultureCycle','events',i::text,'status']) IS DISTINCT FROM 'upcoming'
    OR (e->>'status') IS DISTINCT FROM 'available' THEN CONTINUE; END IF;
   anchor:=(e->>'openedAt')::timestamptz;
   sample:=e->'irrigation';
   -- No reconstruction from a newer water anchor or a different run.
   IF anchor IS NULL OR OLD.warehouse_water_at IS NULL OR OLD.warehouse_water_at>anchor
    OR (sample->>'runId') IS DISTINCT FROM OLD.id::text
    OR (sample->>'zoneId') IS DISTINCT FROM OLD.warehouse_zone_id
    OR jsonb_typeof(sample->'waterPercent') IS DISTINCT FROM 'number' THEN CONTINUE; END IF;
   SELECT b.reserve,coalesce((b.mix#>>'{profile,air}')::int,50) INTO initial_reserve,mix_air
   FROM public.kq_living_beds b
   WHERE b.user_id=OLD.user_id AND b.zone_id=OLD.warehouse_zone_id AND b.active_run=OLD.id;
   IF NOT FOUND THEN CONTINUE; END IF;
   previous:=CASE WHEN i>0 THEN OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootNitrogen'] END;
   IF i>0 AND previous IS NULL THEN CONTINUE; END IF;
   available:=CASE WHEN i=0 THEN initial_reserve*6 ELSE (previous->>'remaining')::int END;
   previous_dose:=(previous->>'lastDoseAt')::timestamptz;
   applied:=OLD.warehouse_nutrition_at;
   credited:=CASE WHEN OLD.warehouse_nutrition_product='WAREHOUSE-NUTRITION-BASE'
    AND applied>=(OLD.state#>>'{cultureCycle,plantedAt}')::timestamptz AND applied<=anchor
    AND (previous_dose IS NULL OR applied>previous_dose) THEN 8*(1+OLD.warehouse_nutrition_extra_minutes/30) ELSE 0 END;
   water:=(sample->>'waterPercent')::numeric;
   air:=public.kq_bed_habitat_air(mix_air,water);
   demand:=(ARRAY[2,6,8,7])[i+1];
   confirmed:=coalesce((previous->>'deficiencyActive')::boolean,false);
   IF water<42 OR water>=90 OR air<30 THEN
    uptake:=0; short_streak:=0; status_label:='access-limited';
   ELSE
    uptake:=least(demand,available+credited);
    IF uptake<demand THEN
     short_streak:=least(2,1+coalesce((previous->>'shortStreak')::int,0));
     confirmed:=confirmed OR short_streak>=2;
     status_label:=CASE WHEN confirmed THEN 'deficient' ELSE 'short' END;
    ELSE
     short_streak:=0; status_label:=CASE WHEN confirmed THEN 'recovering' ELSE 'covered' END;
     confirmed:=false;
    END IF;
   END IF;
   reading:=jsonb_strip_nulls(jsonb_build_object('at',anchor,'demand',demand,'availableBefore',available,'credited',credited,
    'taken',uptake,'remaining',available+credited-uptake,'shortStreak',short_streak,'deficiencyActive',confirmed,'status',status_label,
    'lastDoseAt',CASE WHEN credited>0 THEN applied ELSE previous_dose END));
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootNitrogen'],reading);
  END IF;
 END LOOP;
 -- Harvest is a reading of earlier stages, never another N debit.
 NEW.state:=NEW.state #- '{cultureCycle,events,4,rootNitrogen}';
 RETURN NEW;
END $$;

CREATE TRIGGER kq_zz_root_nitrogen_checkpoint BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_root_nitrogen_checkpoint();
REVOKE ALL ON FUNCTION public.kq_root_nitrogen_checkpoint() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
