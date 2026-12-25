BEGIN;
SET LOCAL lock_timeout='5s';

-- Read the existing funded organic-N book. The same integer proportion is
-- used by kq_companion_organic_v2 on the manual cut. No new credit, nutrient
-- coefficient or enrichment of older unmeasured biomass is introduced.
CREATE FUNCTION public.kq_companion_cut_n_milli(state jsonb,plant jsonb,clippings int,tracked boolean)
RETURNS bigint LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE entry jsonb; mass int; nitrogen bigint;
BEGIN
 IF tracked IS NOT TRUE OR plant->>'container' IS DISTINCT FROM 'bed' OR clippings IS NULL OR clippings<0 THEN RETURN NULL; END IF;
 mass:=(plant->>'biomass')::int;
 entry:=state#>ARRAY['organicV2','live',plant->>'id'];
 IF mass IS NULL OR mass<=0 OR clippings>mass OR entry IS NULL
  OR jsonb_typeof(entry->'n') IS DISTINCT FROM 'number'
  OR (entry->>'mass')::int IS DISTINCT FROM mass THEN RETURN NULL; END IF;
 nitrogen:=(entry->>'n')::bigint;
 IF nitrogen<0 THEN RETURN NULL; END IF;
 RETURN nitrogen*clippings/mass;
END $$;

CREATE FUNCTION public.kq_companion_cut_record(state jsonb,plant jsonb,clippings int,tracked boolean,outside boolean,at_time timestamptz,request_key uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE entry jsonb; history jsonb;
BEGIN
 -- Store the contemporaneous amount before the existing command and trigger
 -- transfer it. Returning a receipt cannot append another entry.
 entry:=jsonb_build_object('id',request_key,'companionId',plant->>'id','species',plant->>'species',
  'at',at_time,'matterPoints',clippings,'disposition',CASE WHEN outside THEN 'outside' ELSE 'keep' END,
  'nitrogenMilliPoints',CASE WHEN outside THEN 0 ELSE public.kq_companion_cut_n_milli(state,plant,clippings,tracked) END);
 history:=coalesce(state->'cutHistoryV1','[]'::jsonb);
 IF EXISTS(SELECT FROM jsonb_array_elements(history) x WHERE x->>'id'=request_key::text) THEN RETURN state; END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY pos),'[]'::jsonb) INTO history
 FROM (SELECT x,pos FROM jsonb_array_elements(history||jsonb_build_array(entry)) WITH ORDINALITY t(x,pos)
       ORDER BY pos DESC LIMIT 48) recent;
 RETURN state||jsonb_build_object('cutHistoryV1',history);
END $$;

CREATE FUNCTION public.kq_companion_cut_reading(state jsonb,tracked boolean)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('previews',coalesce((
  SELECT jsonb_agg(jsonb_build_object('companionId',p->>'id','matterPoints',least(22,(p->>'biomass')::int/3),
   'nitrogenMilliPoints',public.kq_companion_cut_n_milli(state,p,least(22,(p->>'biomass')::int/3),tracked))
   ORDER BY (p->>'position')::int)
  FROM jsonb_array_elements(state->'plants') p
  WHERE p->>'container'='bed' AND p->>'stage'<>'senescent' AND (p->>'biomass')::int>=35
 ),'[]'::jsonb),'history',coalesce(state->'cutHistoryV1','[]'::jsonb))
$$;

-- An exact anchor in the already-validated V3 command. No extra write or
-- clock advancement; the existing companion_state update stores the receipt.
DO $record$
DECLARE fn regprocedure:='public.kq_medium_before_reinforce(uuid,uuid,jsonb)'::regprocedure;
 body text:=pg_get_functiondef(fn);
 anchor text:=$a$   IF p_command->>'residueDisposition'='outside' THEN$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_companion_cut_record_drift'; END IF;
 EXECUTE replace(body,anchor,$b$   IF action='bed-companion-prune' THEN
    state:=public.kq_companion_cut_record(state,a,clippings,b.companion_mineral_at IS NOT NULL,
     coalesce(p_command->>'residueDisposition'='outside',false),at_time,p_request_key);
   END IF;
$b$||anchor);
END $record$;

-- Reuse the companion snapshot's existing projected state. No redundant
-- projection and no mutation on a read.
DO $reading$
DECLARE fn regprocedure:='public.kq_living_bed_snapshot_before_fauna_placement(uuid)'::regprocedure;
 body text:=pg_get_functiondef(fn);
 anchor text:=$a$  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'companions'],plants);$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_companion_cut_snapshot_drift'; END IF;
 EXECUTE replace(body,anchor,anchor||$b$
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'companionCuts'],
    public.kq_companion_cut_reading(state,b.companion_mineral_at IS NOT NULL));$b$);
END $reading$;

REVOKE ALL ON FUNCTION public.kq_companion_cut_n_milli(jsonb,jsonb,int,boolean),
 public.kq_companion_cut_record(jsonb,jsonb,int,boolean,boolean,timestamptz,uuid),
 public.kq_companion_cut_reading(jsonb,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
