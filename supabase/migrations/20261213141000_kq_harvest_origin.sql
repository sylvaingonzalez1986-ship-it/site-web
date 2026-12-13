BEGIN;
SET LOCAL lock_timeout='5s';

-- Read from the frozen source run. Never use the active tab or current floor.
CREATE FUNCTION public.kq_harvest_origin(p_run public.kq_runs) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE zone_id text:=p_run.warehouse_zone_id; zone_name text; area int;
 kind text:=CASE WHEN p_run.campaign_id IS NOT NULL THEN 'campaign' ELSE 'manual' END;
 soil jsonb:=p_run.state->'livingBedFlowerProfile';
BEGIN
 IF zone_id IS NULL OR length(btrim(zone_id)) NOT BETWEEN 1 AND 80
  OR p_run.state#>>'{warehouse,zoneId}' IS DISTINCT FROM zone_id
  OR jsonb_typeof(p_run.state#>'{warehouse,activeAreaM2}') IS DISTINCT FROM 'number'
  OR coalesce(p_run.state#>>'{warehouse,activeAreaM2}','') !~ '^[1-9][0-9]{0,3}$'
 THEN RETURN NULL; END IF;
 area:=(p_run.state#>>'{warehouse,activeAreaM2}')::int;
 SELECT left(nullif(btrim(z->>'name'),''),100) INTO zone_name
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_run.state#>'{warehouse,zones}')='array'
   THEN p_run.state#>'{warehouse,zones}' ELSE '[]'::jsonb END) z
 WHERE z->>'id'=zone_id LIMIT 1;
 -- A historical campaign has no habitat readings. Do not copy the leader's
 -- contribution or invent a zero for a culture which was never tracked.
 IF kind<>'manual' OR soil->>'zoneId' IS DISTINCT FROM zone_id OR soil->'area' IS DISTINCT FROM to_jsonb(area) THEN
  soil:=NULL;
 END IF;
 RETURN jsonb_strip_nulls(jsonb_build_object('source',kind,'zoneId',zone_id,'zoneName',zone_name,'areaM2',area,'soil',soil));
END $$;

CREATE OR REPLACE FUNCTION public.kq_drying_pending_transfers(p_owner uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('flowerId',f.id,'varietyName',f.variety_name,
  'units',public.kq_storage_harvest_units(f.id),'readyAt',public.kq_drying_transfer_ready_at(r.state),
  'source',CASE WHEN r.state ? 'campaignDrying' THEN 'campaign' ELSE 'manual' END)
  ||CASE WHEN o.origin IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('origin',o.origin) END
  ORDER BY f.created_at,f.id),'[]'::jsonb)
 FROM public.kq_flowers f JOIN public.kq_runs r ON r.id=f.run_id AND r.user_id=f.owner_id
 CROSS JOIN LATERAL (SELECT public.kq_harvest_origin(r) origin) o
 WHERE f.owner_id=$1 AND f.status::text='available' AND public.kq_drying_requires_transfer(r.state)
  AND NOT EXISTS(SELECT 1 FROM public.kq_storage_lots s WHERE s.flower_id=f.id)
$$;

CREATE FUNCTION public.kq_stamp_storage_origin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE origin jsonb;
BEGIN
 SELECT public.kq_harvest_origin(r) INTO origin FROM public.kq_flowers f
 JOIN public.kq_runs r ON r.id=f.run_id AND r.user_id=f.owner_id
 WHERE f.id=NEW.flower_id AND f.owner_id=NEW.user_id;
 IF origin IS NOT NULL THEN NEW.state:=NEW.state||jsonb_build_object('origin',origin); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_stamp_storage_origin BEFORE INSERT ON public.kq_storage_lots
 FOR EACH ROW EXECUTE FUNCTION public.kq_stamp_storage_origin();

REVOKE ALL ON FUNCTION public.kq_harvest_origin(public.kq_runs),public.kq_drying_pending_transfers(uuid),
 public.kq_stamp_storage_origin() FROM PUBLIC,anon,authenticated,service_role;
-- Do not update stored lots or reconstruct absent histories.
COMMIT;
