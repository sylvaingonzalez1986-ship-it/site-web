BEGIN;
SET LOCAL lock_timeout='5s';

-- Both station and manual completion update the run in the same transaction
-- as their stock debit. A new successful delivery requires the previous
-- nutrition cooldown (>= 4 hours) to have elapsed, even across products.
CREATE TABLE public.kq_root_n_deliveries(
 run_id uuid NOT NULL REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 delivered_at timestamptz NOT NULL,
 doses smallint NOT NULL CHECK(doses BETWEEN 1 AND 3),
 PRIMARY KEY(run_id,delivered_at)
);
ALTER TABLE public.kq_root_n_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_root_n_deliveries FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.kq_root_n_receipt() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.campaign_id IS NULL AND NEW.status='active'
 AND NEW.state#>'{cultureCycle,rootNitrogenVersion}'='1'::jsonb
 AND NEW.warehouse_nutrition_product='WAREHOUSE-NUTRITION-BASE'
 AND NEW.warehouse_nutrition_at>=(NEW.state#>>'{cultureCycle,plantedAt}')::timestamptz
 AND NEW.warehouse_nutrition_at<=clock_timestamp()
 AND EXISTS(SELECT FROM public.kq_living_beds b
  WHERE b.user_id=NEW.user_id AND b.zone_id=NEW.warehouse_zone_id AND b.active_run=NEW.id) THEN
  INSERT INTO public.kq_root_n_deliveries VALUES(NEW.id,NEW.warehouse_nutrition_at,1+NEW.warehouse_nutrition_extra_minutes/30)
  ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.kq_root_n_receipt() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER kq_root_n_receipt AFTER UPDATE OF warehouse_nutrition_at,warehouse_nutrition_product ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_root_n_receipt();

-- Retain the last provable delivery on active crops. Older overwritten
-- products are unknown. Existing readings keep their lastDoseAt cursor.
INSERT INTO public.kq_root_n_deliveries
 SELECT r.id,r.warehouse_nutrition_at,1+r.warehouse_nutrition_extra_minutes/30
 FROM public.kq_runs r JOIN public.kq_living_beds b
  ON b.user_id=r.user_id AND b.zone_id=r.warehouse_zone_id AND b.active_run=r.id
 WHERE r.campaign_id IS NULL AND r.status='active'
 AND r.state#>'{cultureCycle,rootNitrogenVersion}'='1'::jsonb
 AND r.warehouse_nutrition_product='WAREHOUSE-NUTRITION-BASE'
 AND r.warehouse_nutrition_at>=(r.state#>>'{cultureCycle,plantedAt}')::timestamptz
 AND r.warehouse_nutrition_at<=clock_timestamp()
 ON CONFLICT DO NOTHING;

DO $apply$
DECLARE
 body text:=pg_get_functiondef('public.kq_root_nitrogen_checkpoint()'::regprocedure);
 prior text:=$old$applied:=OLD.warehouse_nutrition_at;
   credited:=CASE WHEN OLD.warehouse_nutrition_product='WAREHOUSE-NUTRITION-BASE'
    AND applied>=(OLD.state#>>'{cultureCycle,plantedAt}')::timestamptz AND applied<=anchor
    AND (previous_dose IS NULL OR applied>previous_dose) THEN 8*(1+OLD.warehouse_nutrition_extra_minutes/30) ELSE 0 END;$old$;
BEGIN
 IF length(body)-length(replace(body,prior,''))<>length(prior) THEN
  RAISE EXCEPTION 'kq_root_n_checkpoint_drift';
 END IF;
 EXECUTE replace(body,prior,$new$SELECT 8*coalesce(sum(d.doses),0),max(d.delivered_at) INTO credited,applied
   FROM public.kq_root_n_deliveries d
   WHERE d.run_id=OLD.id AND d.delivered_at>=(OLD.state#>>'{cultureCycle,plantedAt}')::timestamptz
    AND d.delivered_at<=anchor AND (previous_dose IS NULL OR d.delivered_at>previous_dose);$new$);
END $apply$;
COMMIT;
