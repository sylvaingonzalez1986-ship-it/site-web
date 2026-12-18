BEGIN;

-- One accepted intention per revision. This private audit/reference history is
-- never transported or replayed on an ordinary read. The run carries only the
-- current plant and its same-environment witness.
CREATE TABLE public.kq_plant_command_journal (
 run_id uuid NOT NULL REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 revision bigint NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
 generation text NOT NULL CHECK (generation ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
 stage_index integer NOT NULL CHECK (stage_index BETWEEN 0 AND 3),
 tick integer NOT NULL CHECK (tick BETWEEN 0 AND 29),
 command jsonb NOT NULL CHECK (jsonb_typeof(command)='object' AND octet_length(command::text)<=1000),
 accepted_at timestamptz NOT NULL,
 PRIMARY KEY (run_id,revision)
);
ALTER TABLE public.kq_plant_command_journal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_plant_command_journal FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_plant_command(
 p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,p_generation text,p_zone_id text,
 p_expected_revision bigint,p_stage integer,p_tick integer,p_command jsonb,p_care jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 r public.kq_runs%rowtype;
 old_care jsonb;
 receipt public.kq_plant_command_journal%rowtype;
 epoch text;
 opening timestamptz;
 flowering timestamptz;
 closing timestamptz;
 now_at timestamptz;
 current_tick integer;
BEGIN
 IF p_expected_revision IS NULL OR p_expected_revision NOT BETWEEN 0 AND 9007199254740990
  OR p_tick IS NULL OR p_tick NOT BETWEEN 0 AND 29
  OR p_stage IS NULL OR p_stage NOT BETWEEN 0 AND 3
  OR p_generation IS NULL OR p_generation !~ '^[a-z0-9][a-z0-9-]{0,63}$'
  OR p_zone_id IS NULL OR length(p_zone_id) NOT BETWEEN 1 AND 80
  OR jsonb_typeof(p_command) IS DISTINCT FROM 'object' OR octet_length(p_command::text)>1000
 THEN RETURN NULL; END IF;
 IF p_command->>'kind' = 'orient' THEN
  IF (p_command - ARRAY['kind','key','angle']) <> '{}'::jsonb
    OR jsonb_typeof(p_command->'angle') IS DISTINCT FROM 'number'
    OR abs((p_command->>'angle')::numeric)>1.047197551196598 THEN RETURN NULL; END IF;
 ELSIF p_command->>'kind' = 'section' THEN
  IF (p_command - ARRAY['kind','key','level']) <> '{}'::jsonb
    OR p_command->'level' IS NULL OR p_command->'level' NOT IN ('0'::jsonb,'1'::jsonb) THEN RETURN NULL; END IF;
 ELSIF p_command->>'kind' = 'defoliate' THEN
  IF (p_command - ARRAY['kind','id']) <> '{}'::jsonb
    OR coalesce(p_command->>'id','') !~ '^(base|[0-3](:[0-3])*)@[0-9]{1,2}$' THEN RETURN NULL; END IF;
 ELSIF p_command->>'kind' = 'thin' THEN
  IF (p_command - ARRAY['kind','key']) <> '{}'::jsonb THEN RETURN NULL; END IF;
 ELSE RETURN NULL; END IF;
 IF p_command->>'kind' <> 'defoliate' AND
  (jsonb_typeof(p_command->'key') IS DISTINCT FROM 'string' OR coalesce(p_command->>'key','') !~ '^[0-3](:[0-3])*$')
 THEN RETURN NULL; END IF;

 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
   AND campaign_id IS NULL AND warehouse_zone_id=p_zone_id FOR UPDATE;
 IF NOT FOUND OR r.state->>'rulesVersion' IS DISTINCT FROM '3'
  OR r.state#>>'{warehouse,version}' IS DISTINCT FROM '2'
  OR r.state#>>'{warehouse,zoneId}' IS DISTINCT FROM r.warehouse_zone_id
  OR r.state->>'phase' NOT IN ('prepare','rolled','resolved') OR r.state->>'cultureDead'='true'
  OR r.state ? 'campaign' OR r.state ? 'plantReceipt'
  OR jsonb_typeof(r.state->'cultureCycle') IS DISTINCT FROM 'object'
  OR r.state->'cultureCycle' ?| ARRAY['migratedAt','legacyStartedAt','harvestedAt']
 THEN RETURN NULL; END IF;
 SELECT coalesce((SELECT version FROM public.kq_beta_reset_notices WHERE user_id=p_user_id),'beta-initial') INTO epoch;
 IF epoch IS DISTINCT FROM p_generation THEN RETURN NULL; END IF;
 old_care:=r.state->'plantCare';

 -- A lost response can be recovered after later accepted actions without
 -- repeating an earlier movement or replacing the newer state at the client.
 SELECT * INTO receipt FROM public.kq_plant_command_journal
  WHERE run_id=p_run_id AND revision=p_expected_revision+1;
 IF FOUND THEN
  IF receipt.generation=p_generation AND receipt.stage_index=p_stage AND receipt.tick=p_tick
    AND receipt.command=p_command AND old_care->'version'='2'::jsonb THEN
   RETURN jsonb_build_object('replayed',true,'plantCare',old_care);
  END IF;
  RETURN NULL;
 END IF;

 IF p_expected_updated_at IS DISTINCT FROM r.updated_at OR r.state->>'stageIndex' IS DISTINCT FROM p_stage::text
  OR (old_care IS NOT NULL AND old_care->'version' IS DISTINCT FROM '2'::jsonb)
  OR coalesce(old_care->'revision','0'::jsonb) IS DISTINCT FROM to_jsonb(p_expected_revision)
  OR jsonb_typeof(p_care) IS DISTINCT FROM 'object' OR octet_length(p_care::text)>524288
  OR (p_care - ARRAY['version','zoneId','revision','checkpoint','last']) <> '{}'::jsonb
  OR p_care->'version' IS DISTINCT FROM '2'::jsonb OR p_care->>'zoneId' IS DISTINCT FROM p_zone_id
  OR p_care->'revision' IS DISTINCT FROM to_jsonb(p_expected_revision+1)
  OR p_care->'last' IS DISTINCT FROM jsonb_build_object('tick',p_tick,'command',p_command)
  OR jsonb_typeof(p_care->'checkpoint') IS DISTINCT FROM 'object'
  OR ((p_care->'checkpoint') - ARRAY['tick','study','control']) <> '{}'::jsonb
  OR jsonb_typeof(p_care#>'{checkpoint,study}') IS DISTINCT FROM 'object'
  OR jsonb_typeof(p_care#>'{checkpoint,control}') IS DISTINCT FROM 'object'
  OR p_care#>'{checkpoint,tick}' IS DISTINCT FROM to_jsonb(p_tick)
  OR p_tick < coalesce((old_care#>>'{checkpoint,tick}')::integer,0)
 THEN RETURN NULL; END IF;

 opening:=(r.state#>>'{cultureCycle,events,1,opensAt}')::timestamptz;
 flowering:=(r.state#>>'{cultureCycle,events,2,opensAt}')::timestamptz;
 closing:=(r.state#>>'{cultureCycle,events,4,opensAt}')::timestamptz;
 now_at:=clock_timestamp();
 IF opening IS NULL OR flowering IS NULL OR closing IS NULL OR NOT(opening<flowering AND flowering<closing)
  OR now_at<opening OR now_at>=closing THEN RETURN NULL; END IF;
 IF now_at < flowering THEN
  current_tick:=floor(18*extract(epoch FROM now_at-opening)/extract(epoch FROM flowering-opening));
 ELSE
  current_tick:=18+floor(12*extract(epoch FROM now_at-flowering)/extract(epoch FROM closing-flowering));
 END IF;
 IF p_tick<>current_tick THEN RETURN NULL; END IF;

 UPDATE public.kq_runs SET state=jsonb_set(state,'{plantCare}',p_care),
  updated_at=greatest(now_at,r.updated_at+interval '1 microsecond')
  WHERE id=r.id AND user_id=p_user_id;
 INSERT INTO public.kq_plant_command_journal(run_id,revision,generation,stage_index,tick,command,accepted_at)
  VALUES(p_run_id,p_expected_revision+1,p_generation,p_stage,p_tick,p_command,now_at);
 RETURN jsonb_build_object('replayed',false,'plantCare',p_care);
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_plant_command(uuid,uuid,timestamptz,text,text,bigint,integer,integer,jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_plant_command(uuid,uuid,timestamptz,text,text,bigint,integer,integer,jsonb,jsonb) TO service_role;
-- The old endpoint must not mint a legacy journal after the coordinated reset.
REVOKE EXECUTE ON FUNCTION public.rpc_kq_plant_care(uuid,uuid,timestamptz,integer,jsonb) FROM service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
