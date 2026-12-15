BEGIN;
SET LOCAL lock_timeout='5s';

-- NULL preserves established saves and their previous whole-bed calculation.
ALTER TABLE public.kq_bed_root_water_windows ADD COLUMN root_layer smallint
 CHECK(root_layer BETWEEN 0 AND 2);

-- Gameplay classes, not measured depths or species-specific constants.
CREATE FUNCTION public.kq_bed_root_layer(p_species text,p_phase int)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_phase=2 AND p_species IN ('basil','marigold') THEN 1 ELSE 0 END
$$;

CREATE FUNCTION public.kq_bed_companion_active_root(a jsonb,p_at timestamptz)
RETURNS int LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN a->>'localRoots'='true' AND a->>'container'='bed' AND a->>'stage'<>'senescent'
  THEN public.kq_bed_root_layer(a->>'species',CASE WHEN public.kq_game_elapsed_seconds(
   (a->>'plantedAt')::timestamptz,p_at,public.rpc_kq_game_clock_cutover())>=12*14400 THEN 2 ELSE 1 END) END
$$;

-- Redistribute only the loss ALREADY contained in the next target. This
-- does not alter the scalar curve, add a second uptake or touch the water
-- receipt. Remaining losses (e.g. drying) follow the original rule.
CREATE FUNCTION public.kq_bed_root_redistribute(
 p_user uuid,p_zone text,p_pockets jsonb,p_target int,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 cut timestamptz:=public.rpc_kq_game_clock_cutover();
 since timestamptz:=p_at-interval '6 hours';
 w int[]; loss int; take int; part record;
BEGIN
 IF jsonb_typeof(p_pockets->'water') IS DISTINCT FROM 'array' THEN RETURN p_pockets; END IF;
 IF jsonb_array_length(p_pockets->'water')<>3 OR p_target IS NULL OR p_at IS NULL THEN RETURN p_pockets; END IF;
 w:=ARRAY[(p_pockets#>>'{water,0}')::int,(p_pockets#>>'{water,1}')::int,(p_pockets#>>'{water,2}')::int];
 loss:=w[1]+w[2]+w[3]-3*p_target;
 IF loss IS NULL OR loss<=0 THEN RETURN p_pockets; END IF;
 -- Convert previous-side time across the speed change, not by division
 -- on the current side of the change alone.
 IF cut IS NOT NULL AND p_at>cut THEN
  since:=CASE WHEN extract(epoch FROM p_at-cut)*3>=21600 THEN p_at-interval '2 hours'
   ELSE cut-(21600-3*extract(epoch FROM p_at-cut))*interval '1 second' END;
 END IF;
 FOR part IN SELECT r.root_layer+1 AS idx,
   round(sum(r.demand_per_day*3*public.kq_game_elapsed_seconds(
     greatest(r.starts_at,since),least(r.ends_at,p_at),cut)/14400))::int AS wanted
  FROM public.kq_bed_root_water_windows r
  WHERE r.user_id=p_user AND r.zone_id=p_zone AND r.root_layer IS NOT NULL
   AND r.starts_at<p_at AND r.ends_at>since AND r.ends_at>r.starts_at
  GROUP BY r.root_layer ORDER BY r.root_layer DESC
 LOOP
  take:=least(loss,w[part.idx],part.wanted);
  w[part.idx]:=w[part.idx]-take;loss:=loss-take;
  EXIT WHEN loss=0;
 END LOOP;
 RETURN jsonb_set(p_pockets,'{water}',to_jsonb(w));
END $$;

DO $apply$
DECLARE body text; needle text; to_sql text; f regprocedure;
BEGIN
 FOR f,needle,to_sql IN SELECT fn::regprocedure,old_sql,new_sql FROM (VALUES
 ('public.rpc_kq_medium(uuid,uuid,jsonb)',
  $s$starts_at,ends_at,demand_per_day)
  SELECT p_user_id,z,p_request_key,phase,$s$,
  $s$starts_at,ends_at,demand_per_day,root_layer)
  SELECT p_user_id,z,p_request_key,phase,$s$),
 ('public.rpc_kq_medium(uuid,uuid,jsonb)',
  $s$(cfg->>'waterUse')::numeric/(denominator*greatest(1,b.area))
  FROM (VALUES$s$,
  $s$(cfg->>'waterUse')::numeric/(denominator*greatest(1,b.area)),public.kq_bed_root_layer(species,phase)
  FROM (VALUES$s$),
 ('public.rpc_kq_medium(uuid,uuid,jsonb)',
  $s$'position',pos,'stage','seedling','age',0,$s$,
  $s$'position',pos,'localRoots',container='bed','stage','seedling','age',0,$s$),
 ('public.kq_bed_pockets_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,timestamptz,boolean)',
  $s$pocket:=public.kq_bed_pockets_step(h.pockets,p_water,food,$s$,
  $s$pocket:=public.kq_bed_pockets_step(CASE WHEN p_dry_tail OR b.companion_state IS NULL THEN h.pockets ELSE
   public.kq_bed_root_redistribute(b.user_id,b.zone_id,h.pockets,p_water,p_at) END,p_water,food,$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$lit int; flower int; stage text; unhealthy boolean;$s$,
  $s$lit int; flower int; stage text; unhealthy boolean; layer_profile jsonb; root_layer int; layer_load int[]; other_roots int;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$shared_water:=NULL; air:=NULL;$s$,$s$shared_water:=NULL; air:=NULL; layer_profile:=NULL;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$shared_water:=coalesce((habitat.pockets#>>'{water,0}')::int,habitat.water_last);$s$,
  $s$layer_profile:=habitat.pockets->'water';
    shared_water:=coalesce((layer_profile->>0)::int,habitat.water_last);$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$water:=CASE WHEN a->>'container'='pot' THEN (a->>'water')::int ELSE shared_water END;$s$,
  $s$root_layer:=public.kq_bed_companion_active_root(a,sample_at);
   water:=CASE WHEN a->>'container'='pot' THEN (a->>'water')::int
    WHEN root_layer IS NOT NULL THEN (layer_profile->>root_layer)::int ELSE shared_water END;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$FROM jsonb_array_elements(plants) a0 WHERE a0->>'container'='bed';$s$,
  $s$FROM jsonb_array_elements(plants) a0 WHERE a0->>'container'='bed';
  SELECT ARRAY[coalesce(sum(roots) FILTER(WHERE depth=0),0),coalesce(sum(roots) FILTER(WHERE depth=1),0),
   coalesce(sum(roots) FILTER(WHERE depth=2),0)]::int[] INTO layer_load
   FROM (SELECT coalesce(public.kq_bed_companion_active_root(q,sample_at),0) depth,(q->>'roots')::int roots
    FROM jsonb_array_elements(plants) q WHERE q->>'container'='bed' AND q->>'stage'<>'senescent') local;$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$IF a->>'container'='bed' THEN grow:=greatest(1,grow-greatest(0,root_load-65)/30); END IF;$s$,
  $s$IF root_layer IS NOT NULL THEN
    other_roots:=greatest(0,layer_load[root_layer+1]-(a->>'roots')::int);
    grow:=greatest(1,grow-other_roots/30);
   ELSIF a->>'container'='bed' THEN grow:=greatest(1,grow-greatest(0,root_load-65)/30); END IF;$s$),
 ('public.kq_basil_capture_arrival(public.kq_runs,public.kq_living_beds,timestamptz)',
  $s$ELSE surface_water BETWEEN 38 AND 88 AND history.air_last>=30 END$s$,
  $s$WHEN public.kq_bed_companion_active_root(p,scheduled) IS NOT NULL THEN
       (history.pockets->'water'->>public.kq_bed_companion_active_root(p,scheduled))::int BETWEEN 38 AND 88 AND history.air_last>=30
      ELSE surface_water BETWEEN 38 AND 88 AND history.air_last>=30 END$s$),
 ('public.kq_living_bed_snapshot(uuid)',
  $s$state jsonb; plants jsonb; current_water jsonb;$s$,
  $s$state jsonb; plants jsonb; current_water jsonb; layer_profile jsonb;$s$),
 ('public.kq_living_bed_snapshot(uuid)',
  $s$SELECT coalesce(jsonb_agg(CASE WHEN a->>'container'='bed' THEN a||jsonb_build_object('water',current_water) ELSE a END ORDER BY (a->>'position')::int),'[]'::jsonb)
   INTO plants FROM jsonb_array_elements(state->'plants') a;$s$,
  $s$layer_profile:=base#>ARRAY['beds',b.zone_id,'colonies','habitat','pockets','water'];
  SELECT coalesce(jsonb_agg(CASE WHEN l.depth IS NOT NULL THEN a||jsonb_build_object('water',layer_profile->l.depth,'rootLayer',l.depth)
    WHEN a->>'container'='bed' THEN a||jsonb_build_object('water',current_water) ELSE a END ORDER BY (a->>'position')::int),'[]'::jsonb)
   INTO plants FROM jsonb_array_elements(state->'plants') a
   CROSS JOIN LATERAL (SELECT public.kq_bed_companion_active_root(a,statement_timestamp()) depth) l;$s$)
 ) changes(fn,old_sql,new_sql)
 LOOP
  body:=replace(pg_get_functiondef(f),E'\r\n',E'\n');
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_local_root_drift: % / %',f,needle; END IF;
  EXECUTE replace(body,needle,to_sql);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_root_layer(text,int),public.kq_bed_companion_active_root(jsonb,timestamptz),
 public.kq_bed_root_redistribute(uuid,text,jsonb,int,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
