BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional points. Only the part actually absorbed is debited here; the
-- existing twelve-point transfer rule can use only the remaining balance.
CREATE OR REPLACE FUNCTION public.kq_root_nitrogen_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 i int; e jsonb; old_reading jsonb; previous jsonb; reading jsonb;
 anchor timestamptz; applied timestamptz; previous_dose timestamptz;
 initial_reserve int; available int; credited int; demand int; uptake int;
 short_streak int; confirmed boolean; water numeric; air int; status_label text;
 sample jsonb; mix_air int;
 bed public.kq_living_beds%rowtype;
 soil_budget jsonb; soil_taken int; soil_available bigint;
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
   SELECT b.* INTO bed FROM public.kq_living_beds b
   WHERE b.user_id=OLD.user_id AND b.zone_id=OLD.warehouse_zone_id AND b.active_run=OLD.id FOR UPDATE;
   IF NOT FOUND THEN CONTINUE; END IF;
   initial_reserve:=bed.reserve;
   mix_air:=coalesce((bed.mix#>>'{profile,air}')::int,50);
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
   -- Existing crops with a legacy first reading keep the old rule. New
   -- readings use the same persistent soil account as the cut/release.
   soil_taken:=NULL;
   IF i=0 OR previous ? 'surfaceTaken' THEN
    soil_taken:=0;
    -- The current row cannot reconstruct a cover or habitat checkpoint from
    -- before a later intervention. Skip this source, not the whole reading.
    IF water>=42 AND water<90 AND air>=30 AND demand>available+credited
     AND (bed.mulch_pk_changed_at IS NULL OR bed.mulch_pk_changed_at<=anchor)
     AND (bed.mulch_since IS NULL OR bed.mulch_since<=anchor)
     AND (bed.companion_state->>'at' IS NULL OR (bed.companion_state->>'at')::timestamptz<=anchor)
     AND NOT (bed.mulch_reactive AND EXISTS(SELECT FROM public.kq_bed_habitat_history h
      WHERE h.user_id=bed.user_id AND h.zone_id=bed.zone_id AND h.run_id=OLD.id
       AND (h.since>anchor OR h.closed_at IS NOT NULL OR h.slot*21600::numeric>
        public.kq_game_elapsed_seconds(h.since,anchor,public.rpc_kq_game_clock_cutover())))) THEN
     soil_budget:=public.kq_bed_nitrogen(bed,public.kq_bed_mulch_nutrients(bed,anchor));
     soil_available:=coalesce((soil_budget->>'available')::bigint,0);
     soil_taken:=least(demand-available-credited,soil_available)::int;
     IF soil_taken>0 THEN
      -- Seal only what's required by the conservation constraint; the rest
      -- stays in the account. Failed run writes roll back this debit too.
      UPDATE public.kq_living_beds
       SET nitrogen_absorbed=bed.nitrogen_absorbed+soil_taken,
           nitrogen_floor=greatest(bed.nitrogen_floor,bed.nitrogen_absorbed+soil_taken-bed.nitrogen_sealed)
       WHERE user_id=bed.user_id AND zone_id=bed.zone_id AND active_run=OLD.id;
     END IF;
    END IF;
   END IF;
   IF water<42 OR water>=90 OR air<30 THEN
    uptake:=0; short_streak:=0; status_label:='access-limited';
   ELSE
    uptake:=least(demand,available+credited+coalesce(soil_taken,0));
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
    'surfaceTaken',soil_taken,'taken',uptake,'remaining',available+credited+coalesce(soil_taken,0)-uptake,'shortStreak',short_streak,'deficiencyActive',confirmed,'status',status_label,
    'lastDoseAt',CASE WHEN credited>0 THEN applied ELSE previous_dose END));
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootNitrogen'],reading);
  END IF;
 END LOOP;
 -- Harvest is a reading of earlier stages, never another N debit.
 NEW.state:=NEW.state #- '{cultureCycle,events,4,rootNitrogen}';
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.kq_root_nitrogen_checkpoint() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
