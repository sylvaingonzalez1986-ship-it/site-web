BEGIN;
SET LOCAL lock_timeout='5s';

-- Read only the newest sealed sample for each visible bed, including an
-- empty sample. Do not revive a former debit when the latest uptake is zero.
-- The private receipt table remains inaccessible to all API roles.
DO $migration$
DECLARE body text:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor text:=$old$   base:=jsonb_set(base,ARRAY['beds',b.zone_id,'resources'],j-ARRAY['lastDoseAt','mgSeen']);$old$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
  RAISE EXCEPTION 'kq_companion_uptake_snapshot_drift';
 END IF;
 EXECUTE replace(body,anchor,anchor||$addition$
   IF b.companion_mineral_at IS NOT NULL AND
      jsonb_array_length(coalesce(base#>ARRAY['beds',b.zone_id,'companions'],'[]'::jsonb))>0 THEN
    base:=coalesce((
     SELECT jsonb_set(base,ARRAY['beds',b.zone_id,'companionMineralReading'],
      jsonb_build_object('at',r.at_time,'plants',coalesce((
       SELECT jsonb_agg(jsonb_build_object('id',p->>'id','taken',p->'taken'))
        FROM jsonb_array_elements(r.receipt->'plants') p
      ),'[]'::jsonb)))
     FROM public.kq_bed_companion_mineral_receipts r
     WHERE r.user_id=p_user AND r.zone_id=b.zone_id AND r.at_time<=statement_timestamp()
     ORDER BY r.at_time DESC LIMIT 1
    ),base);
   END IF;$addition$);
END
$migration$;

REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
