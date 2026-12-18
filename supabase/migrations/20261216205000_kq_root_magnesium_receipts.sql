BEGIN;
SET LOCAL lock_timeout='5s';

-- Private receipts derived from completed supplement deliveries. They do
-- not purchase, reserve, deliver or debit anything.
CREATE TABLE public.kq_root_mg_deliveries(
 run_id uuid NOT NULL REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 delivered_at timestamptz NOT NULL,
 doses smallint NOT NULL CHECK(doses BETWEEN 1 AND 3),
 PRIMARY KEY (run_id,delivered_at)
);
ALTER TABLE public.kq_root_mg_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_root_mg_deliveries FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.kq_root_mg_receipt() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.state#>'{cultureCycle,rootMgVersion}'='1'::jsonb AND NEW.campaign_id IS NULL AND NEW.status='active'
 AND NEW.warehouse_nutrition_product='WAREHOUSE-NUTRITION-SUPPLEMENT'
 AND (NEW.warehouse_nutrition_at,NEW.warehouse_nutrition_product) IS DISTINCT FROM
     (OLD.warehouse_nutrition_at,OLD.warehouse_nutrition_product)
 AND NEW.warehouse_nutrition_at>=(NEW.state#>>'{cultureCycle,plantedAt}')::timestamptz
 AND NEW.warehouse_nutrition_at<=clock_timestamp()
 AND EXISTS(SELECT FROM public.kq_living_beds b
  WHERE b.user_id=NEW.user_id AND b.zone_id=NEW.warehouse_zone_id AND b.active_run=NEW.id) THEN
  INSERT INTO public.kq_root_mg_deliveries VALUES(NEW.id,NEW.warehouse_nutrition_at,1+NEW.warehouse_nutrition_extra_minutes/30)
   ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_root_mg_receipt AFTER UPDATE OF warehouse_nutrition_at,warehouse_nutrition_product ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_root_mg_receipt();

CREATE FUNCTION public.kq_root_mg_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 i int; e jsonb; existing jsonb; previous jsonb; n jsonb; t timestamptz;
 initial_reserve int; delivered_points bigint; balance jsonb;
BEGIN
 IF OLD.campaign_id IS NOT NULL OR OLD.state#>'{cultureCycle,rootMgVersion}' IS DISTINCT FROM '1'::jsonb
  OR jsonb_typeof(NEW.state#>'{cultureCycle,events}') IS DISTINCT FROM 'array' THEN RETURN NEW; END IF;
 IF jsonb_array_length(NEW.state#>'{cultureCycle,events}')<>5 THEN RETURN NEW; END IF;
 NEW.state:=jsonb_set(NEW.state,'{cultureCycle,rootMgVersion}','1'::jsonb);
 FOR i IN 0..3 LOOP
  existing:=OLD.state#>ARRAY['cultureCycle','events',i::text,'rootMg'];
  IF existing IS NOT NULL THEN
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootMg'],existing);
   CONTINUE;
  END IF;
  NEW.state:=NEW.state #- ARRAY['cultureCycle','events',i::text,'rootMg'];
  IF current_setting('kq.culture_cycle_settling',true) IS DISTINCT FROM OLD.id::text
    OR (OLD.state#>>ARRAY['cultureCycle','events',i::text,'status']) IS DISTINCT FROM 'upcoming' THEN CONTINUE; END IF;
  e:=NEW.state#>ARRAY['cultureCycle','events',i::text];
  n:=e->'rootNitrogen';
  IF (e->>'status') IS DISTINCT FROM 'available' OR n IS NULL THEN CONTINUE; END IF;
  t:=(n->>'at')::timestamptz;
  SELECT b.reserve INTO initial_reserve FROM public.kq_living_beds b
   WHERE b.user_id=OLD.user_id AND b.zone_id=OLD.warehouse_zone_id AND b.active_run=OLD.id;
  IF NOT FOUND OR t IS NULL THEN CONTINUE; END IF;
  previous:=CASE WHEN i>0 THEN OLD.state#>ARRAY['cultureCycle','events',(i-1)::text,'rootMg']
   ELSE jsonb_build_object('remaining',initial_reserve*2,'observedReturn',0) END;
  IF previous IS NULL THEN CONTINUE; END IF;
  SELECT 3*coalesce(sum(d.doses),0) INTO delivered_points FROM public.kq_root_mg_deliveries d
   WHERE d.run_id=OLD.id AND d.delivered_at<=t
    AND d.delivered_at>=(OLD.state#>>'{cultureCycle,plantedAt}')::timestamptz;
  balance:=public.kq_root_pk_balance(initial_reserve*2,delivered_points,previous,(ARRAY[1,2,3,2])[i+1],
   t,n->>'status'='access-limited');
  IF balance IS NOT NULL THEN
   NEW.state:=jsonb_set(NEW.state,ARRAY['cultureCycle','events',i::text,'rootMg'],balance);
  END IF;
 END LOOP;
 NEW.state:=NEW.state#-'{cultureCycle,events,4,rootMg}';
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzz_root_mg_checkpoint BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_root_mg_checkpoint();
REVOKE ALL ON FUNCTION public.kq_root_mg_receipt(), public.kq_root_mg_checkpoint() FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
