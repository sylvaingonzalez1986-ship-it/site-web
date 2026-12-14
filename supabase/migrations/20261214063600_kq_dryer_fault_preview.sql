BEGIN;

-- Two years of cumulative service (4 normalized clock hours per game day).
-- Frozen recipes are not recalculated; this only selects equipment for a
-- new authoritative projection.
CREATE FUNCTION public.kq_dryer_failed_codes(who uuid,plan jsonb,tick timestamptz) RETURNS text[]
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH meter AS (SELECT public.kq_postharvest_service_at(who,plan,tick) AS reading)
 SELECT coalesce(array_agg(z->>'deviceCode'),'{}'::text[])
 FROM meter CROSS JOIN LATERAL jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
 WHERE z->>'kind'='drying'
  AND meter.reading#>ARRAY['assets','dry:'||(z->>'id')] IS NOT NULL
  AND coalesce((meter.reading#>>ARRAY['drying',z->>'id'])::numeric,0)>=10512000
$$;

CREATE FUNCTION public.kq_dryer_operational_layout(who uuid,plan jsonb,tick timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN cardinality(dead)=0 THEN plan
 ELSE jsonb_set(plan,'{serviceZones}',(SELECT coalesce(jsonb_agg(z ORDER BY n),'[]'::jsonb)
  FROM jsonb_array_elements(plan->'serviceZones') WITH ORDINALITY rooms(z,n)
  WHERE z->>'kind'<>'drying' OR NOT(z->>'deviceCode'=ANY(dead)))) END
 FROM public.kq_dryer_failed_codes(who,plan,tick) dead
$$;

CREATE OR REPLACE FUNCTION public.rpc_kq_postharvest_service_read(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT report||jsonb_build_object('failedDryerCodes',public.kq_dryer_failed_codes(p_user_id,w.state,statement_timestamp()))
 FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL public.kq_postharvest_service_at(p_user_id,w.state,statement_timestamp()) report
 WHERE w.user_id=p_user_id AND report IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.kq_dryer_failed_codes(uuid,jsonb,timestamptz),public.kq_dryer_operational_layout(uuid,jsonb,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE def text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
 ('public.kq_freeze_drying_climate()'::regprocedure,
  $old$SELECT public.kq_drying_room_projection(state,$old$,
  $new$SELECT public.kq_drying_room_projection(public.kq_dryer_operational_layout(NEW.user_id,state,public.kq_room_life_now()),$new$),
 ('public.kq_freeze_drying_method()'::regprocedure,
  $old$ SELECT w.state INTO layout FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$old$,
  $new$ SELECT public.kq_dryer_operational_layout(NEW.user_id,w.state,public.kq_room_life_now()) INTO layout
 FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$new$),
 ('public.kq_freeze_campaign_drying()'::regprocedure,
  $old$ SELECT w.state INTO layout FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$old$,
  $new$ SELECT public.kq_dryer_operational_layout(NEW.user_id,w.state,public.kq_room_life_now()) INTO layout
 FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$new$),
 ('public.kq_dryer_journal_layout_change()'::regprocedure,
  $old$public.kq_dryer_with_changed_fans(j.initial_layout,NEW.state)$old$,
  $new$public.kq_dryer_with_changed_fans(j.initial_layout,public.kq_dryer_operational_layout(NEW.user_id,NEW.state,tick))$new$),
 ('public.kq_freeze_dryer_airflow()'::regprocedure,
  $old$  SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$old$,
  $new$  SELECT public.kq_dryer_operational_layout(NEW.user_id,w.state,public.kq_room_life_now()) INTO plan
  FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;$new$)
 ) edits(target,before_text,after_text) LOOP
  def:=pg_get_functiondef(edit.target);
  IF length(def)-length(replace(def,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'dryer fault projection anchor changed: %',edit.target; END IF;
  EXECUTE replace(def,edit.before_text,edit.after_text);
 END LOOP;
END $$;
COMMIT;
