BEGIN;
-- Local distribution of existing game indices. This is not a second water
-- balance or a second population model. Observation uses the same server ticks.
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN pockets jsonb;

CREATE FUNCTION public.kq_bed_pockets_step(previous jsonb, p_water int, p_food int,
 p_counts int[], p_galleries int[], p_dry_tail boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 w int[]; n int[]; nxt int[]; score int[]; habitat jsonb:='{}';
 names text[]:=ARRAY['worms','springtails','woodlice'];
 ideal int[]:=ARRAY[66,58,62]; preference int[];
 gap int; transfer int; k int; i int; j int; diff int; food int; error int;
BEGIN
 IF p_dry_tail THEN
  -- Defined terminal regime: a dry bed retains a slight gradient, and the
  -- surviving activity is below the surface. This state depends only on the
  -- final sample, so the existing dry-tail fold remains exact.
  return jsonb_build_object('water',ARRAY[p_water-least(6,p_water),p_water,p_water+least(6,p_water)],
   'worms',ARRAY[0,p_counts[1]/3,p_counts[1]-p_counts[1]/3],
   'springtails',ARRAY[0,p_counts[2]-p_counts[2]/3,p_counts[2]/3],
   'woodlice',ARRAY[0,p_counts[3]-p_counts[3]/3,p_counts[3]/3]);
 END IF;
 w:=ARRAY[
  coalesce((previous->'water'->>0)::int,p_water),
  coalesce((previous->'water'->>1)::int,p_water),
  coalesce((previous->'water'->>2)::int,p_water)];
 gap:=3*p_water-w[1]-w[2]-w[3];
 -- New water first enters the exposed layer; losses also begin there.
 -- Move the index within the bed through adjacent layers, never add extra.
 FOR i IN 1..3 LOOP
  transfer:=CASE WHEN gap>0 THEN least(gap,100-w[i]) ELSE -least(-gap,w[i]) END;
  w[i]:=w[i]+transfer; gap:=gap-transfer;
 END LOOP;
 FOR i IN 1..2 LOOP
  diff:=w[i]-w[i+1];
  transfer:=sign(diff)::int*least(3+p_galleries[i]/4,abs(diff)/3);
  w[i]:=w[i]-transfer; w[i+1]:=w[i+1]+transfer;
 END LOOP;
 FOR k IN 1..3 LOOP
  n:=ARRAY[coalesce((previous->names[k]->>0)::int,0),
           coalesce((previous->names[k]->>1)::int,0),
           coalesce((previous->names[k]->>2)::int,0)];
  gap:=p_counts[k]-n[1]-n[2]-n[3];
  IF gap>0 THEN n[2]:=n[2]+gap;
  ELSIF gap<0 THEN
   -- Keep surviving activity local when the native colony index drops.
   FOREACH i IN ARRAY ARRAY[2,1,3] LOOP
    transfer:=least(-gap,n[i]);n[i]:=n[i]-transfer;gap:=gap+transfer;
   END LOOP;
  END IF;
  preference:=CASE k WHEN 1 THEN ARRAY[0,14,9] WHEN 2 THEN ARRAY[10,5,0] ELSE ARRAY[12,5,0] END;
  score:=ARRAY[0,0,0];
  FOR i IN 1..3 LOOP
   food:=CASE i WHEN 1 THEN p_food WHEN 2 THEN p_food/5 ELSE 0 END;
   error:=abs(w[i]-ideal[k]);
   score[i]:= -error + preference[i] + food*(CASE WHEN k=1 THEN 1 ELSE 2 END)*greatest(0,30-error)/120;
  END LOOP;
  nxt:=n;
  FOR i IN 1..3 LOOP
   j:=CASE i WHEN 2 THEN CASE WHEN score[1]>=score[3] THEN 1 ELSE 3 END ELSE 2 END;
   IF n[i]>0 AND score[j]-score[i]>=8 THEN
    transfer:=greatest(1,n[i]/4);
    nxt[i]:=nxt[i]-transfer; nxt[j]:=nxt[j]+transfer;
   END IF;
  END LOOP;
  habitat:=habitat||jsonb_build_object(names[k],nxt);
 END LOOP;
 RETURN habitat||jsonb_build_object('water',w);
END $$;

CREATE FUNCTION public.kq_bed_pockets_sample(h public.kq_bed_habitat_history,
 b public.kq_living_beds,p_water int,p_at timestamptz,p_dry_tail boolean)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 colony jsonb:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(p_at));
 food int:=0; duration numeric; elapsed numeric;
 cut timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 IF NOT p_dry_tail AND b.mulch_since<p_at AND b.mulch_code IN ('residues','leaves','straw','chips') THEN
  -- Scale attraction by the remaining layer, not by nutrients already returned.
  IF b.mulch_reactive THEN
   duration:=public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,cut)*.80;
   elapsed:=h.mulch_work*5400::numeric;
  ELSE
   duration:=public.kq_game_elapsed_seconds(b.mulch_since,coalesce(b.mulch_breakdown_until,b.mulch_until),cut);
   elapsed:=public.kq_game_elapsed_seconds(b.mulch_since,p_at,cut);
  END IF;
  IF duration>0 THEN
   food:=round((CASE b.mulch_code WHEN 'leaves' THEN 100 WHEN 'residues' THEN 85 WHEN 'straw' THEN 65 ELSE 40 END)
      *greatest(0,1-elapsed/duration));
  END IF;
 END IF;
 RETURN public.kq_bed_pockets_step(h.pockets,p_water,food,
  ARRAY[CASE WHEN b.worm_galleries_since<=p_at THEN (colony#>>'{worms,points}')::int ELSE 0 END,
    (colony#>>'{springtails,points}')::int,
    (public.kq_bed_woodlouse_state(b,public.kq_bed_colony_day(p_at))->>'points')::int],
  ARRAY[h.gallery_top::int,h.gallery_mid::int],p_dry_tail);
END $$;

DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);', $sql$
   h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,
    public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut),true);
   h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);$sql$),
  jsonb_build_array('h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;',
   'h.pockets:=public.kq_bed_pockets_sample(h,b,round(water)::int,sample_at,false);h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;'))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,',
   'SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,pockets=h.pockets,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('OLD.covered,OLD.mix,OLD.woodlouse_points)',
   'OLD.covered,OLD.mix,OLD.woodlouse_points,OLD.spring_points,OLD.springtails,OLD.residue_units)'),
  jsonb_build_array('NEW.covered,NEW.mix,NEW.woodlouse_points)',
   'NEW.covered,NEW.mix,NEW.woodlouse_points,NEW.spring_points,NEW.springtails,NEW.residue_units)'),
  jsonb_build_array('gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep',
   'gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,pockets=h.pockets'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'samples',h.slot,'water',$s$,
   $s$'samples',h.slot,'pockets',h.pockets,'pocketWater',h.water_last,'water',$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_pockets_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_pockets_step(jsonb,int,int,int[],int[],boolean),
 public.kq_bed_pockets_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,timestamptz,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
