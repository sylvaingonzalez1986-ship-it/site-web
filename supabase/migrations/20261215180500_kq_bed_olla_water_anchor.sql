BEGIN;
SET LOCAL lock_timeout='5s';

-- The care readout is rounded for comparison with the displayed setpoint.
-- An olla starts supplying water *after* placement. For a live bed, anchor
-- the existing water curve to the exact pre-placement value, not that
-- rounded readout. Keep the legacy pot/campaign and offer rules unchanged.
DO $apply$
DECLARE fn regprocedure:='public.kq_medium_before_pots(uuid,uuid,jsonb)'::regprocedure;
 body text:=replace(pg_get_functiondef(fn),E'\r\n',E'\n');
 old_anchor text:='UPDATE public.kq_runs SET warehouse_water_percent=n.water,warehouse_water_at=at_time,';
 new_anchor text:=$s$UPDATE public.kq_runs SET warehouse_water_percent=CASE WHEN run_row.campaign_id IS NULL
   AND EXISTS(SELECT FROM public.kq_living_beds b
    WHERE b.user_id=p_user_id AND b.zone_id=n.zone_id AND b.active_run=run_row.id)
   THEN coalesce(public.kq_bed_habitat_water(run_row,at_time),n.water)
   ELSE n.water END,warehouse_water_at=at_time,$s$;
BEGIN
 IF length(body)-length(replace(body,old_anchor,''))<>length(old_anchor)
 THEN RAISE EXCEPTION 'kq_bed_olla_anchor_drift'; END IF;
 EXECUTE replace(body,old_anchor,new_anchor);
END $apply$;
-- Solo crops have one stage and one water curve. Keep that curve in one
-- function for the soil and the care readout; group runs retain their leader.
DO $apply$
DECLARE fn regprocedure:='public.kq_warehouse_care_needs(uuid,timestamptz)'::regprocedure;
 body text:=replace(pg_get_functiondef(fn),E'\r\n',E'\n');
 curve text:=$curve$public.kq_olla_water(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((leader.state->>'stageIndex')::int,0),p_at,r.state,r.warehouse_zone_id,round(r.warehouse_medium_rate_percent*r.warehouse_pot_rate_percent/100.0)::int,r.warehouse_olla_start,r.warehouse_olla_end,r.warehouse_olla_ml,r.warehouse_olla_area)$curve$;
BEGIN
 IF length(body)-length(replace(body,curve,''))<>length(curve)
 THEN RAISE EXCEPTION 'kq_bed_care_curve_drift'; END IF;
 EXECUTE replace(body,curve,'CASE WHEN r.campaign_id IS NULL THEN public.kq_bed_habitat_water(r,p_at) ELSE '||curve||' END');
END $apply$;
COMMIT;
