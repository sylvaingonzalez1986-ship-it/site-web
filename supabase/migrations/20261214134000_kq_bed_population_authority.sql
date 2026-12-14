BEGIN;
-- The capacity index is not a census. Keep its saved history (and the
-- introduction flags used by reseeding) but never spend time or shorten a
-- new cover on the strength of an index contradicted by a census.
-- Read the projected habitat ONCE, at the same instant as the decision.
-- Never call the habitat projection from kq_bed_colony_state itself:
-- that raw historical function is also used inside the simulation.
CREATE FUNCTION public.kq_bed_population_state(
 b public.kq_living_beds,p_at timestamptz,habitat jsonb
) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 state jsonb:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(p_at));
 guilds jsonb:=public.kq_bed_worm_guild_snapshot(b,p_at);
 observed jsonb:='{}'; cohort jsonb; family text; idx text; status text;
BEGIN
 FOREACH family IN ARRAY ARRAY['epigeic','endogeic','anecic','springtails','woodlice'] LOOP
  cohort:=CASE WHEN family IN ('springtails','woodlice') THEN habitat->'arthropodLife' ELSE habitat->'wormLife' END->family;
  -- The historical "worms" index controls compost worms only. Endogeic
  -- and anecic groups work galleries independently and have no such index.
  idx:=CASE WHEN family='epigeic' THEN 'worms' WHEN family IN ('springtails','woodlice') THEN family END;
  IF jsonb_typeof(cohort->'animals')='array' THEN
   IF jsonb_array_length(cohort->'animals')>0 THEN status:='tracked';
   ELSE
    -- A zero census never justifies a removal. Only a documented death
    -- unlocks reseeding, the same condition used by both purchase paths.
    status:=CASE WHEN (cohort->>'deaths')::int>0 THEN 'extinct' ELSE 'unknown' END;
    IF idx IS NOT NULL THEN
     state:=jsonb_set(state,ARRAY[idx],(state->idx)||jsonb_build_object('points',0,'status','absent'));
    END IF;
   END IF;
  ELSIF guilds->>family='true' AND b.worm_guild_since IS NOT NULL THEN status:='introduced';
  ELSIF (family='springtails' AND b.springtails) OR (family='woodlice' AND b.woodlouse_points>0)
   THEN status:=CASE WHEN b.cycles=0 AND habitat IS NULL THEN 'introduced' ELSE 'unknown' END;
  ELSIF family='epigeic' AND b.worms THEN status:='unknown';
  ELSE status:='absent'; END IF;
  observed:=observed||jsonb_build_object(family,status);
 END LOOP;
 RETURN state||jsonb_build_object(
   'observation',observed,'wormGuilds',guilds,
   'canRelocate',state#>>'{worms,status}'='excess' OR state#>>'{springtails,status}'='excess'
                  OR state#>>'{woodlice,status}'='excess',
   'recycleSteady',state#>>'{worms,status}'='steady',
   'fastCompost',state#>>'{springtails,status}'='steady',
   'mulchFast',((state#>>'{worms,points}')::int>=3 AND public.kq_bed_worm_has_adult(habitat->'wormLife','epigeic'))
     OR ((state#>>'{springtails,points}')::int>=3 AND public.kq_bed_arthropod_active(habitat->'arthropodLife','springtails',true)));
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_population_state(public.kq_living_beds,timestamptz,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

-- Apply surgical edits to the final RPC chain, preserving prices, workday,
-- owner lock, receipt replay, existing deadlines and all other interventions.
-- Abort the transaction if a previous migration has changed an anchor.
DO $apply$
DECLARE fn text; body text; old_sql text; new_sql text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$c.state||jsonb_build_object('wormGuilds',public.kq_bed_worm_guild_snapshot(b,p_at))||CASE$s$,
                    $s$c.state||CASE$s$),
  jsonb_build_array($s$FROM (SELECT public.kq_bed_habitat_summary(b,p_at) summary) h
 CROSS JOIN (SELECT public.kq_bed_colony_state(b,public.kq_bed_colony_day(p_at)) state) c$s$,
   $s$FROM (SELECT public.kq_bed_habitat_summary(b,p_at) summary OFFSET 0) h
 CROSS JOIN LATERAL (SELECT public.kq_bed_population_state(b,p_at,h.summary) state OFFSET 0) c$s$))),
 ('public.kq_medium_before_mulch(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$colonies:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp()));$s$,
                    $s$colonies:=public.kq_bed_colony_benefits(b,statement_timestamp());$s$),
  jsonb_build_array($s$worm_points=least((colonies#>>'{worms,points}')::int,(colonies#>>'{worms,capacity}')::int),
   spring_points=least((colonies#>>'{springtails,points}')::int,(colonies#>>'{springtails,capacity}')::int),
   woodlouse_points=least((colonies#>>'{woodlice,points}')::int,(colonies#>>'{woodlice,capacity}')::int),$s$,
   $s$worm_points=CASE WHEN colonies#>>'{worms,status}'='excess' THEN (colonies#>>'{worms,capacity}')::int ELSE b.worm_points END,
   spring_points=CASE WHEN colonies#>>'{springtails,status}'='excess' THEN (colonies#>>'{springtails,capacity}')::int ELSE b.spring_points END,
   woodlouse_points=CASE WHEN colonies#>>'{woodlice,status}'='excess' THEN (colonies#>>'{woodlice,capacity}')::int ELSE b.woodlouse_points END,$s$))),
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$fauna:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(at_time));
  duration:=CASE WHEN m.matter>0 AND ((fauna#>>'{worms,points}')::int>=3 OR (fauna#>>'{springtails,points}')::int>=3)$s$,
   $s$fauna:=public.kq_bed_colony_benefits(b,at_time);
  duration:=CASE WHEN m.matter>0 AND fauna->>'mulchFast'='true'$s$))),
 ('public.kq_bed_breakdown_on_cover()',jsonb_build_array(
  jsonb_build_array($s$with_woodlice:=NEW.woodlouse_points BETWEEN 3 AND public.kq_bed_woodlouse_capacity(NEW);$s$,
   $s$with_woodlice:=NEW.woodlouse_points BETWEEN 3 AND public.kq_bed_woodlouse_capacity(NEW);
  IF with_woodlice AND TG_OP='UPDATE' THEN
   -- Project the PREVIOUS habitat before judging the new cover; a new
   -- layer cannot retroactively reactivate an extinct or resting group.
   with_woodlice:=public.kq_bed_arthropod_active(
     public.kq_bed_habitat_summary(OLD,NEW.mulch_since)->'arthropodLife','woodlice',true);
  END IF;$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR old_sql,new_sql IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,old_sql,''))<>length(old_sql) THEN
    RAISE EXCEPTION 'kq_bed_population_authority_drift: % / %',fn,old_sql;
   END IF;
   body:=replace(body,old_sql,new_sql);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
