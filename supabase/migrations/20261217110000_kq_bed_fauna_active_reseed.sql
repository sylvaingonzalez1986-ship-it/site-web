BEGIN;
SET LOCAL lock_timeout='5s';

-- Reuse the active-habitat transaction for reseeding (not reinforcement).
-- Keep previously issued request receipts and the dormant-bed actions intact.
DO $apply$
DECLARE fn regprocedure; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_living_bed_snapshot_before_mycorrhiza(uuid)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$jsonb_build_object('faunaReinforcementCentsPerM2',$s$,
                    $p$jsonb_build_object('activeFaunaReseed',true,'faunaReinforcementCentsPerM2',$p$))),
 ('public.kq_medium_before_companions(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$(b.mulch_code NOT IN ('residues','leaves','straw','chips','kitchen-compost','garden-greens','coffee-compost','terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey') OR b.mulch_code IS NULL)$s$,
                    'public.kq_bed_woodlouse_capacity(b)<3'))),
 ('public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$ cash bigint; cents int; unit_price$s$,$p$
 reseed boolean:=p_command->>'action'='bed-fauna-reseed';
 cash bigint; cents int; minutes int:=0; unit_price$p$),
  jsonb_build_array($s$ IF p_command->>'action' IS DISTINCT FROM 'bed-fauna-reinforce' THEN$s$,$p$
 IF NOT coalesce(reseed,false) AND p_command->>'action' IS DISTINCT FROM 'bed-fauna-reinforce' THEN$p$),
  jsonb_build_array($s$ THEN RAISE EXCEPTION 'kq_bed_reinforce_habitat'; END IF;
 cents:=unit_price*b.area;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN$s$,$p$
 THEN
  IF reseed THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_habitat'; END IF;
  RAISE EXCEPTION 'kq_bed_reinforce_habitat';
 END IF;
 cents:=unit_price*b.area;
 IF reseed AND family='woodlice' THEN cents:=0; minutes:=30; END IF;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents)
  OR (reseed AND p_command->'expectedMinutes' IS DISTINCT FROM to_jsonb(minutes)) THEN$p$),
  jsonb_build_array($s$ IF jsonb_typeof(previous->'animals') IS DISTINCT FROM 'array'
  OR jsonb_array_length(previous->'animals')=0
 THEN RAISE EXCEPTION 'kq_bed_reinforce_population'; END IF;
 capacity_left:=cap-jsonb_array_length(previous->'animals');
 IF capacity_left<=0 THEN RAISE EXCEPTION 'kq_bed_reinforce_capacity'; END IF;$s$,$p$
 IF reseed THEN
  IF NOT public.kq_bed_worm_extinct(CASE WHEN worm THEN h.worm_life ELSE h.arthropod_life END,family)
   THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_population'; END IF;
  IF NOT worm AND (NOT coalesce(round(public.kq_bed_habitat_water(r,at_time)) BETWEEN 42 AND 88,false))
   THEN RAISE EXCEPTION 'kq_bed_arthropod_reseed_water'; END IF;
 ELSE
  IF jsonb_typeof(previous->'animals') IS DISTINCT FROM 'array' OR jsonb_array_length(previous->'animals')=0
   THEN RAISE EXCEPTION 'kq_bed_reinforce_population'; END IF;
  capacity_left:=cap-jsonb_array_length(previous->'animals');
  IF capacity_left<=0 THEN RAISE EXCEPTION 'kq_bed_reinforce_capacity'; END IF;
 END IF;$p$),
  jsonb_build_array($s$    'release',a->'release'||'{"reinforcement":true}'::jsonb) ORDER BY i)
 INTO incoming FROM jsonb_array_elements(seed->'animals') WITH ORDINALITY t(a,i) WHERE i=1;
 previous:=previous||jsonb_build_object('animals',(previous->'animals')||incoming,'serial',n+1);$s$,$p$
    'release',a->'release'||CASE WHEN reseed THEN '{"reintroduction":true}'::jsonb ELSE '{"reinforcement":true}'::jsonb END) ORDER BY i)
 INTO incoming FROM jsonb_array_elements(seed->'animals') WITH ORDINALITY t(a,i) WHERE reseed OR i=1;
 previous:=previous||jsonb_build_object('animals',(previous->'animals')||incoming,'serial',n+jsonb_array_length(incoming));
 IF reseed THEN previous:=previous||jsonb_build_object('cooldown',seed->'cooldown'); END IF;$p$),
  jsonb_build_array($s$ PERFORM public.kq_treasury_initialize(p_user_id);
 UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
 PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
    at_time,'expense_other','suspense',cents,'Renfort du bac vivant');$s$,$p$
 IF minutes>0 THEN PERFORM public.kq_player_work_charge_at(p_user_id,minutes::numeric/60,at_time); END IF;
 IF cents>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
   at_time,'expense_other','suspense',cents,CASE WHEN reseed THEN 'Réintroduction dans le bac vivant' ELSE 'Renfort du bac vivant' END);
 END IF;$p$))),
 ('public.kq_bed_log_receipt()'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$  WHEN 'bed-fauna-reinforce' THEN$s$,$p$
  WHEN 'bed-fauna-reseed' THEN k:='introduce'; detail:=NEW.command->>'kind';
  WHEN 'bed-fauna-reinforce' THEN$p$))),
 ('public.kq_bed_sync_gallery(public.kq_bed_habitat_history,boolean)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$WHERE a#>>'{release,reinforcement}'='true' AND$s$,
                    $p$WHERE (a#>>'{release,reinforcement}'='true' OR a#>>'{release,reintroduction}'='true') AND$p$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   -- Keep the migration safe to rerun without loosening drift checking.
   IF position(b in body)>0 THEN CONTINUE; END IF;
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_active_reseed_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
