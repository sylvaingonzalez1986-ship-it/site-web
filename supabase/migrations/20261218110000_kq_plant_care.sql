BEGIN;

-- The server replays named commands against the crop. This RPC may only append
-- one entry to that journal; it never replaces the crop, its inventory or score.
CREATE FUNCTION public.rpc_kq_plant_care(p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,p_stage integer,p_care jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  r public.kq_runs%rowtype;
  old_care jsonb;
  n integer;
BEGIN
  SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
    AND campaign_id IS NULL AND warehouse_zone_id IS NOT NULL FOR UPDATE;
  IF NOT FOUND OR r.state->>'rulesVersion' IS DISTINCT FROM '3'
    OR r.state#>>'{warehouse,version}' IS DISTINCT FROM '2'
    OR r.state#>>'{warehouse,zoneId}' IS DISTINCT FROM r.warehouse_zone_id
    OR r.state->>'phase'='complete' OR r.state->>'cultureDead'='true'
    OR r.state ? 'campaign' OR r.state ? 'plantReceipt'
    OR jsonb_typeof(r.state->'cultureCycle') IS DISTINCT FROM 'object'
    OR r.state->'cultureCycle' ?| ARRAY['migratedAt','legacyStartedAt','harvestedAt']
    OR jsonb_typeof(p_care) IS DISTINCT FROM 'object' OR p_care->>'zoneId' IS DISTINCT FROM r.warehouse_zone_id
    OR p_care->'version' IS DISTINCT FROM '1'::jsonb
    OR (p_care - ARRAY['version','zoneId','revision','entries']) <> '{}'::jsonb
    OR jsonb_typeof(p_care->'entries') IS DISTINCT FROM 'array' OR length(p_care::text)>8192 THEN RETURN NULL; END IF;
  IF r.state#>>'{cultureCycle,events,1,opensAt}' IS NULL OR r.state#>>'{cultureCycle,events,4,opensAt}' IS NULL
    OR r.state->>'phase' NOT IN ('prepare','rolled','resolved') THEN RETURN NULL; END IF;
  old_care:=r.state->'plantCare';
  IF old_care=p_care THEN RETURN jsonb_build_object('replayed',true); END IF;
  n:=jsonb_array_length(p_care->'entries');
  IF p_expected_updated_at IS DISTINCT FROM r.updated_at OR p_stage IS NULL OR p_stage NOT BETWEEN 0 AND 3
    OR r.state->>'stageIndex' IS DISTINCT FROM p_stage::text OR n NOT BETWEEN 1 AND 32
    OR p_care->'revision' IS DISTINCT FROM to_jsonb(n)
    OR ((p_care->'entries') - (n-1)) IS DISTINCT FROM coalesce(old_care->'entries','[]'::jsonb)
    OR coalesce(p_care#>>'{entries,-1,command,kind}','') NOT IN ('orient','section','defoliate','thin')
    OR (p_care#>'{entries,-1}') - ARRAY['tick','command'] <> '{}'::jsonb
    OR jsonb_typeof(p_care#>'{entries,-1,tick}') IS DISTINCT FROM 'number'
    OR coalesce(p_care#>>'{entries,-1,tick}','') !~ '^([0-9]|[12][0-9])$'
    OR (p_care#>>'{entries,-1,tick}')::int < coalesce((old_care#>>'{entries,-1,tick}')::int,0)
    OR clock_timestamp() < (r.state#>>'{cultureCycle,events,1,opensAt}')::timestamptz
    OR clock_timestamp() >= (r.state#>>'{cultureCycle,events,4,opensAt}')::timestamptz
    THEN RETURN NULL; END IF;
  UPDATE public.kq_runs SET state=jsonb_set(state,'{plantCare}',p_care),updated_at=greatest(clock_timestamp(),r.updated_at+interval '1 microsecond')
    WHERE id=r.id AND user_id=p_user_id;
  RETURN jsonb_build_object('replayed',false);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_plant_care(uuid,uuid,timestamptz,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_plant_care(uuid,uuid,timestamptz,integer,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
