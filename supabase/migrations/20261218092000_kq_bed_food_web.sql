BEGIN;
SET LOCAL lock_timeout='5s';

-- Integer C / m², independent of the NPK release curves. One slot = 21,600
-- internal seconds (1.5 cultivation days). Null on legacy rows until the first simulation. Physical cover and
-- material available as food need not disappear on the same day.
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN food_web jsonb;

-- Check both projected and persisted balances. Transit fields exist only
-- inside a slot. Null rows keep their historical pre-ledger meaning.
CREATE FUNCTION public.kq_bed_food_valid(v jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path='' AS $$
DECLARE key text; amount jsonb; total numeric:=0;
BEGIN
 IF v->'version' IS DISTINCT FROM '1'::jsonb OR v ?| ARRAY['meals','ration']
  OR jsonb_typeof(v->'fungi') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(v->'fungi')<>3 THEN RETURN false; END IF;
 FOREACH key IN ARRAY ARRAY['inputs','organic','soil','dormant','fauna','residues','respired','host',
   'symbiosis','exports','accessP','grazed','deaths','droppings','paid'] LOOP
  amount:=v->key;
  IF jsonb_typeof(amount) IS DISTINCT FROM 'number' OR amount::text !~ '^[0-9]{1,16}$' THEN RETURN false; END IF;
  IF key IN ('organic','soil','dormant','fauna','residues','respired','host','symbiosis','exports')
   THEN total:=total+amount::text::numeric; END IF;
 END LOOP;
 FOR amount IN SELECT value FROM jsonb_array_elements(v->'fungi') LOOP
  IF jsonb_typeof(amount)<>'number' OR amount::text !~ '^[0-9]{1,2}$' OR amount::text::int>24 THEN RETURN false; END IF;
  total:=total+amount::text::numeric;
 END LOOP;
 RETURN total=(v->>'inputs')::numeric AND (v->>'host')::numeric<=4 AND (v->>'symbiosis')::numeric<=8
  AND (v->>'paid')::numeric>=4*(v->>'accessP')::numeric;
END $$;
ALTER TABLE public.kq_bed_habitat_history ADD CONSTRAINT kq_bed_food_conservation
 CHECK(food_web IS NULL OR public.kq_bed_food_valid(food_web));
REVOKE ALL ON FUNCTION public.kq_bed_food_valid(jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- A deposit can be replaced before this bed's very first sowing. Count
-- paid deposits even when no habitat history exists to checkpoint yet.
ALTER TABLE public.kq_living_beds ADD COLUMN topdress_count bigint CHECK(topdress_count>0);
CREATE FUNCTION public.kq_bed_feed(
 h public.kq_bed_habitat_history,b public.kq_living_beds,t timestamptz,dry boolean,steps int
) RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 v jsonb:=coalesce(h.food_web,'{}');
 w int[]; f smallint[]:=coalesce(h.mycelium,ARRAY[0,0,0]::smallint[]); goal smallint[];
 organic int:=coalesce((v->>'organic')::int,0);
 soil int:=coalesce((v->>'soil')::int,120);
 residues int:=coalesce((v->>'residues')::int,0);
 dormant int:=coalesce((v->>'dormant')::int,1);
 inputs bigint:=coalesce((v->>'inputs')::bigint,soil+dormant+f[1]+f[2]+f[3]);
 respired bigint:=coalesce((v->>'respired')::bigint,0);
 grazed bigint:=coalesce((v->>'grazed')::bigint,0);
 total_litter bigint; addition int:=0; i int; growth int; cost int; take int;
 litter_state jsonb; local_b public.kq_living_beds; litter_at timestamptz;
 animal jsonb; kind text; meals jsonb:='{}'; n int; ration int:=0;
BEGIN
 IF h.food_web IS NOT NULL AND NOT public.kq_bed_food_valid(h.food_web) THEN RAISE EXCEPTION 'kq_bed_food_conservation'; END IF;
 h:=public.kq_bed_topdress_work(h,b,t,dry,steps);
 SELECT array_agg(value::int ORDER BY idx) INTO w
  FROM jsonb_array_elements_text(h.pockets->'water') WITH ORDINALITY p(value,idx);
  litter_at:=CASE WHEN steps=1 THEN t ELSE public.kq_game_elapsed_deadline(t,(steps-1)*21600::numeric,public.rpc_kq_game_clock_cutover()) END;
 -- Once per distinct application, both routes use the same dose. Do not
 -- reopen spent historical applications or infer C from released minerals.
 IF b.mulch_since<litter_at AND b.mulch_code IN ('residues','leaves','straw','chips','kitchen-compost','garden-greens',
    'coffee-compost','terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey')
    AND (v->>'coverAt')::timestamptz IS DISTINCT FROM b.mulch_since THEN
  IF b.mulch_until>t AND (NOT coalesce(b.mulch_reactive,false) OR h.mulch_work_since IS DISTINCT FROM b.mulch_since
    OR h.mulch_work*5400::numeric<public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,public.rpc_kq_game_clock_cutover())*.80)
   THEN addition:=addition+480; END IF;
  v:=v||jsonb_build_object('coverAt',b.mulch_since);
 END IF;
 IF b.topdress_since<litter_at AND (v->>'depositAt')::timestamptz IS DISTINCT FROM b.topdress_since THEN
  IF b.topdress_count IS NOT NULL THEN
   addition:=addition+480*greatest(0,b.topdress_count-coalesce((v->>'deposits')::bigint,0));
   v:=v||jsonb_build_object('deposits',b.topdress_count);
  ELSIF b.topdress_reactive OR b.topdress_until>t THEN addition:=addition+480; END IF;
  v:=v||jsonb_build_object('depositAt',b.topdress_since);
 END IF;
 -- Advance the existing companion rules locally, with the current water
 -- layers instead of a recursive call back into this habitat. Use the same
 -- cumulative litter cursor across cuts, senescence and fragmentation.
 IF b.companion_state IS NOT NULL THEN
  litter_state:=b.companion_state;
  IF (v#>>'{companion,at}')::timestamptz>(litter_state->>'at')::timestamptz THEN litter_state:=v->'companion'; END IF;
  IF (litter_state->>'at')::timestamptz<=litter_at THEN
   local_b:=b; local_b.user_id:=NULL;
   litter_state:=public.kq_bed_companion_project(litter_state||jsonb_build_object(
    'sharedWater',CASE WHEN dry THEN 0 ELSE w[1] END,'sharedAir',h.air_last,
    'foodLayers',CASE WHEN dry THEN ARRAY[0,0,0] ELSE w END),litter_at,local_b);
   total_litter:=coalesce((litter_state->>'processed')::bigint,0)
    +coalesce((litter_state->>'fresh')::int,0)+coalesce((litter_state->>'fragments')::int,0);
   addition:=addition+2*greatest(0,total_litter-coalesce((v->>'litter')::bigint,
    CASE WHEN h.food_web IS NULL THEN (b.companion_state->>'processed')::bigint ELSE 0 END,0));
   v:=v||jsonb_build_object('litter',greatest(total_litter,(v->>'litter')::bigint),'companion',litter_state-'foodLayers');
  END IF;
 END IF;
 inputs:=inputs+addition; organic:=organic+addition;
 IF NOT dry AND w[1] BETWEEN 42 AND 88 THEN
  take:=least(8,residues); residues:=residues-take;
  -- Buried fragments can sustain endogeic worms, once per transfer.
  soil:=soil+take/4; organic:=organic+take-take/4;
 END IF;
 -- One persistent propagule is included in opening C. Without it or a
 -- surviving colony a bare layer cannot spontaneously recolonise.
 goal:=public.kq_bed_mycelium_step(f,w,organic>0 AND (dormant>0 OR f[1]>0),steps,dry);
 FOR i IN 1..3 LOOP
  growth:=goal[i]-f[i];
  IF growth>=0 AND goal[i]>0 THEN
   IF organic>0 THEN
    growth:=least(growth,(organic-1)/2);
    organic:=organic-1-2*growth; respired:=respired+1+growth;
   ELSE growth:=-1; END IF;
  END IF;
  residues:=residues+greatest(0,-growth);
  f[i]:=f[i]+growth;
 END LOOP;
 h.mycelium:=f;
 -- Reserve each whole guild's ration before any legacy life transition.
 -- Springtails graze living hyphae in the first two layers, endogeic
 -- worms take buried humus. No food flag without a corresponding debit.
 FOREACH kind IN ARRAY ARRAY['springtails','endogeic','epigeic','woodlice','anecic'] LOOP
  EXIT WHEN dry;
  animal:=coalesce(h.worm_life->kind,h.arthropod_life->kind);
  IF animal IS NULL AND NOT coalesce(CASE kind WHEN 'springtails' THEN b.springtails
   WHEN 'woodlice' THEN b.woodlouse_points>0 WHEN 'epigeic' THEN b.worms AND b.worm_galleries_since<t
   WHEN 'anecic' THEN b.worm_anecic_since<t ELSE b.worm_endogeic_since<t END,false) THEN CONTINUE; END IF;
  i:=CASE kind WHEN 'endogeic' THEN 2 WHEN 'anecic' THEN 3 ELSE 1 END;
  n:=coalesce(jsonb_array_length(animal->'animals'),2);
  IF n=0 OR w[i] IS NULL OR w[i] NOT BETWEEN 42 AND 88 THEN CONTINUE; END IF;
  cost:=2*n;
  IF kind='springtails' THEN
   take:=least(n,f[1]+f[2]);
   IF organic<cost-take THEN CONTINUE; END IF;
   grazed:=grazed+take;
   f[2]:=f[2]-greatest(0,take-f[1]); f[1]:=greatest(0,f[1]-take);
   organic:=organic-cost+take;
  ELSIF kind='endogeic' THEN
   IF soil<cost THEN CONTINUE; END IF;
   soil:=soil-cost;
  ELSE
   IF organic<cost THEN CONTINUE; END IF;
   organic:=organic-cost;
  END IF;
  meals:=meals||jsonb_build_object(kind,true); ration:=ration+cost;
 END LOOP;
 h.mycelium:=f;
 h.food_web:=v||jsonb_build_object('version',1,'inputs',inputs,'organic',organic,'soil',soil,'dormant',dormant,
  'fungi',f,'respired',respired,'residues',residues,'grazed',grazed,'meals',meals,'ration',ration);
 RETURN h;
END $$;

-- Settle births from today's ration, mortalities into litter, manual
-- introductions and removals as boundary flows. Each representative carries
-- one C. Death counters may reset on an explicit reintroduction.
CREATE FUNCTION public.kq_bed_food_settle(h public.kq_bed_habitat_history,prior public.kq_bed_habitat_history,
 r public.kq_runs,t timestamptz,air int,steps int)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 v jsonb:=h.food_web; s jsonb:=h.mycorrhiza; a jsonb; old_life jsonb; k text;
 n int:=0; died int:=0; born int:=0; change int; waste int;
 host int:=coalesce((v->>'host')::int,0);
 network int:=coalesce((v->>'symbiosis')::int,0);
 access_p int:=coalesce((v->>'accessP')::int,0);
 inputs bigint:=(v->>'inputs')::bigint; residues int:=(v->>'residues')::int;
 exports bigint:=coalesce((v->>'exports')::bigint,0);
 respired bigint:=(v->>'respired')::bigint;
 progress int; active boolean; alive boolean; lost int; paid int:=coalesce((v->>'paid')::int,0);
BEGIN
 FOR k,a IN SELECT key,value FROM jsonb_each(coalesce(h.worm_life,'{}')||coalesce(h.arthropod_life,'{}')) LOOP
  old_life:=coalesce(prior.worm_life->k,prior.arthropod_life->k);
  n:=n+jsonb_array_length(a->'animals');
  died:=died+(a->>'deaths')::int-coalesce((old_life->>'deaths')::int,0);
  born:=born+(a->>'births')::int-coalesce((old_life->>'births')::int,0);
 END LOOP;
 change:=n+died-born-coalesce((v->>'fauna')::int,0);
 inputs:=inputs+greatest(0,change); exports:=exports+greatest(0,-change);
 waste:=(v->>'ration')::int-born;
 IF waste<0 THEN RAISE EXCEPTION 'kq_bed_unfunded_birth'; END IF;
 residues:=residues+died+waste/2; respired:=respired+waste-waste/2;

 -- Healthy photosynthesis supplies up to 2 C per suitable slot to a
 -- capped 4 C root reserve. A live association costs 1 C each active slot.
 -- No reserve is carried from one main plant to the next.
 alive:=h.closed_at IS NULL AND r.id=h.run_id AND r.state->>'cultureDead' IS DISTINCT FROM 'true'
   AND r.state->>'canceled' IS DISTINCT FROM 'true';
 -- A migrated established network is opening biomass, not earned P.
 IF prior.food_web IS NULL AND alive AND s IS NOT NULL AND s->>'state'<>'ended' THEN
  network:=least(8,coalesce((s->>'progress')::int,0)); inputs:=inputs+network;
 ELSIF (v->>'run')::uuid IS DISTINCT FROM h.run_id OR NOT alive THEN
  exports:=exports+host; residues:=residues+network; network:=0; host:=0; access_p:=0;
  paid:=0;
 END IF;
 active:=alive AND steps=1 AND air>=30 AND
  (h.pockets->'water'->>(CASE WHEN r.state->>'stageIndex' IN ('0','1') THEN 0 ELSE 1 END))::int BETWEEN 42 AND 88;
 IF active THEN
  inputs:=inputs+least(2,4-host); host:=least(4,host+2);
 END IF;
 IF s IS NOT NULL AND t>(s->>'appliedAt')::timestamptz THEN
  progress:=(s->>'progress')::int;
  active:=active AND host>0 AND s->>'state'<>'ended';
  IF active THEN
   host:=host-1; paid:=paid+1;
   IF network<8 THEN network:=network+1; ELSE respired:=respired+1; END IF;
   progress:=least(network,progress+1);
   IF progress>=4 AND paid%4=0 THEN access_p:=access_p+1; END IF;
  ELSE
   lost:=least(network,steps); network:=network-lost; residues:=residues+lost;
   progress:=greatest(0,progress-steps);
  END IF;
  h.mycorrhiza:=s||jsonb_build_object('progress',progress,'state',CASE
    WHEN NOT alive OR s->>'state'='ended' THEN 'ended' WHEN NOT coalesce(active,false) THEN 'stalled'
    WHEN progress<4 THEN 'establishing' ELSE 'established' END,'eligibleP',access_p,'mobilizedP',0);
 END IF;
 h.food_web:=(v-'meals'-'ration')||jsonb_build_object('run',h.run_id,'inputs',inputs,'exports',exports,
  'paid',paid,'host',host,'symbiosis',network,'accessP',access_p,'fauna',n,'residues',residues,'respired',respired,
  'deaths',coalesce((v->>'deaths')::bigint,0)+died,'droppings',coalesce((v->>'droppings')::bigint,0)+waste/2);
 IF NOT public.kq_bed_food_valid(h.food_web) THEN RAISE EXCEPTION 'kq_bed_food_conservation'; END IF;
 RETURN h;
END $$;

CREATE OR REPLACE FUNCTION public.kq_bed_resource_access(b public.kq_living_beds,t timestamptz)
RETURNS int LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history; r public.kq_runs;
BEGIN
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id
  AND run_id=b.active_run AND closed_at IS NULL AND mycorrhiza IS NOT NULL;
 IF NOT FOUND OR t<public.kq_game_elapsed_deadline(h.since,h.slot*21600::numeric,public.rpc_kq_game_clock_cutover()) THEN RETURN 0; END IF;
 SELECT * INTO r FROM public.kq_runs WHERE id=b.active_run AND user_id=b.user_id;
 IF NOT FOUND OR r.state->>'cultureDead'='true' OR r.state->>'canceled'='true' THEN RETURN 0; END IF;
 h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),t);
 RETURN CASE WHEN h.mycorrhiza->>'state'='established' AND h.food_web->>'run'=r.id::text
  THEN coalesce((h.food_web->>'accessP')::int,0) ELSE 0 END;
END $$;

-- Keep every existing gallery, water, cohort, drought and placement rule.
-- Reserve meals before the first consumer, then settle the actual population
-- changes at the same slot. Fail migration if a source anchor drifts.
DO $apply$
DECLARE fn regprocedure; body text; a text; z text;
BEGIN
 FOR fn,a,z IN SELECT * FROM (VALUES
 ('public.kq_medium_before_individual_relocation(uuid,uuid,jsonb)'::regprocedure,
  'SET topdress_reactive=true,','SET topdress_count=coalesce(topdress_count,0)+1,topdress_reactive=true,'),
 ('public.kq_bed_gallery_before_care()'::regprocedure,
  'OLD.mulch_code,OLD.mulch_since,','OLD.topdress_since,OLD.mulch_code,OLD.mulch_since,'),
 ('public.kq_bed_gallery_before_care()'::regprocedure,
  'NEW.mulch_code,NEW.mulch_since,','NEW.topdress_since,NEW.mulch_code,NEW.mulch_since,'),
 -- A legacy resting bed can have water but no tracked organisms yet.
 -- A new organic deposit or companion litter must wake its simulator.
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)'::regprocedure,
  'AND h.mycelium IS NULL)', 'AND h.mycelium IS NULL AND b.topdress_since IS NULL AND b.companion_state IS NULL AND b.mulch_since IS NULL)'),
 ('public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)'::regprocedure,
  'OR mycelium IS NOT NULL)', 'OR mycelium IS NOT NULL OR b.topdress_since IS NOT NULL OR b.companion_state IS NOT NULL OR b.mulch_since IS NOT NULL)'),
 ('public.kq_bed_rest_before_change()'::regprocedure,
  'OLD.mulch_code,OLD.mulch_since,','OLD.topdress_since,OLD.mulch_code,OLD.mulch_since,'),
 ('public.kq_bed_rest_before_change()'::regprocedure,
  'NEW.mulch_code,NEW.mulch_since,','NEW.topdress_since,NEW.mulch_code,NEW.mulch_since,'),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)'::regprocedure,
  'layer_profile jsonb;', $s$layer_profile jsonb:=state->'foodLayers';$s$),
 ('public.kq_worm_life_step(jsonb,text,int,boolean,int,boolean)'::regprocedure,
  $s$WHEN NOT food AND guild<>'endogeic'$s$,'WHEN NOT food'),
 ('public.kq_bed_worm_life_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,boolean,int,int,boolean,timestamptz)'::regprocedure,
  'coalesce(available_food,false)', $s$coalesce((h.food_web->'meals') ? guilds[i],available_food,false)$s$),
 ('public.kq_bed_arthropods_advance(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,int,boolean)'::regprocedure,
  'coalesce(food,false)', $s$coalesce((h.food_web->'meals') ? kind,food,false)$s$),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)'::regprocedure,
  $s$'mycelium',h.mycelium,$s$,$s$'mycelium',h.mycelium,'foodWeb',h.food_web-ARRAY['run','coverAt','depositAt','litter','companion','paid','deposits'],$s$)
 ) changes(f,x,y)
 LOOP
  body:=pg_get_functiondef(fn);
  IF fn='public.kq_bed_gallery_before_care()'::regprocedure AND a LIKE 'OLD.%' THEN
   body:=replace(body,'clock_timestamp()', 'CASE WHEN NEW.topdress_since IS DISTINCT FROM OLD.topdress_since THEN NEW.topdress_since ELSE clock_timestamp() END');
  END IF;
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'food web drift % %',fn,a; END IF;
  EXECUTE replace(body,a,z);
 END LOOP;
 FOREACH fn IN ARRAY ARRAY[
  'public.kq_bed_habitat_checkpoint()'::regprocedure,
  'public.kq_bed_gallery_before_care()'::regprocedure,
  'public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)'::regprocedure,
  'public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb)'::regprocedure,
  'public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure]
 LOOP
  body:=pg_get_functiondef(fn); a:='mycelium=h.mycelium,';
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'food checkpoint drift %',fn; END IF;
  EXECUTE replace(body,a,a||'food_web=h.food_web,topdress_work=h.topdress_work,');
 END LOOP;
 FOREACH fn IN ARRAY ARRAY[
  'public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)'::regprocedure,
  'public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)'::regprocedure]
 LOOP
  body:=replace(pg_get_functiondef(fn),E'\r\n',E'\n');
  body:=replace(body,'DECLARE','DECLARE before_food public.kq_bed_habitat_history; ');
  IF position('sample_h:=h;' IN body)>0 THEN
   body:=replace(body,'sample_h:=h;', $s$before_food:=h;
   h:=public.kq_bed_feed(h,b,sample_at,water=0 OR no_refuge,CASE WHEN water=0 THEN target-i+1 ELSE 1 END);
   sample_h:=h;$s$);
   body:=replace(body,'h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,no_refuge);',
    'h:=public.kq_bed_food_settle(h,before_food,NULL,sample_at,air_index,1);');
   body:=replace(body,'h:=public.kq_bed_mycelium_advance(h,b,public.kq_game_elapsed_deadline(anchor_at,(target-anchor_slot)*21600::numeric,cut),target-i+1,true);',
    'h:=public.kq_bed_food_settle(h,before_food,NULL,sample_at,0,target-i+1);');
  ELSE
   body:=replace(body,'h.worm_life:=public.kq_bed_worm_life_sample(h,b,round(water)::int,false,terminal',
    'before_food:=h; h:=public.kq_bed_feed(h,b,sample_at,true,terminal-i+1);
     h.worm_life:=public.kq_bed_worm_life_sample(h,b,round(water)::int,false,terminal');
   body:=replace(body,'covered:=public.kq_bed_mulch_covered(b,sample_at);',
    'before_food:=h; h:=public.kq_bed_feed(h,b,sample_at,no_refuge,1);
     covered:=public.kq_bed_mulch_covered(b,sample_at);');
   body:=regexp_replace(body,'h:=public.kq_bed_mycelium_advance\([^;]+;', '', 'g');
   body:=replace(body,$s$IF h.mycorrhiza IS NOT NULL THEN h.mycorrhiza:=public.kq_bed_mycorrhiza_step(h,b,r,sample_at,air_index,1,cut); END IF;$s$,
    'h:=public.kq_bed_food_settle(h,before_food,r,sample_at,air_index,1);');
   body:=replace(body,$s$IF h.mycorrhiza IS NOT NULL THEN
   h.mycorrhiza:=public.kq_bed_mycorrhiza_step(h,b,r,
     public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut),0,terminal-i+1,cut);
  END IF;$s$,'h:=public.kq_bed_food_settle(h,before_food,r,sample_at,0,terminal-i+1);');
  END IF;
  IF regexp_count(body,'public.kq_bed_food_settle')<>2 OR regexp_count(body,'public.kq_bed_feed')<>
   (CASE WHEN position('sample_h:=h;' IN body)>0 THEN 1 ELSE 2 END)
   OR body LIKE '%public.kq_bed_mycelium_advance%' OR body LIKE '%public.kq_bed_mycorrhiza_step%'
   THEN RAISE EXCEPTION 'food projection drift %',fn; END IF;
  EXECUTE body;
 END LOOP;
END $apply$;
-- Between two slots an introduction or a removal is a boundary flow,
-- never a birth or a death. Close the root reserve at harvest even when
-- the next sowing is immediate. The history row is reused across crops.
CREATE FUNCTION public.kq_bed_food_boundary() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE v jsonb:=NEW.food_web; live int; delta int;
BEGIN
 IF v IS NULL THEN RETURN NEW; END IF;
 SELECT coalesce(sum(jsonb_array_length(value->'animals')),0) INTO live
  FROM jsonb_each(coalesce(NEW.worm_life,'{}')||coalesce(NEW.arthropod_life,'{}'));
 delta:=live-(v->>'fauna')::int;
 IF delta<>0 THEN
  v:=v||jsonb_build_object('fauna',live,'inputs',(v->>'inputs')::bigint+greatest(0,delta),
    'exports',(v->>'exports')::bigint+greatest(0,-delta));
 END IF;
 IF NEW.closed_at IS NOT NULL OR NEW.run_id IS DISTINCT FROM OLD.run_id THEN
  v:=v||jsonb_build_object('exports',(v->>'exports')::bigint+(v->>'host')::int,
   'residues',(v->>'residues')::int+(v->>'symbiosis')::int,
   'host',0,'paid',0,'accessP',0,'symbiosis',0,'run',NEW.run_id);
 END IF;
 NEW.food_web:=v;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_bed_food_boundary BEFORE UPDATE OF food_web,worm_life,arthropod_life,closed_at,run_id
 ON public.kq_bed_habitat_history FOR EACH ROW EXECUTE FUNCTION public.kq_bed_food_boundary();
REVOKE ALL ON FUNCTION public.kq_bed_food_boundary() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int),
 public.kq_bed_food_settle(public.kq_bed_habitat_history,public.kq_bed_habitat_history,public.kq_runs,timestamptz,int,int),
 public.kq_bed_resource_access(public.kq_living_beds,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
