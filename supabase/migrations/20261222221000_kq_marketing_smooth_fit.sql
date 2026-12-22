BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional campaign audience only. Do not edit an active or archived
-- campaign: an absent fitVersion retains the exact signed historical terms.
CREATE FUNCTION public.kq_marketing_smooth_fit(p_angle TEXT,p_quality NUMERIC,p_ratio NUMERIC)
RETURNS NUMERIC LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE p_angle
 WHEN 'value' THEN .35+.8*GREATEST(0,LEAST(1,(1.10-p_ratio)/.10))
 WHEN 'premium' THEN .3+.85*GREATEST(0,LEAST(1,(p_quality-8.25)/.50,(p_ratio-.95)/.10,(1.55-p_ratio)/.10))
 ELSE .45+.7*GREATEST(0,LEAST(1,(p_quality-7.25)/.50,(1.35-p_ratio)/.10))
 END;
$$;
REVOKE ALL ON FUNCTION public.kq_marketing_smooth_fit(TEXT,NUMERIC,NUMERIC) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_fit_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'marketing_smooth_fit_definition_changed: % / %',target,old_text; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

-- Snapshot capability ensures the browser's preview matches the server even
-- when the frontend and backend change at different times.
SELECT pg_temp.kq_fit_patch('public.kq_online_snapshot(uuid)',
 $a$'marketing',jsonb_build_object('version',2,$a$,
 $b$'marketing',jsonb_build_object('version',2,'fitVersion',1,$b$);
SELECT pg_temp.kq_fit_patch('public.kq_online_marketing_plan(uuid,jsonb,timestamptz)',
 $a$RETURN jsonb_build_object('version',2,'id',gen_random_uuid(),'code',code,'angle',angle$a$,
 $b$RETURN jsonb_build_object('version',2,'fitVersion',1,'id',gen_random_uuid(),'code',code,'angle',angle$b$);
SELECT pg_temp.kq_fit_patch('public.kq_online_offer(uuid,public.kq_online_listings,timestamptz)',
 $a$   alignment:=CASE o.marketing->>'angle'
    WHEN 'value' THEN CASE WHEN ratio<=1.05 THEN 1.15 ELSE .35 END
    WHEN 'premium' THEN CASE WHEN quality>=8.5 AND ratio BETWEEN 1 AND 1.5 THEN 1.15 ELSE .3 END
    ELSE CASE WHEN quality>=7.5 AND ratio<=1.3 THEN 1.15 ELSE .45 END END;$a$,
 $b$   IF o.marketing->'fitVersion'='1'::JSONB THEN
    alignment:=public.kq_marketing_smooth_fit(o.marketing->>'angle',quality,ratio);
   ELSE
    alignment:=CASE o.marketing->>'angle'
    WHEN 'value' THEN CASE WHEN ratio<=1.05 THEN 1.15 ELSE .35 END
    WHEN 'premium' THEN CASE WHEN quality>=8.5 AND ratio BETWEEN 1 AND 1.5 THEN 1.15 ELSE .3 END
    ELSE CASE WHEN quality>=7.5 AND ratio<=1.3 THEN 1.15 ELSE .45 END END;
   END IF;$b$);
-- Backout: remove 'fitVersion',1 from the plan and snapshot only. Preserve the
-- interpreter above until every previously signed v1 campaign has completed,
-- so rollback cannot alter an active campaign or already-recorded receipt.
COMMIT;
