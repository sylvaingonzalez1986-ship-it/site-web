BEGIN;

-- A converted Micro-Drip unit remains a single asset when an older zone is sold.
CREATE FUNCTION public.kq_irrigation_reconcile_line_sale() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE before_qty integer; after_qty integer; sold integer;
BEGIN
 IF OLD.state->'optionInventory' IS NOT DISTINCT FROM NEW.state->'optionInventory' THEN RETURN NEW; END IF;
 SELECT coalesce(max((i->>'quantity')::int),0) INTO before_qty
 FROM jsonb_array_elements(OLD.state->'optionInventory') i WHERE i->>'code'='SIM-WATER-02';
 SELECT coalesce(max((i->>'quantity')::int),0) INTO after_qty
 FROM jsonb_array_elements(NEW.state->'optionInventory') i WHERE i->>'code'='SIM-WATER-02';
 IF before_qty <= after_qty THEN RETURN NEW; END IF;
 SELECT least(before_qty-after_qty,legacy_units) INTO sold FROM public.kq_warehouse_irrigation_lines
 WHERE user_id=NEW.user_id FOR UPDATE;
 IF coalesce(sold,0)=0 THEN RETURN NEW; END IF;
 IF sold>public.kq_irrigation_available_lines(NEW.user_id) THEN RAISE EXCEPTION 'irrigation_resale_lines_in_use'; END IF;
 UPDATE public.kq_warehouse_irrigation_lines SET owned=owned-sold,legacy_units=legacy_units-sold WHERE user_id=NEW.user_id;
 PERFORM public.kq_irrigation_history(NEW.user_id,clock_timestamp(),NULL,NULL,'migrated',0,0,
  sold||' unités Micro-Drip historiques revendues');
 RETURN NEW;
END $$;
-- Runs after kq_irrigation_layout_changed has released the removed zone's lines.
CREATE TRIGGER kq_irrigation_reconcile_line_sale AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_reconcile_line_sale();
REVOKE ALL ON FUNCTION public.kq_irrigation_reconcile_line_sale() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
