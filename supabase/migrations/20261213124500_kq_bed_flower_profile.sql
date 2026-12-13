BEGIN;

ALTER TABLE public.kq_bed_habitat_history
 ADD COLUMN flower_tracked boolean NOT NULL DEFAULT false,
 ADD COLUMN flower_fit integer NOT NULL DEFAULT 0 CHECK(flower_fit >= 0),
 ADD COLUMN flower_active integer NOT NULL DEFAULT 0 CHECK(flower_active BETWEEN 0 AND flower_fit);
ALTER TABLE public.kq_bed_habitat_history ALTER COLUMN flower_tracked SET DEFAULT true;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.water_last:=round(water);', $sql$
  IF h.flower_tracked AND water>=42 AND water<90 AND air_index>=30
     AND public.kq_bed_mulch_covered(b,sample_at) AND b.mulch_since<=sample_at THEN
   h.flower_fit:=h.flower_fit+1;
   IF public.kq_bed_worm_air(b,water,sample_at)>0 THEN h.flower_active:=h.flower_active+1; END IF;
  END IF;
  h.water_last:=round(water);$sql$))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('dry=0,air=0,balanced=0,water_last=NULL', 'dry=0,air=0,balanced=0,flower_tracked=true,flower_fit=0,flower_active=0,water_last=NULL'),
  jsonb_build_array('SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,', 'SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,flower_fit=h.flower_fit,flower_active=h.flower_active,'))),
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$'750'::jsonb$s$,'to_jsonb(750*b.area)'),
  jsonb_build_array($s$'450'::jsonb$s$,'to_jsonb(450*b.area)'),
  jsonb_build_array('cash<750','cash<750*b.area'),
  jsonb_build_array('cash<450','cash<450*b.area'),
  jsonb_build_array('cash_cents-750,','cash_cents-750*b.area,'),
  jsonb_build_array('cash_cents-450,','cash_cents-450*b.area,'),
  jsonb_build_array($s$'suspense',750,$s$,$s$'suspense',750*b.area,$s$),
  jsonb_build_array($s$'suspense',450,$s$,$s$'suspense',450*b.area,$s$))),
 ('public.kq_living_bed_snapshot(uuid)',jsonb_build_array(
  jsonb_build_array($s$'wormPriceCents',750,$s$,$s$'wormPriceCents',750,'faunaPricesPerM2',true,$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_flower_profile_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

CREATE FUNCTION public.rpc_kq_bed_flower_bonus(p_user_id uuid,p_run_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%rowtype; b public.kq_living_beds%rowtype; h public.kq_bed_habitat_history%rowtype;
BEGIN
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
 AND campaign_id IS NULL AND state->>'rulesVersion'='3' AND state->>'stageIndex'='4'
 AND state->>'phase'='rolled' AND state->>'cultureDead' IS DISTINCT FROM 'true';
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=r.warehouse_zone_id AND active_run=r.id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=b.zone_id
 AND run_id=r.id AND flower_tracked AND closed_at IS NULL;
 IF NOT FOUND THEN RETURN NULL; END IF;
 h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),statement_timestamp());
 IF h.slot<8 THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('zoneId',b.zone_id,'area',b.area,'slots',h.slot,'favorable',h.flower_fit,'active',h.flower_active,
   'terpenes',least(6,6*h.flower_fit/h.slot),'cannabinoids',least(4,4*h.flower_active/h.slot));
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_bed_flower_bonus(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_bed_flower_bonus(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
