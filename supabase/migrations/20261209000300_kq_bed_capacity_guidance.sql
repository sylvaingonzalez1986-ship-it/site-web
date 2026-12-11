BEGIN;
-- This conversion is a volume allowance in the simulation, not physical product density.
CREATE FUNCTION public.kq_bed_mix_capacity_rules() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('capacityMlPerM2',250000,'minBaseMlPerM2',50000,
  'biocharMlPerGram',5,'max',jsonb_build_object('verm',150,'structure',150,'compost',150,'biochar',3000));
$$;
REVOKE ALL ON FUNCTION public.kq_bed_mix_capacity_rules() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kq_bed_mix_quote(p_user uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE zid text:=p_command->>'zoneId'; a int; d jsonb:=p_command->'dosage'; k text;
 valor numeric; v int; st int; c int; b int; base_ml int; volume_b int; guides jsonb:=public.kq_bed_mix_capacity_rules();
 counts jsonb; info jsonb:=public.kq_medium_rules()->'ingredients'; row record;
 on_hand bigint; pack_size bigint; pack_cost bigint; packs bigint; shortage bigint;
 rows jsonb:='[]'; cost bigint:=0; available boolean:=true; quote jsonb;
BEGIN
 SELECT z.area INTO a FROM public.kq_medium_zones(p_user) z WHERE id=zid AND NOT z.running;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
   WHERE user_id=p_user AND public.kq_living_bed_installed(w.state,zid,a))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR p_command->'expectedArea' IS DISTINCT FROM to_jsonb(a)
  THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 IF EXISTS(SELECT FROM jsonb_object_keys(d) x WHERE x NOT IN ('verm','structure','compost','biochar'))
  THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 FOREACH k IN ARRAY ARRAY['verm','structure','compost','biochar'] LOOP
  IF jsonb_typeof(d->k) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
  valor:=(d->>k)::numeric;
  IF valor<>trunc(valor) OR valor<0 OR valor>(guides->'max'->>k)::int
   THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 END LOOP;
 v:=(d->>'verm')::int;st:=(d->>'structure')::int;c:=(d->>'compost')::int;b:=(d->>'biochar')::int;
 volume_b:=b*(guides->>'biocharMlPerGram')::int;
 base_ml:=(guides->>'capacityMlPerM2')::int-(v+st+c)*1000-volume_b;
 IF base_ml<(guides->>'minBaseMlPerM2')::int THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 counts:=jsonb_build_object('TERREAUH10',base_ml*a,'VERMICULITE5',v*a*1000,'KIT-STRUCTURE',st*a*1000,'KIT-COMPOST',c*a*1000,'BIOCHAR1',b*a);
 FOR row IN SELECT e.key,e.value::bigint required FROM jsonb_each(counts) e WHERE e.value::bigint>0 ORDER BY e.key LOOP
  SELECT ml INTO on_hand FROM public.kq_medium_ingredient_stock WHERE user_id=p_user AND code=row.key;
  on_hand:=coalesce(on_hand,0); shortage:=greatest(0,row.required-on_hand);
  pack_size:=coalesce(info->row.key->>'packMl',info->row.key->>'packGrams')::bigint;
  pack_cost:=(info->row.key->>'priceCents')::bigint;
  packs:=CASE WHEN pack_size>0 THEN ceil(shortage::numeric/pack_size)::bigint ELSE 0 END;
  IF shortage>0 AND packs=0 THEN available:=false; END IF;
  cost:=cost+coalesce(packs*pack_cost,0);
  rows:=rows||jsonb_build_object('code',row.key,'required',row.required,'onHand',on_hand,
   'packSize',pack_size,'packs',packs,'packCents',pack_cost,'unit',CASE row.key WHEN 'BIOCHAR1' THEN 'g' ELSE 'mL' END);
 END LOOP;
 quote:=jsonb_build_object('zoneId',zid,'area',a,'dosage',d,'base',base_ml::numeric/1000,'baseMl',base_ml*a,'biocharVolumeMl',volume_b*a,'volumeMl',a*(guides->>'capacityMlPerM2')::int,
  'rows',rows,'costCents',cost,'available',available,'profile',public.kq_bed_mix_profile(v,st,c,b));
 RETURN quote||jsonb_build_object('quoteKey',md5(quote::text));
END $$;

DO $apply$
DECLARE body text; anchor text:=$a$'mlPerM2',250000,'springtailPriceCents',450,$a$;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_bed_capacity_anchor'; END IF;
 EXECUTE replace(body,anchor,$a$'mlPerM2',250000,'springtailPriceCents',450,'mixCapacity',public.kq_bed_mix_capacity_rules(),$a$);
END $apply$;
COMMIT;
