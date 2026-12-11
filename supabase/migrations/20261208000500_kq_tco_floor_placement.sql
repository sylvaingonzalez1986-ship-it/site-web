BEGIN;
ALTER TABLE public.kq_tco_machines
 ADD COLUMN floor_x int,
 ADD COLUMN floor_y int,
 ADD COLUMN position_version int NOT NULL DEFAULT 0,
 ADD CONSTRAINT kq_tco_position_pair CHECK ((floor_x IS NULL AND floor_y IS NULL)
  OR (floor_x BETWEEN 0 AND 39 AND floor_y BETWEEN 0 AND 24 AND floor_x IS NOT NULL AND floor_y IS NOT NULL));

CREATE FUNCTION public.kq_tco_position_free(p_plan jsonb,p_x int,p_y int) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(p_plan IS NOT NULL AND p_x>=0 AND p_y>=0
  AND p_x<coalesce((p_plan#>>'{floor,columns}')::int,40)
  AND p_y<coalesce((p_plan#>>'{floor,rows}')::int,25)
  AND NOT(p_x=coalesce((p_plan#>>'{floor,columns}')::int,40)/2
    AND p_y=coalesce((p_plan#>>'{floor,rows}')::int,25)-1)
  AND NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(p_plan->'zones','[]'::jsonb)||coalesce(p_plan->'serviceZones','[]'::jsonb)) e
    WHERE p_x >= (e->>'x')::int AND p_x < (e->>'x')::int+(e->>'width')::int
      AND p_y >= (e->>'y')::int AND p_y < (e->>'y')::int+(e->>'height')::int)
  AND NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(p_plan->'partitions','[]'::jsonb)) e WHERE
    (e->>'axis'='x' AND p_y=(e->>'y')::int AND p_x >= (e->>'x')::int AND p_x < (e->>'x')::int+(e->>'length')::int) OR
    (e->>'axis'='y' AND p_x=(e->>'x')::int AND p_y >= (e->>'y')::int AND p_y < (e->>'y')::int+(e->>'length')::int))
  AND NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(p_plan->'stationPlacements','[]'::jsonb)||coalesce(p_plan->'handlingPlacements','[]'::jsonb)
   ||coalesce((SELECT jsonb_agg(a) FROM jsonb_array_elements(coalesce(p_plan->'airPlacements','[]'::jsonb)) a WHERE a->>'mount' IS NULL),'[]'::jsonb)) e
   WHERE (e->>'x')::int=p_x AND (e->>'y')::int=p_y),false);
$$;
CREATE FUNCTION public.kq_tco_plan_with_footprint(p_plan jsonb,p_x int,p_y int) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_set(p_plan,'{handlingPlacements}',coalesce(p_plan->'handlingPlacements','[]'::jsonb)
  ||jsonb_build_array(jsonb_build_object('code','__kq_tco_footprint','x',p_x,'y',p_y)),true);
$$;
CREATE FUNCTION public.kq_tco_position_accessible(p_plan jsonb,p_x int,p_y int) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE target text:='__kq_tco_footprint'; occupied jsonb; approach jsonb; z jsonb;
BEGIN
 IF NOT public.kq_tco_position_free(p_plan,p_x,p_y) THEN RETURN false; END IF;
 WHILE EXISTS(SELECT 1 FROM jsonb_array_elements(p_plan->'zones') e WHERE e->>'id'=target) LOOP
  target:=target||'_';
 END LOOP;
 approach:=jsonb_set(p_plan,'{zones}',coalesce(p_plan->'zones','[]'::jsonb)||jsonb_build_array(
  jsonb_build_object('id',target,'x',p_x,'y',p_y,'width',1,'height',1,'active',true)),true);
 IF NOT public.kq_warehouse_zone_work_access(approach,target) THEN RETURN false; END IF;
 occupied:=public.kq_tco_plan_with_footprint(p_plan,p_x,p_y);
 FOR z IN SELECT e FROM jsonb_array_elements(p_plan->'zones') e WHERE e->'active'='true'::jsonb LOOP
  IF NOT public.kq_warehouse_zone_work_access(occupied,z->>'id')
   AND public.kq_warehouse_zone_work_access(p_plan,z->>'id') THEN RETURN false; END IF;
 END LOOP;
 RETURN true;
END $$;

CREATE FUNCTION public.kq_tco_protect_floor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.kq_tco_machines%rowtype;
BEGIN
 IF TG_OP='UPDATE' AND (OLD.state - ARRAY['equipment','optionInventory','preparedAreaM2','stationService','storageClimateCode','spatial'])
   = (NEW.state - ARRAY['equipment','optionInventory','preparedAreaM2','stationService','storageClimateCode','spatial'])
  THEN RETURN NEW; END IF;
 -- Layout RPCs already acquire this lock; the trigger also protects maintenance writes.
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT * INTO m FROM public.kq_tco_machines WHERE user_id=NEW.user_id AND floor_x IS NOT NULL;
 IF FOUND AND NOT public.kq_tco_position_accessible(NEW.state,m.floor_x,m.floor_y) THEN
  RAISE EXCEPTION 'warehouse_tco_position';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_tco_protect_floor BEFORE INSERT OR UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_tco_protect_floor();

CREATE FUNCTION public.rpc_kq_tco_position(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('x',m.floor_x,'y',m.floor_y,'version',m.position_version)
 FROM public.kq_tco_machines m JOIN public.kq_warehouse_layouts l USING(user_id)
 WHERE m.user_id=p_user_id AND m.installed AND m.floor_x IS NOT NULL
 AND public.kq_tco_position_free(l.state,m.floor_x,m.floor_y);
$$;

ALTER FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) RENAME TO kq_tco_workbench_before_floor;
CREATE FUNCTION public.rpc_kq_tco(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 layout public.kq_warehouse_layouts%rowtype; m public.kq_tco_machines%rowtype;
 result jsonb; board jsonb; spot jsonb;
 act text:=p_command->>'action'; x int; y int; cols int; rows int;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
 IF p_command IS NOT NULL OR p_request_key IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 END IF;
 SELECT * INTO layout FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
 SELECT * INTO m FROM public.kq_tco_machines WHERE user_id=p_user_id;
 -- The inner function still compares exact commands on replay. A replay of
 -- placement A after placement B never moves the equipment back to A.
 IF p_request_key IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.kq_tco_receipts WHERE user_id=p_user_id AND id=p_request_key
 ) THEN NULL;
 ELSIF act='install' THEN
  IF p_request_key IS NULL OR jsonb_typeof(p_command->'x') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_command->'y') IS DISTINCT FROM 'number'
    OR p_command->>'x' !~ '^[0-9]{1,2}$' OR p_command->>'y' !~ '^[0-9]{1,2}$'
    OR (p_command->'expectedLayoutRevision') IS DISTINCT FROM to_jsonb(layout.revision)
    OR (p_command->'expectedPositionVersion') IS DISTINCT FROM to_jsonb(m.position_version)
   THEN RAISE EXCEPTION 'kq_tco_floor_changed'; END IF;
  IF layout.user_id IS NULL OR m.user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_missing'; END IF;
  x:=(p_command->>'x')::int; y:=(p_command->>'y')::int;
  IF NOT public.kq_tco_position_accessible(layout.state,x,y) THEN RAISE EXCEPTION 'kq_tco_floor_blocked'; END IF;
  IF EXISTS(SELECT 1 FROM public.kq_tco_batches b WHERE b.user_id=p_user_id
    AND (b.ready_at>clock_timestamp() OR (b.claimed_at IS NULL AND b.use_by>clock_timestamp())))
    THEN RAISE EXCEPTION 'kq_tco_busy'; END IF;
  UPDATE public.kq_tco_machines SET floor_x=x,floor_y=y,position_version=position_version+1 WHERE user_id=p_user_id;
 ELSIF act IN ('brew','clean','apply','collect','load-compost','buy-molasses') THEN
  IF m.floor_x IS NULL OR NOT public.kq_tco_position_free(layout.state,m.floor_x,m.floor_y)
   THEN RAISE EXCEPTION 'kq_tco_floor_required'; END IF;
  IF act='apply' AND NOT public.kq_warehouse_zone_work_access(public.kq_tco_plan_with_footprint(layout.state,m.floor_x,m.floor_y),p_command->>'zoneId')
   THEN RAISE EXCEPTION 'kq_tco_zone'; END IF;
 END IF;
 result:=public.kq_tco_workbench_before_floor(p_user_id,p_request_key,p_command);
 IF result IS NULL THEN RETURN NULL; END IF;
 spot:=public.rpc_kq_tco_position(p_user_id);
 IF result->'machine' IS DISTINCT FROM 'null'::jsonb AND layout.user_id IS NOT NULL THEN
  cols:=coalesce((layout.state#>>'{floor,columns}')::int,40); rows:=coalesce((layout.state#>>'{floor,rows}')::int,25);
  board:=jsonb_build_object('columns',cols,'rows',rows,'revision',layout.revision,
   'positionVersion',coalesce((spot->>'version')::int,m.position_version,0),
   'openCells',coalesce((SELECT jsonb_agg((cells.y*cols+cells.x) ORDER BY cells.y,cells.x)
      FROM generate_series(0,rows-1) cells_y(y) CROSS JOIN generate_series(0,cols-1) cells_x(x)
      CROSS JOIN LATERAL (SELECT cells_x.x,cells_y.y) cells
      WHERE public.kq_tco_position_free(layout.state,cells.x,cells.y)),'[]'::jsonb));
 END IF;
 RETURN result||jsonb_build_object('position',spot,'floor',board);
END $$;
REVOKE ALL ON FUNCTION public.kq_tco_position_free(jsonb,int,int),public.kq_tco_plan_with_footprint(jsonb,int,int),
 public.kq_tco_position_accessible(jsonb,int,int),public.kq_tco_protect_floor(),
 public.rpc_kq_tco_position(uuid),public.kq_tco_workbench_before_floor(uuid,uuid,jsonb),
 public.rpc_kq_tco(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb),public.rpc_kq_tco_position(uuid) TO service_role;
COMMIT;
