BEGIN;
-- Buy the required number of existing in-game kits in the same confirmed call.
-- Preserve the existing wallet lock, stock update, ledger and replay receipt.
DO $apply$
DECLARE
 body text := pg_get_functiondef('public.kq_medium_before_olla(uuid,uuid,jsonb)'::regprocedure);
 old_branch text := $old$
  info:=rules->'seedKit';
  cost:=(info->>'priceCents')::bigint;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;$old$;
 new_branch text := $new$
  info:=rules->'seedKit';
  IF p_command ? 'quantity' AND (
   CASE WHEN jsonb_typeof(p_command->'quantity')='number'
     AND (p_command->>'quantity') ~ '^[1-9][0-9]{0,3}$'
     THEN (p_command->>'quantity')::int > 5000 ELSE true END
  ) THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  cost:=(info->>'priceCents')::bigint*COALESCE((p_command->>'quantity')::int,1);
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;$new$;
 old_stock text := $old$SELECT p_user_id,e.key,e.value::bigint FROM jsonb_each(info->'contents') e ORDER BY e.key$old$;
 new_stock text := $new$SELECT p_user_id,e.key,e.value::bigint*COALESCE((p_command->>'quantity')::int,1) FROM jsonb_each(info->'contents') e ORDER BY e.key$new$;
BEGIN
 IF length(body)-length(replace(body,old_branch,''))<>length(old_branch)
 OR length(body)-length(replace(body,old_stock,''))<>length(old_stock)
 THEN RAISE EXCEPTION 'kq_bed_shop_anchor'; END IF;
 EXECUTE replace(replace(body,old_branch,new_branch),old_stock,new_stock);
END $apply$;
COMMIT;
