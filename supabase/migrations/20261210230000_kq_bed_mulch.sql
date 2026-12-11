BEGIN;
-- One unit covers one m² in the game. Timings, effects and prices are game balance.
CREATE FUNCTION public.kq_bed_mulch_options()
RETURNS TABLE(code text,cents int,collect_minutes int,days int,slow int,matter int,food int)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 VALUES ('residues',NULL::int,NULL::int,12,15,2,2),('leaves',500,105,10,12,2,2),
 ('straw',450,90,16,18,1,1),('chips',650,150,30,10,2,1),('jute',950,NULL,24,16,0,0);
$$;

CREATE TABLE public.kq_bed_mulch_stock (
 user_id uuid NOT NULL,code text NOT NULL CHECK(code IN ('residues','leaves','straw','chips','jute')),
 units int NOT NULL CHECK(units>=0),PRIMARY KEY(user_id,code)
);
ALTER TABLE public.kq_bed_mulch_stock ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_mulch_stock FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE public.kq_living_beds
 ADD COLUMN mulch_code text CHECK(mulch_code IN ('residues','leaves','straw','chips','jute')),
 ADD COLUMN mulch_since timestamptz, ADD COLUMN mulch_until timestamptz,
 ADD COLUMN mulch_matter smallint NOT NULL DEFAULT 0 CHECK(mulch_matter BETWEEN 0 AND 4),
 ADD CONSTRAINT kq_bed_mulch_layer CHECK(
 (mulch_code IS NULL AND mulch_since IS NULL AND mulch_until IS NULL)
 OR (mulch_code IS NOT NULL AND mulch_since IS NOT NULL AND mulch_until IS NOT NULL AND mulch_until>mulch_since));

-- The prior material remains visible until removed, but cannot provide water,
-- food or new credits after expiry. Reads are projections, not scheduled writes.
CREATE FUNCTION public.kq_bed_mulch_matter(b public.kq_living_beds,p_at timestamptz) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT least(4,b.mulch_matter+coalesce((SELECT least(m.matter,greatest(0,floor(
   m.matter*extract(epoch FROM p_at-b.mulch_since)/extract(epoch FROM b.mulch_until-b.mulch_since))::int))
   FROM public.kq_bed_mulch_options() m WHERE m.code=b.mulch_code),0))
$$;

-- Age the colony in its actual habitat; this preserves equivalence of a
-- single offline projection with sequential days on either side of expiry.
CREATE OR REPLACE FUNCTION public.kq_bed_colony_state(b public.kq_living_beds,p_day int) RETURNS jsonb
LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH habitat AS (
 SELECT least(p_day,coalesce(public.kq_bed_colony_day(b.mulch_until),p_day)) AS change_day,
 CASE WHEN b.mulch_code IS NULL THEN b.covered ELSE true END AS shelter,
 CASE WHEN b.mulch_code IS NULL THEN b.residue_units
      WHEN m.code='residues' THEN b.residue_units
      ELSE greatest(b.residue_units,coalesce(m.food,0)) END AS food
 FROM (SELECT 1) dummy LEFT JOIN public.kq_bed_mulch_options() m ON m.code=b.mulch_code
 ), cap AS (
 SELECT CASE WHEN public.kq_living_bed_worm_habitat(shelter,b.mix) THEN 2+least(4,food) ELSE 1 END AS w,
 CASE WHEN shelter THEN 2+least(4,food) ELSE 1 END AS s,change_day
 FROM habitat
 ), points AS (
 SELECT CASE WHEN change_day<p_day THEN 1 ELSE w END AS wcap, CASE WHEN change_day<p_day THEN 1 ELSE s END AS scap,
 public.kq_bed_colony_move(public.kq_bed_colony_move(b.worm_points,w,greatest(0,change_day-b.colony_day)),
    CASE WHEN change_day<p_day THEN 1 ELSE w END,greatest(0,p_day-greatest(change_day,b.colony_day))) AS wp,
 public.kq_bed_colony_move(public.kq_bed_colony_move(b.spring_points,s,greatest(0,change_day-b.colony_day)),
    CASE WHEN change_day<p_day THEN 1 ELSE s END,greatest(0,p_day-greatest(change_day,b.colony_day))) AS sp
 FROM cap
 )
 SELECT jsonb_build_object('worms',jsonb_build_object('points',wp,'capacity',wcap,'status',public.kq_bed_colony_band(wp,wcap)),
  'springtails',jsonb_build_object('points',sp,'capacity',scap,'status',public.kq_bed_colony_band(sp,scap)),
  'recycleSteady',wp BETWEEN 3 AND wcap,'fastCompost',sp BETWEEN 3 AND scap,
  'canRelocate',wp>wcap OR sp>scap) FROM points;
$$;

CREATE FUNCTION public.kq_bed_mulch_covered(b public.kq_living_beds,p_at timestamptz) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN b.mulch_code IS NULL THEN b.covered ELSE b.mulch_until>p_at END;
$$;

-- A new timed cover is copied at sowing. The existing base rate is retained;
-- apply protection only to the part of each interval that precedes the expiry.
CREATE OR REPLACE FUNCTION public.kq_medium_water_percent(level numeric,anchor_at timestamptz,stage int,at_time timestamptz,
 run_state jsonb,zone_id text,medium_rate_percent int) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH span AS (
  SELECT greatest(interval '0',least(at_time,(run_state#>>'{livingBedMulch,until}')::timestamptz)-anchor_at) AS sheltered,
  coalesce(medium_rate_percent,100)::double precision/100 AS base
 )
 SELECT public.kq_irrigation_water_percent(level,anchor_at,stage,anchor_at+(at_time-anchor_at)*base
  -CASE WHEN run_state#>>'{livingBedMulch,zoneId}'=zone_id THEN sheltered*
     greatest(0,least(base-.70,base*(run_state#>>'{livingBedMulch,slow}')::int/100)) ELSE interval '0' END,run_state,zone_id)
 FROM span;
$$;

DO $apply$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_sow()'::regprocedure);
 anchor:=$a$CASE WHEN b.covered THEN 15 ELSE 0 END$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_sow_anchor'; END IF;
 body:=replace(body,anchor,$b$CASE WHEN b.mulch_code IS NULL AND b.covered THEN 15 ELSE 0 END$b$);
 anchor:=$a$ELSIF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_sow_legacy'; END IF;
 EXECUTE replace(body,anchor,$b$ELSIF b.mulch_code IS NULL AND b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;
 IF b.mulch_code IS NOT NULL AND b.mulch_until>at_time THEN
  NEW.state:=NEW.state||jsonb_build_object('livingBedMulch',jsonb_build_object(
   'zoneId',b.zone_id,'until',b.mulch_until,'slow',(SELECT m.slow FROM public.kq_bed_mulch_options() m WHERE m.code=b.mulch_code)));
 END IF;$b$);

 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor:=$a$'covered',b.covered,$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_snapshot_anchor'; END IF;
 body:=replace(body,anchor,$b$'covered',public.kq_bed_mulch_covered(b,statement_timestamp()),
 'mulchMatter',public.kq_bed_mulch_matter(b,statement_timestamp()),
 'mulch',CASE WHEN b.mulch_code IS NOT NULL THEN jsonb_build_object('code',b.mulch_code,
  'since',b.mulch_since,'until',b.mulch_until,'active',b.mulch_until>statement_timestamp()) END,$b$);
 body:=replace(body,$a$public.kq_living_bed_worm_habitat(b.covered,b.mix)$a$,
  $b$public.kq_living_bed_worm_habitat(public.kq_bed_mulch_covered(b,statement_timestamp()),b.mix)$b$);
 anchor:=$a$'compostFree',coalesce$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_mulch_quote_anchor'; END IF;
 EXECUTE replace(body,anchor,$b$'mulchStock',(SELECT coalesce(jsonb_object_agg(s.code,s.units),'{}')
 FROM public.kq_bed_mulch_stock s WHERE s.user_id=p_user),
 'mulchOptions',(SELECT jsonb_object_agg(m.code,jsonb_build_object('priceCents',m.cents,'collectMinutes',m.collect_minutes,
  'days',m.days,'slow',m.slow,'matter',m.matter,'food',m.food)) FROM public.kq_bed_mulch_options() m),
 'mulchWorkMinutes',720-coalesce((SELECT
  (a.state->'playerWorkDays'->public.kq_player_work_day(p_user)::text->>'usedHours')::numeric*60
  FROM public.kq_staff_accounts a WHERE a.user_id=p_user),0),
 'compostFree',coalesce$b$);

 body:=pg_get_functiondef('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)'::regprocedure);
 body:=replace(body,$a$NOT public.kq_living_bed_worm_habitat(b.covered,b.mix)$a$,
  $b$NOT public.kq_living_bed_worm_habitat(public.kq_bed_mulch_covered(b,now_at),b.mix)$b$);
 body:=replace(body,$a$->>'fastCompost'='true'$a$,$b$->>'fastCompost'='true'
                  AND public.kq_bed_mulch_covered(b,now_at)$b$);
 EXECUTE replace(body,$a$IF NOT b.covered OR b.springtails$a$,
  $b$IF NOT public.kq_bed_mulch_covered(b,now_at) OR b.springtails$b$);
END $apply$;

CREATE FUNCTION public.kq_bed_mulch_work(p_collect int,p_area int,p_origin text,p_store boolean)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT ((CASE p_origin WHEN 'buy' THEN 15 WHEN 'collect' THEN p_collect+15*p_area ELSE 0 END
   +CASE WHEN p_store THEN 0 ELSE 15*p_area END+29)/30)*30;
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_mulch;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE z text:=p_command->>'zoneId'; act text:=p_command->>'action'; origin text:=p_command->>'origin'; material text:=p_command->>'material';
 storing boolean:=act='bed-mulch-store'; b public.kq_living_beds%rowtype; original jsonb; result jsonb;
 m record; work int; cash bigint; budget bigint; at_time timestamptz; duration int; fauna jsonb;
BEGIN
 IF act IS NULL OR act NOT IN ('bed-mulch','bed-mulch-store','bed-mulch-remove','bed-tidy') THEN
  RETURN public.kq_medium_before_mulch(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_mulch(p_user_id,NULL,NULL);
 END IF;
 SELECT cash_cents INTO STRICT budget FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 at_time:=clock_timestamp();
 IF act='bed-tidy' THEN
  -- Same successful cleanup and receipt; newly packed residues are separate
  -- from legacy auto-cover. An abandoned crop gives no mulch stock.
  result:=public.kq_medium_before_mulch(p_user_id,p_request_key,p_command);
  IF b.residue_pending AND p_command->'cover'='false'::jsonb THEN
   INSERT INTO public.kq_bed_mulch_stock AS s VALUES(p_user_id,'residues',b.area)
   ON CONFLICT(user_id,code) DO UPDATE SET units=s.units+excluded.units;
   RETURN public.kq_medium_before_mulch(p_user_id,NULL,NULL);
  END IF;
  RETURN result;
 END IF;
 IF NOT FOUND OR b.active_run IS NOT NULL OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) THEN
  RAISE EXCEPTION 'kq_bed_plan_changed';
 END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
 THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;

 IF act='bed-mulch-remove' THEN
  IF b.mulch_code IS NULL AND NOT b.covered THEN RAISE EXCEPTION 'kq_bed_mulch_empty'; END IF;
  work:=((15*b.area+29)/30)*30; cash:=0;
 ELSE
  SELECT * INTO m FROM public.kq_bed_mulch_options() WHERE code=material;
  IF NOT FOUND OR origin IS NULL OR origin NOT IN ('stock','buy','collect')
   OR (storing AND origin='stock') OR (origin='collect' AND m.collect_minutes IS NULL) OR (origin='buy' AND m.cents IS NULL)
  THEN RAISE EXCEPTION 'kq_bed_mulch_origin'; END IF;
  IF NOT storing AND (b.care_due OR b.covered OR b.mulch_code IS NOT NULL) THEN RAISE EXCEPTION 'kq_bed_mulch_present'; END IF;
  work:=public.kq_bed_mulch_work(m.collect_minutes,b.area,origin,storing);
  cash:=CASE WHEN origin='buy' THEN m.cents::bigint*b.area ELSE 0 END;
 END IF;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cash) OR p_command->'expectedMinutes' IS DISTINCT FROM to_jsonb(work)
 THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 IF work>720 THEN RAISE EXCEPTION 'player_work_exhausted'; END IF;
 IF budget<cash THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 PERFORM public.kq_player_work_charge(p_user_id,work::numeric/60);
 IF origin='stock' AND act='bed-mulch' THEN
  UPDATE public.kq_bed_mulch_stock SET units=units-b.area WHERE user_id=p_user_id AND code=material AND units>=b.area;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
 END IF;
 IF cash>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cash,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-mulch:'||p_request_key::text,
    at_time,'expense_other','suspense',cash,'Paillage du bac · prix de jeu');
 END IF;
 IF act='bed-mulch-remove' THEN
  UPDATE public.kq_living_beds SET mulch_matter=public.kq_bed_mulch_matter(b,at_time),mulch_code=NULL,mulch_since=NULL,mulch_until=NULL,
   covered=false,residue_units=0,revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 ELSIF storing THEN
  INSERT INTO public.kq_bed_mulch_stock AS s VALUES(p_user_id,material,b.area)
  ON CONFLICT(user_id,code) DO UPDATE SET units=s.units+excluded.units;
 ELSE
  fauna:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(at_time));
  duration:=CASE WHEN m.matter>0 AND ((fauna#>>'{worms,points}')::int>=3 OR (fauna#>>'{springtails,points}')::int>=3)
   THEN ceil(m.days*.75)::int ELSE m.days END;
  UPDATE public.kq_living_beds SET mulch_code=material,mulch_since=at_time,
   mulch_until=public.kq_game_elapsed_deadline(at_time,duration*86400,public.rpc_kq_game_clock_cutover()),
   covered=false,residue_units=CASE WHEN material='residues' THEN greatest(b.residue_units,2) ELSE b.residue_units END,
   revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_mulch(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_bed_mulch_options(),public.kq_bed_mulch_matter(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_covered(public.kq_living_beds,timestamptz),public.kq_bed_mulch_work(int,int,text,boolean),
 public.kq_medium_before_mulch(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
