BEGIN;
SET LOCAL lock_timeout='5s';

-- Retain the last settled feeding event for the cutaway. These fields
-- describe existing C transfers, never pools or additional withdrawals.
DO $apply$
DECLARE
 body text:=pg_get_functiondef('public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)'::regprocedure);
 needle text; replacement text;
BEGIN
 FOR needle,replacement IN SELECT * FROM (VALUES
 ('ration int:=0;', 'ration int:=0; hyphae_eaten int:=0; recycled_c int:=0; fungal_cost int[]:=ARRAY[0,0,0];'),
 ('residues:=residues-take;', 'recycled_c:=take; residues:=residues-take;'),
 ('grazed:=grazed+take;', 'hyphae_eaten:=take; grazed:=grazed+take;'),
 ('organic:=organic-1-2*growth;', 'fungal_cost[i]:=1+2*growth; organic:=organic-1-2*growth;'),
 ($s$'meals',meals,'ration',ration$s$,
  $s$'meals',meals,'ration',ration,'feeding',jsonb_build_object('at',t,'fungi',fungal_cost,'groups',meals,'grazed',hyphae_eaten,'recycled',recycled_c)$s$)
 ) changes(a,b) LOOP
  IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_bed_feeding_readout_drift';
  END IF;
  body:=replace(body,needle,replacement);
 END LOOP;
 EXECUTE body;
 -- Keep the settled total. Births and respiration are already deducted.
 body:=pg_get_functiondef('public.kq_bed_food_settle(public.kq_bed_habitat_history,public.kq_bed_habitat_history,public.kq_runs,timestamptz,int,int)'::regprocedure);
 needle:='residues:=residues+died+waste/2;';
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_bed_settlement_readout_drift';
 END IF;
 EXECUTE replace(body,needle,needle||$s$
  v:=jsonb_set(v,'{feeding,returned}',to_jsonb(waste/2));$s$);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_food_settle(public.kq_bed_habitat_history,public.kq_bed_habitat_history,public.kq_runs,timestamptz,int,int)
 FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
