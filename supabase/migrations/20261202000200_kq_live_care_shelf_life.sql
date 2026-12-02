BEGIN;

-- Each acquisition records its own range of physical game units. Existing
-- serials and historic passes have no receipt date to reconstruct.
CREATE TABLE public.kq_warehouse_live_batches (
 user_id uuid NOT NULL,
 code text NOT NULL CHECK(code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA')),
 first_unit bigint NOT NULL CHECK(first_unit>=0),
 end_unit bigint NOT NULL CHECK(end_unit>first_unit),
 use_by timestamptz NOT NULL,
 PRIMARY KEY(user_id,code,first_unit),
 FOREIGN KEY(user_id,code) REFERENCES public.kq_warehouse_input_stock(user_id,code) ON DELETE CASCADE
);
ALTER TABLE public.kq_warehouse_live_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_warehouse_live_batches FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_warehouse_expired_live_units(p_user uuid,p_code text,p_at timestamptz)
RETURNS int8multirange LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(range_agg(int8range(first_unit,end_unit)),'{}'::int8multirange)
 FROM public.kq_warehouse_live_batches WHERE user_id=p_user AND code=p_code AND use_by<=p_at;
$$;

CREATE FUNCTION public.kq_warehouse_record_live_batch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE first_unit bigint:=CASE WHEN TG_OP='UPDATE' THEN OLD.issued ELSE 0 END;
BEGIN
 IF NEW.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA')
  AND NEW.issued>first_unit THEN
  -- The 48-hour availability window is a game rule.
  INSERT INTO public.kq_warehouse_live_batches VALUES
   (NEW.user_id,NEW.code,first_unit,NEW.issued,clock_timestamp()+interval '48 hours');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_warehouse_record_live_batch AFTER INSERT OR UPDATE OF issued ON public.kq_warehouse_input_stock
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_record_live_batch();

CREATE FUNCTION public.kq_warehouse_check_live_debit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF OLD.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA')
  AND (OLD.remaining_units-NEW.remaining_units)&&public.kq_warehouse_expired_live_units(OLD.user_id,OLD.code,clock_timestamp()) THEN
  RAISE EXCEPTION 'kq_preparation_reserved';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_warehouse_check_live_debit BEFORE UPDATE OF remaining_units ON public.kq_warehouse_input_stock
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_check_live_debit();

CREATE OR REPLACE FUNCTION public.kq_supply_run_stock(p_user uuid)
RETURNS TABLE(run_id uuid,zone_id text,leader_id uuid,code text,reserved integer,consumed integer,
 shared_units int8multirange,legacy_passes integer,legacy_area integer,legacy_charges bigint,available bigint)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT r.run_id,r.zone_id,r.leader_id,p.code,stock.held,coalesce(i.consumed,0),stock.units,
  stock.passes,stock.square_metres,stock.passes::bigint*r.pricing_units+stock.square_metres,
  CASE WHEN NOT r.live THEN 0 WHEN p.code LIKE 'CARE-%' THEN stock.held+public.kq_supply_count(stock.units)
    +stock.passes::bigint*r.pricing_units+stock.square_metres
   ELSE least(stock.held+public.kq_supply_count(stock.units),greatest(0,r.area-coalesce(i.consumed,0))) END
 FROM public.kq_supply_runs(p_user) r CROSS JOIN public.kq_supply_packs() p
 LEFT JOIN public.kq_warehouse_run_inputs i ON i.run_id=r.run_id AND i.code=p.code
 LEFT JOIN public.kq_supply_free(p_user) f ON f.code=p.code
 LEFT JOIN public.kq_care_inventory old ON old.user_id=p_user AND old.product_code=p.code AND i.seed_units IS NOT NULL
 CROSS JOIN LATERAL (SELECT coalesce(i.seed_units*f.units,'{}'::int8multirange) units,
    CASE WHEN coalesce(i.reserved,0)>0 THEN i.reserved-public.kq_supply_count(
      i.held_units*public.kq_warehouse_expired_live_units(p_user,p.code,clock_timestamp()))::int ELSE 0 END AS held,
    coalesce(old.quantity,0) passes,coalesce(old.area_quantity,0) square_metres) stock;
$$;

DO $migration$
DECLARE body text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
  ('public.kq_supply_free(uuid,timestamptz)'::regprocedure,
   $old$s.remaining_units-coalesce(t.units,'{}'::int8multirange)$old$,
   $new$s.remaining_units-coalesce(t.units,'{}'::int8multirange)
    -public.kq_warehouse_expired_live_units(p_user,s.code,p_at)$new$),
  ('public.kq_warehouse_consume_inputs(uuid,uuid,jsonb)'::regprocedure,
   $old$SELECT i.held_units FROM public.kq_warehouse_run_inputs i$old$,
   $new$SELECT i.held_units-public.kq_warehouse_expired_live_units(p_user,item.key,clock_timestamp())
     FROM public.kq_warehouse_run_inputs i$new$)
 ) edits(target,before_text,after_text) LOOP
  body:=replace(pg_get_functiondef(edit.target),chr(13),'');
  IF length(body)-length(replace(body,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'live batches migration drift in %', edit.target; END IF;
  EXECUTE replace(body,edit.before_text,edit.after_text);
 END LOOP;
END $migration$;

ALTER FUNCTION public.rpc_kq_warehouse_preparations(uuid) RENAME TO kq_preparations_before_live_batches;
REVOKE ALL ON FUNCTION public.kq_preparations_before_live_batches(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.rpc_kq_warehouse_preparations(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH prior AS (SELECT public.kq_preparations_before_live_batches(p_user_id) snapshot),
 free AS MATERIALIZED (SELECT * FROM public.kq_supply_free(p_user_id)),
 batches AS (
  SELECT b.code,min(b.use_by) FILTER(WHERE f.units&&int8multirange(int8range(b.first_unit,b.end_unit))) AS use_by
  FROM public.kq_warehouse_live_batches b LEFT JOIN free f ON f.code=b.code
  WHERE b.user_id=p_user_id GROUP BY b.code
 )
 SELECT snapshot||jsonb_build_object('items',coalesce((SELECT jsonb_agg(item||
  CASE WHEN b.code IS NULL THEN '{}'::jsonb ELSE
   jsonb_strip_nulls(jsonb_build_object('liveUseBy',b.use_by,
    'availableQuantity',public.kq_supply_count(f.units)+coalesce(old.area_quantity,0))) END ORDER BY n)
  FROM jsonb_array_elements(snapshot->'items') WITH ORDINALITY a(item,n)
  LEFT JOIN batches b ON b.code=item->>'code'
  LEFT JOIN free f ON f.code=b.code
  LEFT JOIN public.kq_care_inventory old ON old.user_id=p_user_id AND old.product_code=b.code),'[]'::jsonb)) FROM prior;
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_warehouse_preparations(uuid),
 public.kq_warehouse_expired_live_units(uuid,text,timestamptz),
 public.kq_warehouse_record_live_batch(),public.kq_warehouse_check_live_debit()
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_warehouse_preparations(uuid) TO service_role;

COMMIT;
