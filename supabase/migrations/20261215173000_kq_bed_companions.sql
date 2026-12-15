BEGIN;
SET LOCAL lock_timeout='5s';

-- All units below are fictional game points. No synthesis of legacy plants or
-- historic litter. One bounded state per existing physical bed, owner locked.
ALTER TABLE public.kq_living_beds ADD COLUMN companion_state jsonb;

CREATE FUNCTION public.kq_bed_companion_catalog(p_species text) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE p_species
  WHEN 'basil' THEN '{"price":500,"growth":6,"flowerAt":59,"flowerEnd":92,"maxAge":64,"coverRate":90,"rootRate":85,"waterUse":4}'
  WHEN 'alyssum' THEN '{"price":600,"growth":7,"flowerAt":44,"flowerEnd":86,"maxAge":52,"coverRate":100,"rootRate":65,"waterUse":3}'
  WHEN 'thyme' THEN '{"price":700,"growth":4,"flowerAt":62,"flowerEnd":96,"maxAge":108,"coverRate":70,"rootRate":74,"waterUse":2}'
  WHEN 'marigold' THEN '{"price":800,"growth":5,"flowerAt":50,"flowerEnd":93,"maxAge":72,"coverRate":88,"rootRate":90,"waterUse":4}'
 END::jsonb
$$;

-- 14400 effective seconds = one business-calendar day. Keep a slot cursor;
-- projections never write. Long tails are bounded once all plants senesce.
-- The native habitat cursor advances once through the same authoritative
-- layered samples. Never backdate a sample through its last known cursor.
-- A separate pot spends only its own reserve and never borrows bed water.
CREATE FUNCTION public.kq_bed_companion_project(state jsonb,p_at timestamptz,b public.kq_living_beds DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 anchor_at timestamptz:=(state->>'at')::timestamptz; cut timestamptz:=public.rpc_kq_game_clock_cutover();
 elapsed numeric:=public.kq_game_elapsed_seconds(anchor_at,p_at,cut);
 days int:=least(240,floor(elapsed/14400)); i int;
 a jsonb; plants jsonb:=state->'plants'; out_plants jsonb; cfg jsonb;
 shared_water int:=(state->>'sharedWater')::int; air int:=(state->>'sharedAir')::int;
 fresh int:=(state->>'fresh')::int; processed bigint:=(state->>'processed')::bigint;
 water int; mass int; age int; grow int; layer int; root_load int;
 lit int; flower int; stage text; unhealthy boolean;
 habitat public.kq_bed_habitat_history%rowtype; crop public.kq_runs%rowtype;
 has_habitat boolean:=false; cursor_at timestamptz; sample_at timestamptz; helpers int;
BEGIN
 IF state IS NULL OR p_at IS NULL OR days<1 THEN RETURN state; END IF;
 IF b.user_id IS NOT NULL AND (fresh>0 OR EXISTS(SELECT FROM jsonb_array_elements(plants) p WHERE p->>'container'='bed')) THEN
  SELECT * INTO habitat FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
  has_habitat:=FOUND;
  IF has_habitat AND habitat.closed_at IS NULL THEN
   SELECT * INTO crop FROM public.kq_runs WHERE id=habitat.run_id AND user_id=b.user_id AND campaign_id IS NULL AND status='active';
   has_habitat:=FOUND;
   cursor_at:=greatest(public.kq_game_elapsed_deadline(habitat.since,habitat.slot*21600::numeric,cut),crop.warehouse_water_at);
  ELSIF has_habitat THEN
   cursor_at:=public.kq_game_elapsed_deadline(coalesce(habitat.rest_anchor_at,habitat.closed_at),
    (habitat.rest_slot-habitat.rest_anchor_slot)*21600::numeric,cut);
  END IF;
 END IF;
 FOR i IN 1..days LOOP
  helpers:=0;
  sample_at:=public.kq_game_elapsed_deadline(anchor_at,i*14400::numeric,cut);
  IF b.user_id IS NOT NULL THEN
   shared_water:=NULL; air:=NULL;
   IF has_habitat AND cursor_at IS NOT NULL AND sample_at>=cursor_at THEN
    IF habitat.closed_at IS NULL THEN
     habitat:=public.kq_bed_habitat_project(habitat,crop,coalesce((b.mix#>>'{profile,air}')::int,50),sample_at);
    ELSE habitat:=public.kq_bed_rest_project(habitat,b,sample_at); END IF;
    shared_water:=coalesce((habitat.pockets#>>'{water,0}')::int,habitat.water_last);
    air:=habitat.air_last;
    helpers:=CASE WHEN habitat.mycelium[1]>0 THEN 1 ELSE 0 END
     + CASE WHEN coalesce((habitat.pockets#>>'{woodlice,0}')::int,0)>0 THEN 1 ELSE 0 END
     + CASE WHEN habitat.worm_life ? 'epigeic' AND public.kq_bed_worm_has_adult(habitat.worm_life,'epigeic') THEN 1 ELSE 0 END;
   END IF;
  END IF;
  out_plants:='[]'::jsonb;
  SELECT coalesce(sum((a0->>'roots')::int),0) INTO root_load
  FROM jsonb_array_elements(plants) a0 WHERE a0->>'container'='bed';
  IF fresh>0 AND shared_water BETWEEN 38 AND 88 AND coalesce(air,50)>=30 THEN
   lit:=least(fresh,5+helpers); fresh:=fresh-lit; processed:=processed+lit;
  END IF;
  FOR a IN SELECT value FROM jsonb_array_elements(plants) LOOP
   -- A late planting does not consume one whole day at the next global tick.
   IF public.kq_game_elapsed_seconds((a->>'plantedAt')::timestamptz,sample_at,cut)<14400 THEN
    out_plants:=out_plants||jsonb_build_array(a);
    CONTINUE;
   END IF;
   cfg:=public.kq_bed_companion_catalog(a->>'species');
   age:=(a->>'age')::int; mass:=(a->>'biomass')::int;
   water:=CASE WHEN a->>'container'='pot' THEN (a->>'water')::int ELSE shared_water END;
   grow:=(cfg->>'growth')::int;
   unhealthy:=water IS NULL OR water<38 OR water>88 OR (a->>'container'='bed' AND coalesce(air,50)<30);
   IF a->>'container'='bed' THEN grow:=greatest(1,grow-greatest(0,root_load-65)/30); END IF;
   IF a->>'stage'='senescent' OR age>=(cfg->>'maxAge')::int THEN
    lit:=least(mass,4); mass:=mass-lit; IF a->>'container'='bed' THEN fresh:=fresh+lit; END IF; stage:='senescent';
   ELSE
    age:=age+1;
    IF water IS NOT NULL AND unhealthy AND age>3 THEN mass:=greatest(0,mass-1);
    ELSIF NOT unhealthy THEN mass:=least(100,mass+grow); END IF;
    stage:=CASE WHEN mass=0 THEN 'senescent' WHEN mass<23 THEN 'seedling'
     WHEN mass BETWEEN (cfg->>'flowerAt')::int AND (cfg->>'flowerEnd')::int AND NOT unhealthy THEN 'flowering'
     ELSE 'growing' END;
   END IF;
   flower:=CASE WHEN stage='flowering' THEN mass ELSE 0 END;
   IF a->>'container'='pot' AND stage<>'senescent' THEN water:=greatest(0,water-(cfg->>'waterUse')::int); END IF;
   a:=a||jsonb_build_object('age',age,'biomass',mass,'water',water,'stage',stage,'flowers',flower,
    'cover',mass*(cfg->>'coverRate')::int/100,'roots',mass*(cfg->>'rootRate')::int/100);
   out_plants:=out_plants||jsonb_build_array(a);
  END LOOP;
  plants:=out_plants;
  EXIT WHEN NOT EXISTS (SELECT FROM jsonb_array_elements(plants) a0
   WHERE a0->>'stage'<>'senescent' OR (a0->>'biomass')::int>0)
   AND fresh=0;
 END LOOP;
 RETURN state||jsonb_build_object('at',public.kq_game_elapsed_deadline(anchor_at,floor(elapsed/14400)*14400,cut),
  'plants',plants,'fresh',fresh,'processed',processed);
END $$;

-- Snapshot command contract. Existing source produces habitat, including
-- true current layer moisture. Use it for display only, not for backdating.
ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_companions;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_companions(p_user);
 b public.kq_living_beds%rowtype; state jsonb; plants jsonb; current_water jsonb;
BEGIN
 base:=base||jsonb_build_object('companionOptions',jsonb_build_object('potCents',300,'prices',(
  SELECT jsonb_object_agg(species,public.kq_bed_companion_catalog(species)->'price')
  FROM unnest(ARRAY['basil','alyssum','thyme','marigold']) species
 )));
 FOR b IN SELECT * FROM public.kq_living_beds WHERE user_id=p_user AND companion_state IS NOT NULL LOOP
  state:=public.kq_bed_companion_project(b.companion_state,statement_timestamp(),b);
  current_water:=coalesce(base#>ARRAY['beds',b.zone_id,'colonies','habitat','pockets','water','0'],
   base#>ARRAY['beds',b.zone_id,'colonies','habitat','water']);
  SELECT coalesce(jsonb_agg(CASE WHEN a->>'container'='bed' THEN a||jsonb_build_object('water',current_water) ELSE a END ORDER BY (a->>'position')::int),'[]'::jsonb)
   INTO plants FROM jsonb_array_elements(state->'plants') a;
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'companions'],plants);
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'companionLitter'],
   jsonb_build_object('fresh',state->'fresh','processed',state->'processed'));
 END LOOP;
 RETURN base;
END $$;

-- Checkpoint BEFORE authoritative water/bed changes while the old native
-- curve is still available. Idempotent receipt replays do not reach writes.
CREATE FUNCTION public.kq_bed_companion_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; at_time timestamptz;
BEGIN
 IF TG_TABLE_NAME='kq_living_beds' THEN
  IF OLD.companion_state IS NOT NULL AND
   (NEW.active_run,NEW.mix,NEW.covered,NEW.mulch_code,NEW.mulch_since,NEW.mulch_until) IS DISTINCT FROM
   (OLD.active_run,OLD.mix,OLD.covered,OLD.mulch_code,OLD.mulch_since,OLD.mulch_until) THEN
   NEW.companion_state:=public.kq_bed_companion_project(OLD.companion_state,clock_timestamp(),OLD);
  END IF;
  RETURN NEW;
 ELSIF TG_TABLE_NAME='kq_runs' THEN
  IF OLD.status<>'active' OR OLD.warehouse_zone_id IS NULL OR
   (NEW.warehouse_water_at,NEW.warehouse_water_percent,NEW.status) IS NOT DISTINCT FROM
   (OLD.warehouse_water_at,OLD.warehouse_water_percent,OLD.status) THEN RETURN NEW; END IF;
  at_time:=CASE WHEN NEW.status<>'active' THEN clock_timestamp()
   ELSE coalesce(NEW.warehouse_water_at,clock_timestamp()) END;
  SELECT * INTO b FROM public.kq_living_beds WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id;
 ELSE
  IF NEW.rest_anchor_at IS NOT DISTINCT FROM OLD.rest_anchor_at OR NEW.rest_anchor_at IS NULL
   OR OLD.closed_at IS NULL THEN RETURN NEW; END IF;
  at_time:=NEW.rest_anchor_at;
  SELECT * INTO b FROM public.kq_living_beds WHERE user_id=OLD.user_id AND zone_id=OLD.zone_id;
 END IF;
 IF b.companion_state IS NOT NULL THEN
  UPDATE public.kq_living_beds SET companion_state=public.kq_bed_companion_project(b.companion_state,at_time,b)
   WHERE user_id=b.user_id AND zone_id=b.zone_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_kq_bed_companions_before_bed BEFORE UPDATE OF active_run,mix,covered,mulch_code,mulch_since,mulch_until
 ON public.kq_living_beds FOR EACH ROW EXECUTE FUNCTION public.kq_bed_companion_checkpoint();
CREATE TRIGGER aa_kq_bed_companions_before_crop BEFORE UPDATE OF warehouse_water_at,warehouse_water_percent,status
 ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_bed_companion_checkpoint();
CREATE TRIGGER aa_kq_bed_companions_before_rest_water BEFORE UPDATE OF rest_anchor_at ON public.kq_bed_habitat_history
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_companion_checkpoint();

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_companions;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; action text:=p_command->>'action'; species text:=p_command->>'species';
 container text:=p_command->>'container'; ident text:=p_command->>'companionId'; pos int; cfg jsonb;
 b public.kq_living_beds%rowtype; a jsonb; state jsonb; plants jsonb; h jsonb; original jsonb; idx int;
 cash bigint; cents int; mass int; clippings int; at_time timestamptz;
BEGIN
 IF action IS NULL OR action NOT IN ('bed-companion-plant','bed-companion-prune','bed-companion-remove','bed-companion-water') THEN
  RETURN public.kq_medium_before_companions(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 IF action='bed-companion-plant' THEN
  cfg:=public.kq_bed_companion_catalog(species);
  IF cfg IS NULL OR container IS NULL OR container NOT IN ('bed','pot')
   OR jsonb_typeof(p_command->'position') IS DISTINCT FROM 'number'
   OR (p_command->>'position') !~ '^[0-3]$' THEN RAISE EXCEPTION 'kq_bed_companion_invalid'; END IF;
  pos:=(p_command->>'position')::int;
 ELSE
  IF ident IS NULL OR ident !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  THEN RAISE EXCEPTION 'kq_bed_companion_invalid'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_companions(p_user_id,NULL,NULL);
 END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
  WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area)) THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 at_time:=clock_timestamp();
 state:=public.kq_bed_companion_project(b.companion_state,at_time,b);
 IF state IS NULL THEN
  h:=public.kq_bed_habitat_summary(b,at_time);
  state:=jsonb_build_object('at',at_time,'plants','[]'::jsonb,'fresh',0,'processed',0,
   'sharedWater',coalesce((h#>>'{pockets,water,0}')::int,(h->>'water')::int),'sharedAir',(h->>'airIndex')::int);
 END IF;
 plants:=state->'plants';
 IF action='bed-companion-plant' THEN
  IF EXISTS(SELECT FROM jsonb_array_elements(plants) p WHERE (p->>'position')::int=pos) THEN RAISE EXCEPTION 'kq_bed_companion_slot'; END IF;
  IF container='bed' AND (SELECT count(*) FROM jsonb_array_elements(plants) p WHERE p->>'container'='bed')>=least(4,b.area*2)
   THEN RAISE EXCEPTION 'kq_bed_companion_capacity'; END IF;
  cents:=(cfg->>'price')::int+CASE WHEN container='pot' THEN 300 ELSE 0 END;
  IF p_command->'expectedPriceCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
  IF cash<cents THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
    at_time,'expense_other','suspense',cents,'Kanab Quest · plante compagne');
  plants:=plants||jsonb_build_array(jsonb_build_object('id',p_request_key::text,'species',species,'container',container,
   'position',pos,'stage','seedling','age',0,'biomass',12,'cover',12*(cfg->>'coverRate')::int/100,'roots',12*(cfg->>'rootRate')::int/100,
   'flowers',0,'water',CASE WHEN container='pot' THEN 72 ELSE (state->>'sharedWater')::int END,'plantedAt',at_time));
 ELSE
  SELECT value,(n-1)::int INTO a,idx FROM jsonb_array_elements(plants) WITH ORDINALITY p(value,n) WHERE p.value->>'id'=ident;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_companion_missing'; END IF;
  mass:=(a->>'biomass')::int;
  IF action='bed-companion-water' THEN
   IF a->>'container'<>'pot' OR a->>'stage'='senescent' OR (a->>'water')::int>=65 THEN RAISE EXCEPTION 'kq_bed_companion_water'; END IF;
   plants:=jsonb_set(plants,ARRAY[idx::text,'water'],to_jsonb(least(72,(a->>'water')::int+24)));
  ELSE
   IF action='bed-companion-prune' AND (a->>'stage'='senescent' OR mass<35)
   THEN RAISE EXCEPTION 'kq_bed_companion_prune'; END IF;
   clippings:=CASE WHEN action='bed-companion-remove' THEN mass ELSE least(22,mass/3) END;
   IF action='bed-companion-remove' THEN plants:=plants-idx;
   ELSE
    cfg:=public.kq_bed_companion_catalog(a->>'species'); mass:=mass-clippings;
    plants:=jsonb_set(plants,ARRAY[idx::text],a||jsonb_build_object('biomass',mass,
     'cover',mass*(cfg->>'coverRate')::int/100,'roots',mass*(cfg->>'rootRate')::int/100,'flowers',0,'stage','growing'));
   END IF;
   state:=state||jsonb_build_object('fresh',(state->>'fresh')::int+clippings);
  END IF;
 END IF;
 UPDATE public.kq_living_beds SET revision=revision+1,companion_state=state||jsonb_build_object('plants',plants) WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 PERFORM public.kq_bed_log_action(p_user_id,z,action,coalesce(species,a->>'species'),at_time);
 RETURN public.kq_medium_before_companions(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_bed_companion_catalog(text),public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds),
 public.kq_living_bed_snapshot_before_companions(uuid),public.kq_living_bed_snapshot(uuid),public.kq_bed_companion_checkpoint(),
 public.kq_medium_before_companions(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
