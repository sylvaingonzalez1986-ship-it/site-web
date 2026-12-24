BEGIN;
SET LOCAL lock_timeout='5s';
-- A player can keep the living companion, prune into the litter, or take it
-- out. Legacy commands keep their previous meaning. Only documented funded
-- organic N can be separated; no estimate for historic or pot biomass.
CREATE FUNCTION public.kq_companion_outside_v3(state jsonb,ident text,clippings int,remaining int,removed boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE book jsonb:=state->'organicV2'; prev jsonb; content bigint; exported bigint; old_mass int;
BEGIN
 IF clippings<0 OR remaining<0 THEN RAISE EXCEPTION 'kq_bed_companion_invalid'; END IF;
 prev:=book#>ARRAY['live',ident];
 IF prev IS NULL OR NOT (prev ? 'n') THEN RETURN state; END IF;
 content:=(prev->>'n')::bigint; old_mass:=(prev->>'mass')::int;
 IF content<0 OR old_mass<>clippings+remaining OR old_mass<=0 THEN RETURN state; END IF;
 exported:=CASE WHEN removed THEN content ELSE content*clippings/old_mass END;
 IF removed THEN book:=book#-ARRAY['live',ident];
 ELSE book:=jsonb_set(book,ARRAY['live',ident],jsonb_build_object('mass',remaining,'n',content-exported)); END IF;
 RETURN state||jsonb_build_object('organicV2',book,'outsideCompanionN',coalesce((state->>'outsideCompanionN')::bigint,0)+exported);
END $$;
DO $$ DECLARE fn regprocedure:='public.kq_medium_before_reinforce(uuid,uuid,jsonb)'::regprocedure; body text; needle text; replacement text;
BEGIN
 body:=pg_get_functiondef(fn);
 FOR needle,replacement IN SELECT * FROM (VALUES
 ($a$ IF action='bed-companion-plant' THEN
  cfg:=public.kq_bed_companion_catalog(species);$a$,
  $b$ IF p_command ? 'residueDisposition' AND (action NOT IN ('bed-companion-prune','bed-companion-remove')
   OR p_command->'residueDisposition' NOT IN ('"keep"'::jsonb,'"outside"'::jsonb)) THEN RAISE EXCEPTION 'kq_bed_companion_invalid'; END IF;
 IF action='bed-companion-plant' THEN
  cfg:=public.kq_bed_companion_catalog(species);$b$),
 ($a$   state:=state||jsonb_build_object('fresh',(state->>'fresh')::int+clippings);$a$,
  $b$   IF p_command->>'residueDisposition'='outside' THEN
    state:=public.kq_companion_outside_v3(state,ident,clippings,CASE WHEN action='bed-companion-remove' THEN 0 ELSE mass END,action='bed-companion-remove');
   ELSE
    state:=state||jsonb_build_object('fresh',(state->>'fresh')::int+clippings);
   END IF;$b$)
 ) changes(n,r) LOOP
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN RAISE EXCEPTION 'kq_companion_disposition_v3_drift'; END IF;
 body:=replace(body,needle,replacement);
 END LOOP;
 EXECUTE body;
END $$;
REVOKE ALL ON FUNCTION public.kq_companion_outside_v3(jsonb,text,int,int,boolean) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
