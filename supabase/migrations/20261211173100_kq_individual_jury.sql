BEGIN;

CREATE TABLE public.kq_individual_jury_receipts (
 flower_id uuid PRIMARY KEY REFERENCES public.kq_flowers(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 units integer NOT NULL CHECK(units>0),
 score_tenths integer NOT NULL CHECK(score_tenths BETWEEN 0 AND 100),
 judged_at timestamptz NOT NULL,
 stats jsonb NOT NULL CHECK(jsonb_typeof(stats)='object')
);
CREATE INDEX kq_individual_jury_receipts_owner ON public.kq_individual_jury_receipts(owner_id,flower_id);
ALTER TABLE public.kq_individual_jury_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_individual_jury_receipts FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_confirm_individual_jury(p_user_id uuid,p_flower_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE flower public.kq_flowers%ROWTYPE; lot public.kq_storage_lots%ROWTYPE; receipt public.kq_individual_jury_receipts%ROWTYPE;
 frozen jsonb; units integer; protected integer; score integer; answer jsonb; judged timestamptz;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO flower FROM public.kq_flowers WHERE id=p_flower_id AND owner_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_individual_unavailable'; END IF;
 SELECT * INTO receipt FROM public.kq_individual_jury_receipts WHERE flower_id=p_flower_id AND owner_id=p_user_id;
 IF FOUND THEN RETURN to_jsonb(receipt); END IF;
 IF flower.status::text<>'available' OR EXISTS(SELECT 1 FROM public.kq_random_battle_queue WHERE flower_id=p_flower_id)
    THEN RAISE EXCEPTION 'kq_individual_unavailable'; END IF;
 SELECT * INTO lot FROM public.kq_storage_lots WHERE flower_id=p_flower_id AND user_id=p_user_id FOR UPDATE;
 IF NOT FOUND OR NOT COALESCE((lot.state->>'preJury')::boolean,false)
    OR lot.state ? 'juryApplied' THEN RAISE EXCEPTION 'kq_individual_unavailable'; END IF;
 units:=public.kq_storage_remaining(p_flower_id);
 SELECT COALESCE(sum((a->>'storedUnits')::integer),0) INTO protected
 FROM jsonb_array_elements(COALESCE(lot.state->'capacity'->'allocations','[]'::jsonb)) a;
 IF units IS NULL OR units<=0 OR units IS DISTINCT FROM protected THEN RAISE EXCEPTION 'kq_individual_unprotected'; END IF;
 PERFORM public.kq_staff_assert_trim(p_flower_id);
 -- The existing storage step checks maturity and freezes the recorded effects.
 frozen:=public.kq_storage_prepare_jury(p_flower_id,flower.battle_stats);
 IF (SELECT count(*) FROM jsonb_each(frozen) e WHERE e.key IN ('appearance','aroma','vigor','mastery','regularity')
       AND CASE WHEN jsonb_typeof(e.value)='number' THEN e.value::text::numeric BETWEEN 0 AND 99 ELSE false END)<>5
   THEN RAISE EXCEPTION 'kq_individual_stats'; END IF;
 SELECT round(avg(e.value::text::numeric))::integer INTO score FROM jsonb_each(frozen) e
 WHERE e.key IN ('appearance','aroma','vigor','mastery','regularity')
   OR (e.key='cannabinoids' AND CASE WHEN jsonb_typeof(e.value)='number'
        THEN e.value::text::numeric BETWEEN 35 AND 99 ELSE false END);
 SELECT (state->'juryApplied'->>'at')::timestamptz INTO judged FROM public.kq_storage_lots WHERE flower_id=p_flower_id;
 INSERT INTO public.kq_individual_jury_receipts(flower_id,owner_id,units,score_tenths,judged_at,stats)
 VALUES(p_flower_id,p_user_id,units,score,judged,frozen) RETURNING * INTO receipt;
 answer:=jsonb_build_object('scoreTenths',score,'judgedAt',judged,'units',units);
 UPDATE public.kq_storage_lots SET state=jsonb_set(state,'{individualJury}',answer),revision=revision+1 WHERE flower_id=p_flower_id;
 RETURN to_jsonb(receipt);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_confirm_individual_jury(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_confirm_individual_jury(uuid,uuid) TO service_role;

-- When preparing a sale, trust only the stored owner's receipt and its frozen score.
DO $$ DECLARE body text; fragment text:='  WHERE id = p_flower_id AND owner_id = p_user_id AND status = ''burned'';';
BEGIN
 SELECT pg_get_functiondef('public.rpc_kq_prepare_market_lot(uuid,uuid,numeric,numeric,text,text[],jsonb)'::regprocedure) INTO body;
 IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'individual_jury_market_anchor_missing'; END IF;
 EXECUTE replace(body,fragment,$patch$  WHERE id = p_flower_id AND owner_id = p_user_id AND (
    (status = 'burned' AND NOT EXISTS(SELECT 1 FROM public.kq_individual_jury_receipts j WHERE j.flower_id=p_flower_id))
    OR EXISTS(SELECT 1 FROM public.kq_individual_jury_receipts j
       WHERE j.flower_id=p_flower_id AND j.owner_id=p_user_id AND j.score_tenths=round(p_jury_score*10)));$patch$);
END $$;

ALTER FUNCTION public.rpc_kq_commerce_state(uuid) RENAME TO kq_commerce_state_before_individual_jury;
CREATE FUNCTION public.rpc_kq_commerce_state(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE state jsonb; available jsonb;
BEGIN
 state:=public.kq_commerce_state_before_individual_jury(p_user_id);
 SELECT COALESCE(jsonb_agg(id),'[]'::jsonb) INTO available FROM (
  SELECT value FROM jsonb_array_elements(COALESCE(state->'rawFlowerIds','[]'::jsonb))
  UNION
  SELECT to_jsonb(j.flower_id) FROM public.kq_individual_jury_receipts j
  WHERE j.owner_id=p_user_id AND public.kq_storage_remaining(j.flower_id)>0
    AND NOT EXISTS(SELECT 1 FROM public.kq_market_lots m WHERE m.flower_id=j.flower_id AND m.status<>'ready')
 ) ids(id);
 RETURN jsonb_set(state,'{rawFlowerIds}',available,true);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_commerce_state(uuid),public.kq_commerce_state_before_individual_jury(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_commerce_state(uuid) TO service_role;

COMMIT;
