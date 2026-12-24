BEGIN;
SET LOCAL lock_timeout='5s';

-- Exhaustion in a previous layer can prevent a new mycelium from
-- establishing. No carbon can decay from an empty layer.
DO $guard$
DECLARE
 body text:=pg_get_functiondef('public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)'::regprocedure);
 needle text:='ELSE growth:=-1; END IF;';
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  OR position('residues:=residues+greatest(0,-growth);' IN body)=0 THEN
  RAISE EXCEPTION 'kq_bed_fungi_floor_drift';
 END IF;
 EXECUTE replace(body,needle,'ELSE growth:=-least(1,f[i]); END IF;');
END $guard$;
COMMIT;
