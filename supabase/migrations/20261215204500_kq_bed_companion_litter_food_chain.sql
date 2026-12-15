BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional matter units. Previously fragmented material is consumed first;
-- detritivores only fragment what is left. The fragments neither count as
-- transformed material nor enter nitrogen until a later eligible step.
CREATE FUNCTION public.kq_bed_companion_litter_step(
 p_fresh int,p_fragments int,p_processed bigint,p_fungal int,p_detritivores int)
RETURNS jsonb LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('fresh',p_fresh - direct - fed,
   'fragments',p_fragments - mature + fed,'processed',p_processed + direct + mature)
 FROM (SELECT least(p_fresh,3+least(1,greatest(0,p_fungal))) direct,
              least(p_fragments,4+least(1,greatest(0,p_fungal))) mature) t
 CROSS JOIN LATERAL (SELECT least(p_fresh-direct,2*least(2,greatest(0,p_detritivores))) fed) k
$$;

DO $apply$
DECLARE body text; needle text; to_sql text; f regprocedure;
BEGIN
 FOR f,needle,to_sql IN SELECT fn::regprocedure,old_sql,new_sql FROM (VALUES
 ('public.rpc_kq_medium(uuid,uuid,jsonb)',
  $s$plants:=plants||jsonb_build_array(jsonb_build_object('id',p_request_key::text$s$,
  $s$state:=state||jsonb_build_object('litterVersion',2,'fragments',coalesce((state->>'fragments')::int,0));
  plants:=plants||jsonb_build_array(jsonb_build_object('id',p_request_key::text$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$fresh int:=(state->>'fresh')::int; processed bigint:=(state->>'processed')::bigint;$s$,
  $s$fresh int:=(state->>'fresh')::int; processed bigint:=(state->>'processed')::bigint;
 fragments int:=coalesce((state->>'fragments')::int,0); litter_v2 boolean:=state->>'litterVersion'='2';
 litter jsonb; fungal int; detritivores int;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$AND (fresh>0 OR EXISTS(SELECT FROM jsonb_array_elements(plants)$s$,
  $s$AND (fresh>0 OR fragments>0 OR EXISTS(SELECT FROM jsonb_array_elements(plants)$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$helpers:=0;$s$,
  $s$helpers:=0; fungal:=0; detritivores:=0;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$helpers:=CASE WHEN habitat.mycelium[1]>0 THEN 1 ELSE 0 END
     + CASE WHEN coalesce((habitat.pockets#>>'{woodlice,0}')::int,0)>0 THEN 1 ELSE 0 END
     + CASE WHEN habitat.worm_life ? 'epigeic' AND public.kq_bed_worm_has_adult(habitat.worm_life,'epigeic') THEN 1 ELSE 0 END;$s$,
  $s$fungal:=CASE WHEN habitat.mycelium[1]>0 THEN 1 ELSE 0 END;
    detritivores:=CASE WHEN coalesce((habitat.pockets#>>'{woodlice,0}')::int,0)>0 THEN 1 ELSE 0 END
     + CASE WHEN (habitat.pockets#>>'{wormLayers,epigeic,0}')::int>0 AND habitat.worm_life ? 'epigeic'
       AND public.kq_bed_worm_has_adult(habitat.worm_life,'epigeic') THEN 1 ELSE 0 END;
    helpers:=fungal+CASE WHEN coalesce((habitat.pockets#>>'{woodlice,0}')::int,0)>0 THEN 1 ELSE 0 END
     + CASE WHEN habitat.worm_life ? 'epigeic' AND public.kq_bed_worm_has_adult(habitat.worm_life,'epigeic') THEN 1 ELSE 0 END;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$IF fresh>0 AND shared_water BETWEEN 38 AND 88 AND coalesce(air,50)>=30 THEN
   lit:=least(fresh,5+helpers); fresh:=fresh-lit; processed:=processed+lit;
  END IF;$s$,
  $s$IF (fresh>0 OR fragments>0) AND shared_water BETWEEN 38 AND 88 AND coalesce(air,50)>=30 THEN
   IF litter_v2 THEN
    litter:=public.kq_bed_companion_litter_step(fresh,fragments,processed,fungal,detritivores);
    fresh:=(litter->>'fresh')::int; fragments:=(litter->>'fragments')::int; processed:=(litter->>'processed')::bigint;
   ELSE lit:=least(fresh,5+helpers); fresh:=fresh-lit; processed:=processed+lit; END IF;
  END IF;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$AND fresh=0;$s$,$s$AND fresh=0 AND fragments=0;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$'plants',plants,'fresh',fresh,'processed',processed);$s$,
  $s$'plants',plants,'fresh',fresh,'processed',processed)
  ||CASE WHEN litter_v2 THEN jsonb_build_object('fragments',fragments) ELSE '{}'::jsonb END;$s$),
 ('public.kq_living_bed_snapshot(uuid)',
  $s$WHERE n.user_id=b.user_id AND n.zone_id=b.zone_id),0)));$s$,
  $s$WHERE n.user_id=b.user_id AND n.zone_id=b.zone_id),0)) ||
   CASE WHEN state->>'litterVersion'='2' THEN jsonb_build_object('fragments',state->'fragments') ELSE '{}'::jsonb END);$s$)
 ) changes(fn,old_sql,new_sql)
 LOOP
  body:=replace(pg_get_functiondef(f),E'\r\n',E'\n');
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_litter_chain_drift: % / %',f,needle; END IF;
  EXECUTE replace(body,needle,to_sql);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_companion_litter_step(int,int,bigint,int,int) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
