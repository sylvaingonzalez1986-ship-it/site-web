BEGIN;
-- Game-scale representative individuals, not a census or agronomic calibration.
-- A tick is six game hours. A batch >1 applies only to terminal drought.
CREATE FUNCTION public.kq_worm_life_step(
 previous jsonb, guild text, local_water int, food boolean, ticks int, dry_tail boolean
) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 animals jsonb;
 next_animals jsonb:='[]';
 animal jsonb;
 age int; health int; serial int; id int; adults int:=0;
 step_count int:=greatest(0,least(ticks,10000000));
 lifespan int; maturity int; period int; rest int;
 born int; dead int; layer int; good boolean; trend int;
BEGIN
 IF guild NOT IN ('epigeic','endogeic','anecic') OR guild IS NULL THEN
  RAISE EXCEPTION 'Unknown worm guild';
 END IF;
 IF step_count>1 AND NOT dry_tail THEN RAISE EXCEPTION 'Wet transitions require individual ticks'; END IF;
 lifespan:=CASE guild WHEN 'epigeic' THEN 144 WHEN 'endogeic' THEN 176 ELSE 208 END;
 maturity:=CASE guild WHEN 'epigeic' THEN 16 WHEN 'endogeic' THEN 20 ELSE 24 END;
 period:=maturity+8;
 layer:=CASE guild WHEN 'epigeic' THEN 0 WHEN 'endogeic' THEN 1 ELSE 2 END;
 good:=NOT dry_tail AND local_water BETWEEN 42 AND 88;
 trend:=CASE WHEN dry_tail OR NOT good THEN -5 WHEN NOT food AND guild<>'endogeic' THEN -1 ELSE 3 END;
 animals:=coalesce(previous->'animals',jsonb_build_array(
  jsonb_build_object('id',1,'age',maturity,'health',80,'layer',layer,'stage','adult'),
  jsonb_build_object('id',2,'age',maturity+5,'health',75,'layer',layer,'stage','adult')));
 serial:=coalesce((previous->>'serial')::int,2);
 born:=coalesce((previous->>'births')::int,0);
 dead:=coalesce((previous->>'deaths')::int,0);
 rest:=greatest(0,coalesce((previous->>'cooldown')::int,period)-step_count);
 FOR animal IN SELECT value FROM jsonb_array_elements(animals) LOOP
  id:=(animal->>'id')::int;
  age:=(animal->>'age')::int+step_count;
  health:=least(100,(animal->>'health')::int+trend*step_count);
  IF health<=0 OR age>=lifespan+(id%7)*3 THEN dead:=dead+1;CONTINUE; END IF;
  IF age>=maturity AND health>=65 THEN adults:=adults+1; END IF;
  next_animals:=next_animals||jsonb_build_array(jsonb_build_object(
   'id',id,'age',age,'health',health,'layer',layer,
   'stage',CASE WHEN age>=maturity THEN 'adult' ELSE 'juvenile' END));
 END LOOP;
 IF good AND food AND adults>=2 AND rest=0 AND jsonb_array_length(next_animals)<6 THEN
  serial:=serial+1;born:=born+1;rest:=period;
  next_animals:=next_animals||jsonb_build_array(jsonb_build_object(
   'id',serial,'age',0,'health',65,'layer',layer,'stage','juvenile'));
 END IF;
 RETURN jsonb_build_object('animals',next_animals,'serial',serial,'births',born,'deaths',dead,'cooldown',rest);
END $$;

REVOKE ALL ON FUNCTION public.kq_worm_life_step(jsonb,text,int,boolean,int,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
