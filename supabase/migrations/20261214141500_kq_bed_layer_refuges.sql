BEGIN;
-- Keep the existing water curve (game index, not litres), timestamps, payments
-- and harvest formula. Compute the three-layer projection ONCE from the last
-- network of galleries; new digging affects transport from the next slot.
-- The global pressure warning is not evidence that every layer is hostile.
-- No data rewrite. Existing checkpoints, including null pockets, are valid.
DO $apply$
DECLARE fn text; body text; old_sql text; new_sql text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('collapsed_days int; covered boolean;', $s$collapsed_days int; covered boolean;
 previous_water jsonb; no_refuge boolean;
 water_floor numeric:=(public.kq_warehouse_care_rules()->>'minimum')::numeric;$s$),
  jsonb_build_array($s$IF water<42 AND sample_at>=greatest(coalesce(r.warehouse_water_at,r.started_at),r.warehouse_olla_end) THEN$s$,
  $s$previous_water:=h.pockets->'water';
  h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,sample_at,false);
  -- The lowest wet threshold is 38 (arthropods). Even a small residual
  -- refuge prevents the terminal shortcut. At the floor, equality after
  -- transport proves equilibrium: adjacent gaps <3, independent of gallery decay.
  no_refuge:=greatest((h.pockets#>>'{water,0}')::int,(h.pockets#>>'{water,1}')::int,
                       (h.pockets#>>'{water,2}')::int)<38;
  IF no_refuge AND water=water_floor AND h.pockets->'water'=previous_water
    AND sample_at>=greatest(coalesce(r.warehouse_water_at,r.started_at),r.warehouse_olla_end) THEN$s$),
  jsonb_build_array($s$h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,sample_at,false);h.pockets:=public.kq_bed_worm_life_layers$s$,
                    $s$h.pockets:=public.kq_bed_worm_life_layers$s$),
  jsonb_build_array('covered,i,i,false,cut);','covered,i,i,no_refuge,cut);'),
  jsonb_build_array('h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,water<42);',
                   'h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,no_refuge);'),
  jsonb_build_array('h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,water<42);',
                   'h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,no_refuge);'))),
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('decay_days int; sample_h','decay_days int; no_refuge boolean; sample_h'),
  jsonb_build_array('sample_h:=h;', $s$IF water>0 THEN
   h.pockets:=public.kq_bed_pockets_sample(h,b,water,sample_at,false);
   no_refuge:=greatest((h.pockets#>>'{water,0}')::int,(h.pockets#>>'{water,1}')::int,
                        (h.pockets#>>'{water,2}')::int)<38;
  END IF;
  sample_h:=h;$s$),
  jsonb_build_array($s$h.pockets:=public.kq_bed_worm_life_layers(public.kq_bed_pockets_sample(h,b,water,sample_at,water<42),h.worm_life);$s$,
                    $s$h.pockets:=public.kq_bed_worm_life_layers(h.pockets,h.worm_life);$s$),
  jsonb_build_array('i-anchor_slot,i-anchor_slot,water<42,cut);','i-anchor_slot,i-anchor_slot,no_refuge,cut);'),
  jsonb_build_array('h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,water<42);',
                   'h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,no_refuge);'),
  jsonb_build_array('h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,water<42);',
                   'h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,no_refuge);'))),
 ('public.kq_bed_pockets_step(jsonb,int,int,int[],int[],boolean)',jsonb_build_array(
  jsonb_build_array($s$-- Defined terminal regime: a dry bed retains a slight gradient, and the
  -- surviving activity is below the surface. This state depends only on the
  -- final sample, so the existing dry-tail fold remains exact.
  return jsonb_build_object('water',ARRAY[p_water-least(6,p_water),p_water,p_water+least(6,p_water)],$s$,
   $s$-- Terminal only: preserve the settled profile in culture. At rest
  -- the absorbing state is zero. No synthetic gradient across the three layers.
  w:=ARRAY[(previous#>>'{water,0}')::int,(previous#>>'{water,1}')::int,(previous#>>'{water,2}')::int];
  IF (w[1]+w[2]+w[3]) IS DISTINCT FROM 3*p_water THEN w:=ARRAY[p_water,p_water,p_water]; END IF;
  return jsonb_build_object('water',w,$s$))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'water',round(water_now),$s$,$s$'water',round(water_now),'waterExact',water_now,$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR old_sql,new_sql IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,old_sql,''))<>length(old_sql) THEN
    RAISE EXCEPTION 'kq_bed_layer_refuges_drift: % / %',fn,old_sql;
   END IF;
   body:=replace(body,old_sql,new_sql);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
