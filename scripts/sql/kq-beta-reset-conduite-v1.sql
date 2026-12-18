-- Release operation: use the generator. Not a migration or a startup task.
BEGIN ISOLATION LEVEL REPEATABLE READ;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='55s';
LOCK TABLE @@LOCK_TABLES@@ IN SHARE ROW EXCLUSIVE MODE;

DO $check$
DECLARE extra text;
BEGIN
 IF to_regnamespace('kq_private_beta_conduite_v1') IS NOT NULL THEN
  RAISE EXCEPTION 'kq_beta_generation_already_applied';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc
  WHERE oid=to_regprocedure('public.rpc_kq_ensure_equipment_profile(uuid)')
  AND regexp_count(prosrc, 'NOT EXISTS \(SELECT 1 FROM public.kq_warehouse_layouts layout WHERE layout.user_id=p_user_id\)')=2)
 THEN RAISE EXCEPTION 'kq_beta_equipment_hotfix_required'; END IF;
 SELECT string_agg(c.relname, ', ' ORDER BY c.relname) INTO extra FROM pg_class c
 JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p')
 AND c.relname ~ '^(kq_|chanvrier_|arena_)' AND c.relname <> ALL(@@KNOWN_GAME_TABLES@@);
 IF extra IS NOT NULL THEN RAISE EXCEPTION 'kq_beta_unclassified_tables: %',extra; END IF;
END $check$;

CREATE TEMP TABLE kq_beta_owners ON COMMIT DROP AS @@SCOPE_SQL@@;
CREATE TEMP TABLE kq_beta_plan(tab text PRIMARY KEY, step integer) ON COMMIT DROP;
INSERT INTO pg_temp.kq_beta_plan(tab) SELECT unnest(@@PROGRESSION@@);
CREATE TEMP TABLE kq_beta_edges(child text, parent text, PRIMARY KEY(child,parent)) ON COMMIT DROP;
INSERT INTO pg_temp.kq_beta_edges VALUES @@MANUAL_EDGES@@;
INSERT INTO pg_temp.kq_beta_edges
 SELECT DISTINCT c.relname,p.relname FROM pg_constraint f
 JOIN pg_class c ON c.oid=f.conrelid JOIN pg_class p ON p.oid=f.confrelid
 JOIN pg_temp.kq_beta_plan cc ON cc.tab=c.relname JOIN pg_temp.kq_beta_plan pp ON pp.tab=p.relname
 WHERE f.contype='f' AND c.relnamespace='public'::regnamespace AND p.relnamespace='public'::regnamespace AND c.oid<>p.oid
 ON CONFLICT DO NOTHING;
DO $preflight$
DECLARE foreign_edge record; next_table text; idx integer:=0;
BEGIN
 IF (SELECT count(*) FROM pg_temp.kq_beta_owners) <> @@EXPECTED_OWNERS@@
 OR (SELECT md5(string_agg(user_id::text,',' ORDER BY user_id)) FROM pg_temp.kq_beta_owners) <> @@EXPECTED_DIGEST@@
 OR EXISTS(SELECT 1 FROM pg_temp.kq_beta_owners o LEFT JOIN auth.users u ON o.user_id=u.id WHERE u.id IS NULL)
 THEN RAISE EXCEPTION 'kq_beta_scope_changed'; END IF;
 IF EXISTS (SELECT 1 FROM public.kq_beta_reset_notices WHERE version=@@GENERATION@@) THEN
  RAISE EXCEPTION 'kq_beta_generation_already_applied';
 END IF;
 -- No cascade/update/delete may touch a protected row. Inspect actual FK joins
 -- rather than relying on a table prefix or ON DELETE mode. A linked run
 -- cannot be detached here: the live campaign identity trigger is immutable.
 FOR foreign_edge IN
  SELECT n.nspname AS child_schema,c.relname AS child,p.relname AS parent,
   (SELECT string_agg(format('child.%I=parent.%I',ca.attname,pa.attname),' AND ' ORDER BY k.i)
    FROM unnest(f.conkey,f.confkey) WITH ORDINALITY AS k(c_key,p_key,i)
    JOIN pg_attribute ca ON ca.attrelid=c.oid AND ca.attnum=k.c_key
    JOIN pg_attribute pa ON pa.attrelid=p.oid AND pa.attnum=k.p_key) AS matches
  FROM pg_constraint f JOIN pg_class c ON c.oid=f.conrelid JOIN pg_class p ON p.oid=f.confrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_temp.kq_beta_plan pp ON pp.tab=p.relname
  WHERE f.contype='f' AND p.relnamespace='public'::regnamespace
  AND (n.nspname<>'public' OR c.relname NOT IN (SELECT plan.tab FROM pg_temp.kq_beta_plan plan))
 LOOP
  DECLARE linked boolean;
  BEGIN
   EXECUTE format('SELECT EXISTS(SELECT 1 FROM %I.%I child JOIN public.%I parent ON %s)',
    foreign_edge.child_schema,foreign_edge.child,foreign_edge.parent,foreign_edge.matches) INTO linked;
   IF linked THEN RAISE EXCEPTION 'kq_beta_linked_protected_rows: %.% -> %',foreign_edge.child_schema,foreign_edge.child,foreign_edge.parent; END IF;
  END;
 END LOOP;
 -- Topologically sort real foreign keys and observed trigger dependencies.
 LOOP
  SELECT p.tab INTO next_table FROM pg_temp.kq_beta_plan p WHERE p.step IS NULL
  AND NOT EXISTS(SELECT 1 FROM pg_temp.kq_beta_edges e JOIN pg_temp.kq_beta_plan c ON c.tab=e.child
   WHERE e.parent=p.tab AND c.step IS NULL) ORDER BY p.tab LIMIT 1;
  EXIT WHEN NOT FOUND;
  idx:=idx+1; UPDATE pg_temp.kq_beta_plan p SET step=idx WHERE p.tab=next_table;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_temp.kq_beta_plan WHERE step IS NULL) THEN
  RAISE EXCEPTION 'kq_beta_foreign_key_cycle';
 END IF;
END $preflight$;

CREATE SCHEMA kq_private_beta_conduite_v1 AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA kq_private_beta_conduite_v1 FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE kq_private_beta_conduite_v1.rows(tab text NOT NULL, snapshot jsonb NOT NULL);
CREATE INDEX ON kq_private_beta_conduite_v1.rows(tab);
CREATE TABLE kq_private_beta_conduite_v1.retired(tab text NOT NULL, owner text NOT NULL, request text NOT NULL,
 PRIMARY KEY(tab, owner, request));
CREATE TABLE kq_private_beta_conduite_v1.report(result jsonb NOT NULL);
ALTER TABLE kq_private_beta_conduite_v1.rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE kq_private_beta_conduite_v1.retired ENABLE ROW LEVEL SECURITY;
ALTER TABLE kq_private_beta_conduite_v1.report ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA kq_private_beta_conduite_v1 FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION pg_temp.kq_beta_digest(t text) RETURNS text LANGUAGE plpgsql SET search_path=pg_catalog AS $digest$
DECLARE result text;
BEGIN
 EXECUTE format('SELECT md5(coalesce(string_agg(h, '''' ORDER BY h), '''')) FROM (SELECT md5(to_jsonb(row.*)::text) h FROM public.%I row) q',t) INTO result;
 RETURN result;
END $digest$;
CREATE TEMP TABLE kq_beta_protected ON COMMIT DROP AS
 SELECT t,pg_temp.kq_beta_digest(t) AS digest FROM unnest(@@PROTECTED@@) t;
CREATE TEMP TABLE kq_beta_requests ON COMMIT DROP AS
 SELECT DISTINCT ON (p.tab) p.tab,o.attname AS own,k.attname AS key
 FROM pg_temp.kq_beta_plan p JOIN pg_class c ON c.relname=p.tab AND c.relnamespace='public'::regnamespace
 JOIN pg_attribute o ON o.attrelid=c.oid AND o.attname IN ('user_id','owner_id') AND NOT o.attisdropped
 JOIN pg_attribute k ON k.attrelid=c.oid AND k.attname IN ('request_key','request_id','operation_id') AND NOT k.attisdropped
 ORDER BY p.tab, array_position(ARRAY['request_key','request_id','operation_id']::text[],k.attname::text),o.attname;
DO $archive$
DECLARE t text; src bigint; copied bigint;
BEGIN
 FOREACH t IN ARRAY @@MANAGED@@ LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',t) INTO src;
  EXECUTE format('INSERT INTO kq_private_beta_conduite_v1.rows SELECT %L,to_jsonb(r.*) FROM public.%I r',t,t);
  GET DIAGNOSTICS copied=ROW_COUNT;
  IF src<>copied THEN RAISE EXCEPTION 'kq_beta_archive_drift:%',t; END IF;
 END LOOP;
END $archive$;
INSERT INTO kq_private_beta_conduite_v1.retired
 SELECT r.tab,r.snapshot->>k.own,r.snapshot->>k.key
 FROM kq_private_beta_conduite_v1.rows r JOIN pg_temp.kq_beta_requests k USING(tab)
 WHERE r.snapshot->>k.key IS NOT NULL AND r.snapshot->>k.own IS NOT NULL ON CONFLICT DO NOTHING;

-- Existing authenticators and authentic right receipts are never removed.
-- Old runs remain display-inactive solely so the burn/benefit originals remain
-- verifiable; all playable side tables are removed.
UPDATE public.kq_runs r SET status='abandoned',completed_at=NULL,beta_reset_archived=true
 WHERE r.status::text<>'abandoned' OR NOT r.beta_reset_archived;
DO $clean$
DECLARE p record;
BEGIN
 FOR p IN SELECT * FROM pg_temp.kq_beta_plan ORDER BY step LOOP
  EXECUTE format('DELETE FROM public.%I',p.tab);
 END LOOP;
END $clean$;
INSERT INTO public.kq_equipment_wallets(user_id,cash_cents)
 SELECT user_id,1000000 FROM pg_temp.kq_beta_owners ON CONFLICT(user_id) DO NOTHING;
UPDATE public.kq_equipment_wallets w SET cash_cents=1000000,reputation=0,
 planned_route_code=NULL,planned_equipment_code=NULL,production_units=DEFAULT,equipment_scope_version=DEFAULT,updated_at=now()
 FROM pg_temp.kq_beta_owners s WHERE s.user_id=w.user_id;
-- Use the modern empty plan with the post-harvest flag, not the legacy model;
-- provisioning everyone also makes the initial state equal for inactive users.
INSERT INTO public.kq_warehouse_layouts(user_id, revision, state, migration_credit_cents, legacy_archive)
 SELECT o.user_id,1+coalesce((SELECT max((snapshot->>'revision')::int)
  FROM kq_private_beta_conduite_v1.rows WHERE tab='kq_warehouse_layouts'),0),
 '{"version":1,"floor":{"columns":10,"rows":10},"zones":[],"serviceZones":[],"airPlacements":[],"airService":{},"equipment":[],"preparedAreaM2":0,"postHarvestLayout":1}'::jsonb,0,
 '{"creditCents":0,"productionUnits":1,"equipment":[],"loadouts":[],"upgrades":[],"expansions":[]}'::jsonb
 FROM pg_temp.kq_beta_owners o;
CREATE FUNCTION kq_private_beta_conduite_v1.reject_old_request() RETURNS trigger LANGUAGE plpgsql
 SECURITY DEFINER SET search_path=pg_catalog AS $body$
DECLARE rowdoc jsonb:=to_jsonb(NEW);
BEGIN
 IF EXISTS (SELECT 1 FROM kq_private_beta_conduite_v1.retired WHERE tab=TG_TABLE_NAME AND owner=rowdoc->>TG_ARGV[0] AND request=rowdoc->>TG_ARGV[1]) THEN
  RAISE EXCEPTION 'game_reset_command_expired';
 END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION kq_private_beta_conduite_v1.reject_old_request() FROM PUBLIC, anon, authenticated, service_role;
DO $verify$
DECLARE p record; n bigint;
BEGIN
 FOR p IN SELECT * FROM pg_temp.kq_beta_plan WHERE tab NOT IN ('kq_warehouse_layouts','kq_treasury_accounts','kq_treasury_journal',
  'kq_treasury_balances','kq_treasury_pending','kq_room_life_cursor','kq_light_meter_cursor','kq_stock_quotes') LOOP
  EXECUTE format('SELECT count(*) FROM public.%I',p.tab) INTO n;
  IF n<>0 THEN RAISE EXCEPTION 'kq_beta_progress_recreated: %',p.tab; END IF;
 END LOOP;
 FOR p IN SELECT * FROM pg_temp.kq_beta_protected LOOP
  IF p.digest<>pg_temp.kq_beta_digest(p.t) THEN RAISE EXCEPTION 'kq_beta_protected_changed: %',p.t; END IF;
 END LOOP;
 IF (SELECT count(*) FROM public.kq_equipment_wallets w JOIN pg_temp.kq_beta_owners o USING(user_id)
  WHERE cash_cents=1000000 AND reputation=0 AND planned_route_code IS NULL AND planned_equipment_code IS NULL AND production_units=1)<>@@EXPECTED_OWNERS@@
 OR (SELECT count(*) FROM public.kq_warehouse_layouts WHERE state->'zones'='[]'::jsonb AND state->'postHarvestLayout'='1'::jsonb)<>@@EXPECTED_OWNERS@@
 OR EXISTS(SELECT 1 FROM public.kq_runs WHERE status::text<>'abandoned' OR NOT beta_reset_archived)
 THEN RAISE EXCEPTION 'kq_beta_initial_state_mismatch'; END IF;
 IF has_schema_privilege('authenticated','kq_private_beta_conduite_v1','USAGE') OR has_schema_privilege('service_role','kq_private_beta_conduite_v1','USAGE')
 THEN RAISE EXCEPTION 'kq_beta_archive_exposed'; END IF;
 FOR p IN SELECT * FROM pg_temp.kq_beta_requests q
  WHERE EXISTS (SELECT 1 FROM kq_private_beta_conduite_v1.retired r WHERE r.tab=q.tab) LOOP
  EXECUTE format('CREATE TRIGGER kq_beta_conduite_reject_old_request BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION kq_private_beta_conduite_v1.reject_old_request(%L,%L)',p.tab,p.own,p.key);
 END LOOP;
END $verify$;
INSERT INTO public.kq_beta_reset_notices(user_id,version,reset_at)
 SELECT user_id,@@GENERATION@@,now() FROM pg_temp.kq_beta_owners
 ON CONFLICT(user_id) DO UPDATE SET version=excluded.version,reset_at=excluded.reset_at;
INSERT INTO kq_private_beta_conduite_v1.report SELECT jsonb_build_object(
 'generation',@@GENERATION@@,'players',@@EXPECTED_OWNERS@@,'cashCents',1000000,
 'rowsArchived',(SELECT count(*) FROM kq_private_beta_conduite_v1.rows),
 'commandsRetired',(SELECT count(*) FROM kq_private_beta_conduite_v1.retired),
 'notices',(SELECT count(*) FROM public.kq_beta_reset_notices WHERE version=@@GENERATION@@));
SELECT result FROM kq_private_beta_conduite_v1.report;
@@END_TRANSACTION@@;
