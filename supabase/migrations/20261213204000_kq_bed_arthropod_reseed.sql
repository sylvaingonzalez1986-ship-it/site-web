BEGIN;
ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_arthropod_reseed;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; kind text:=p_command->>'kind'; original jsonb; at_time timestamptz;
 b public.kq_living_beds%rowtype; h public.kq_bed_habitat_history%rowtype;
 cash bigint; cents int; minutes int; previous jsonb; seed jsonb; cohort jsonb; n int; counts jsonb;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-arthropod-reseed' THEN
  RETURN public.kq_medium_before_arthropod_reseed(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
    OR kind IS NULL OR kind NOT IN ('springtails','woodlice')
 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_arthropod_reseed(p_user_id,NULL,NULL);
 END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR b.active_run IS NOT NULL OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
 THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
 THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 at_time:=clock_timestamp();
 IF b.care_due OR NOT public.kq_bed_mulch_covered(b,at_time)
  OR (kind='woodlice' AND (b.mulch_code NOT IN ('residues','leaves','straw','chips') OR b.mulch_code IS NULL))
 THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_habitat'; END IF;
 cents:=CASE WHEN kind='springtails' THEN 450*b.area ELSE 0 END;
 minutes:=CASE WHEN kind='woodlice' THEN 30 ELSE 0 END;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents)
  OR p_command->'expectedMinutes' IS DISTINCT FROM to_jsonb(minutes)
 THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 IF cash<cents THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 PERFORM public.kq_bed_rest_checkpoint(b,at_time);
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=z AND closed_at<=at_time FOR UPDATE;
 previous:=h.arthropod_life->kind;
 IF NOT FOUND OR NOT public.kq_bed_worm_extinct(h.arthropod_life,kind)
 THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_population'; END IF;
 IF h.water_last IS NULL OR h.water_last<42 OR h.water_last>88
 THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_water'; END IF;
 seed:=public.kq_bed_arthropod_step(NULL,kind,ARRAY[h.water_last::int,h.water_last::int,h.water_last::int],true,0,false);
 n:=(previous->>'serial')::int;
 SELECT jsonb_agg(a||jsonb_build_object('id',n+(a->>'id')::int) ORDER BY (a->>'id')::int)
  INTO cohort FROM jsonb_array_elements(seed->'animals') a;
 SELECT jsonb_agg(amount ORDER BY i) INTO counts FROM (
  SELECT i,(SELECT count(*) FROM jsonb_array_elements(cohort) a WHERE (a->>'layer')::int=i) amount
  FROM generate_series(0,2) i
 ) layers;
 IF minutes>0 THEN PERFORM public.kq_player_work_charge_at(p_user_id,minutes::numeric/60,at_time); END IF;
 IF cents>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
    at_time,'expense_other','suspense',cents,'Collemboles : réintroduction');
 END IF;
 UPDATE public.kq_bed_habitat_history SET arthropod_life=jsonb_set(h.arthropod_life,ARRAY[kind],
  previous||jsonb_build_object('animals',cohort,'serial',n+2,'cooldown',seed->'cooldown')),
  pockets=jsonb_set(h.pockets,ARRAY[kind],counts)
 WHERE user_id=p_user_id AND zone_id=z AND closed_at=h.closed_at;
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_arthropod_reseed(p_user_id,NULL,NULL);
END $$;
REVOKE ALL ON FUNCTION public.kq_medium_before_arthropod_reseed(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
