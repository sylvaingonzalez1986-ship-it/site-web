import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { inventory, preflightSql, resetSql } from "./prepare-kq-beta-reset-conduite.mjs";

const db = new PGlite();
const owners = Array.from({length:3},(_,n)=>`00000000-0000-4000-8000-00000000000${n+1}`);
const other = "00000000-0000-4000-8000-000000000011";
const run = "10000000-0000-4000-8000-000000000001";
const request = "20000000-0000-4000-8000-000000000001";
const digest = createHash("md5").update(owners.join(",")).digest("hex");
const options = {owners:owners.length,digest,windowClosed:true};
const args = sql => db.query(sql).then(result=>result.rows);
const create = inventory.classifications;
const existing = new Set(["arena_chanvrier_profiles","kq_school_tournament_players","kq_equipment_wallets","kq_warehouse_layouts","kq_runs","kq_card_burn_receipts","kq_warehouse_receipts","kq_root_n_deliveries","kq_competition_attempts","kq_beta_reset_notices","kq_player_equipment","kq_equipment_loadouts"]);
try {
  assert.throws(()=>resetSql({...options,commit:true,windowClosed:false}),/maintenance/);
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
   CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);
   CREATE TABLE arena_chanvrier_profiles(user_id uuid PRIMARY KEY);
   CREATE TABLE kq_school_tournament_players(user_id uuid PRIMARY KEY);
   CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents bigint NOT NULL DEFAULT 1000000,
    reputation int NOT NULL DEFAULT 0,planned_route_code text,planned_equipment_code text,
    production_units int NOT NULL DEFAULT 1,equipment_scope_version int NOT NULL DEFAULT 3,updated_at timestamptz NOT NULL DEFAULT now());
   CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,revision int NOT NULL,state jsonb NOT NULL,
     migration_credit_cents bigint NOT NULL,legacy_archive jsonb NOT NULL);
   CREATE TABLE kq_runs(id uuid PRIMARY KEY,user_id uuid NOT NULL,campaign_id uuid,
     status text NOT NULL,completed_at timestamptz,state jsonb NOT NULL DEFAULT '{"original":true}'::jsonb);
   CREATE TABLE kq_competition_attempts(id uuid PRIMARY KEY,owner_id uuid NOT NULL);
   CREATE TABLE kq_card_burn_receipts(id uuid PRIMARY KEY,run_id uuid REFERENCES kq_runs(id) ON DELETE RESTRICT);
   CREATE TABLE kq_root_n_deliveries(run_id uuid REFERENCES kq_runs(id) ON DELETE CASCADE);
   CREATE TABLE kq_warehouse_receipts(user_id uuid NOT NULL,request_key uuid NOT NULL, PRIMARY KEY(user_id,request_key));
   CREATE TABLE kq_player_equipment(user_id uuid,tent_number int,equipment_code text,purchase_price_cents bigint,
    PRIMARY KEY(user_id,tent_number,equipment_code));
   CREATE TABLE kq_equipment_loadouts(user_id uuid,tent_number int,slot text,equipment_code text,
    PRIMARY KEY(user_id,tent_number,slot),
    FOREIGN KEY(user_id,tent_number,equipment_code) REFERENCES kq_player_equipment(user_id,tent_number,equipment_code));
   CREATE FUNCTION kq_is_shared_processing_equipment(text) RETURNS bool LANGUAGE sql AS 'SELECT false';
   CREATE FUNCTION kq_migrate_building_services(uuid) RETURNS void LANGUAGE sql AS 'SELECT';
  `);
  const migration = async file => readFile(new URL("../supabase/migrations/"+file,import.meta.url),"utf8");
  const foundation = await migration("20261001000200_kq_tent_equipment_and_shared_workshop.sql");
  const bootstrap = foundation.match(/CREATE OR REPLACE FUNCTION public\.rpc_kq_ensure_equipment_profile\([\s\S]*?END \$\$;/)?.[0]
   ?.replace("BEGIN\n", "BEGIN\n IF pg_trigger_depth()=0 THEN PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::TEXT,0)); END IF;\n")
   ?.replace(" RETURN jsonb_build_object('ready',true);"," PERFORM public.kq_migrate_building_services(p_user_id); RETURN jsonb_build_object('ready',true);");
  assert.ok(bootstrap);
  const legacyGuard = (await migration("20261012000400_kq_warehouse_legacy_workshop.sql")).match(/CREATE OR REPLACE FUNCTION public\.kq_warehouse_guard_legacy_equipment\([\s\S]*?END \$\$;/)?.[0];
  assert.ok(legacyGuard);
  await db.exec(bootstrap+"\n"+legacyGuard+`\n
   CREATE TRIGGER legacy_guard BEFORE INSERT OR UPDATE ON kq_player_equipment FOR EACH ROW EXECUTE FUNCTION kq_warehouse_guard_legacy_equipment();
   REVOKE ALL ON FUNCTION rpc_kq_ensure_equipment_profile(uuid) FROM PUBLIC,anon,authenticated;
   GRANT EXECUTE ON FUNCTION rpc_kq_ensure_equipment_profile(uuid) TO service_role;
  `);
  await db.exec(await migration("20261218115000_kq_beta_reset_notices.sql"));
  await db.exec(await migration("20261218195500_kq_beta_archived_runs.sql"));
  for (const t of Object.values(create).flat()) if(!existing.has(t)) {
    await db.exec(`CREATE TABLE public.${t}(id uuid DEFAULT gen_random_uuid() PRIMARY KEY, arbitrary text)`);
  }
  await db.exec("ALTER TABLE kq_runs ADD FOREIGN KEY (campaign_id) REFERENCES kq_culture_campaigns(id) ON DELETE RESTRICT");
  await db.exec("ALTER TABLE kq_living_bed_requirements ADD COLUMN layout uuid REFERENCES kq_warehouse_layouts(user_id) ON DELETE CASCADE");
  for (const owner of [...owners,other]) await db.query("INSERT INTO auth.users VALUES($1)",[owner]);
  await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents,reputation) VALUES($1,14500,2),($2,28830,3)",owners.slice(0,2));
  await db.query("INSERT INTO arena_chanvrier_profiles VALUES($1)",[owners[2]]);
  await db.query("INSERT INTO kq_warehouse_layouts VALUES($1,8,'{\"zones\":[\"old\"]}',399,'{}')",[owners[0]]);
  await db.query("INSERT INTO kq_living_bed_requirements(layout) VALUES($1)",[owners[0]]);
  const campaign = (await args("INSERT INTO kq_culture_campaigns DEFAULT VALUES RETURNING id"))[0].id;
  await db.query("INSERT INTO kq_runs(id,user_id,campaign_id,status) VALUES($1,$2,$3,'active')",[run,owners[0],campaign]);
  await db.query("INSERT INTO kq_root_n_deliveries VALUES($1)",[run]);
  await db.query("INSERT INTO kq_card_burn_receipts VALUES(gen_random_uuid(),$1)",[run]);
  await db.query("INSERT INTO kq_warehouse_receipts VALUES($1,$2)",[owners[0],request]);
  await db.query("INSERT INTO kq_beta_reset_notices(user_id,version) VALUES($1,'beta-previous')",[owners[0]]);
  await db.exec("INSERT INTO contest_reviews(arbitrary) VALUES('notebook'); INSERT INTO orders(arbitrary) VALUES('real purchase'); INSERT INTO kq_pending_market_orders(arbitrary) VALUES('job')");
  assert.equal((await db.exec(preflightSql()))[1].rows[0].owner_digest,digest);
  await assert.rejects(db.query("SELECT rpc_kq_ensure_equipment_profile($1)",[owners[0]]),/warehouse_legacy_equipment_archived/);
  await assert.rejects(db.exec(resetSql(options)),/kq_beta_equipment_hotfix_required/);
  await db.exec("ROLLBACK");
  await db.exec(await migration("20261218191043_kq_skip_legacy_starter_for_initialized_warehouse.sql"));
  await assert.rejects(db.exec(resetSql(options)),/kq_beta_linked_protected_rows: public.kq_runs -> kq_culture_campaigns/);
  await db.exec("ROLLBACK");
  // Select a non-campaign run for the next fixture. The real campaign
  // identity is immutable, hence the guard above; no change in a live DB.
  await db.query("UPDATE kq_runs SET campaign_id=NULL WHERE id=$1",[run]);

  await db.exec("CREATE TABLE kq_new_unclassified(id int)");
  await assert.rejects(db.exec(resetSql(options)),/kq_beta_unclassified_tables/);
  await db.exec("ROLLBACK; DROP TABLE kq_new_unclassified");

  await db.exec("ALTER TABLE contest_reviews ADD COLUMN guarded uuid REFERENCES kq_pending_market_orders(id) ON DELETE CASCADE; UPDATE contest_reviews SET guarded = (SELECT id FROM kq_pending_market_orders LIMIT 1)");
  await assert.rejects(db.exec(resetSql(options)),/kq_beta_linked_protected_rows/);
  await db.exec("ROLLBACK; ALTER TABLE contest_reviews DROP COLUMN guarded");
  const dry = await db.exec(resetSql(options));
  assert.equal(dry.at(-2).rows[0].result.notices,3);
  assert.equal((await args("SELECT cash_cents FROM kq_equipment_wallets ORDER BY user_id"))[0].cash_cents,14500);
  assert.equal((await args("SELECT version FROM kq_beta_reset_notices"))[0].version,"beta-previous");

  const committed = await db.exec(resetSql({...options,commit:true}));
  assert.equal(committed.at(-2).rows[0].result.players,3);
  assert.equal(committed.at(-2).rows[0].result.cashCents,1000000);
  assert.deepEqual((await args("SELECT version FROM kq_beta_reset_notices ORDER BY user_id")).map(r=>r.version),Array(3).fill(inventory.generation));
  assert.deepEqual((await args("SELECT cash_cents FROM kq_equipment_wallets ORDER BY user_id")).map(r=>r.cash_cents),Array(3).fill(1000000));
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_root_n_deliveries"))[0].n,0);
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_pending_market_orders"))[0].n,0);
  assert.deepEqual((await args("SELECT status,beta_reset_archived,state FROM kq_runs"))[0],
   {status:"abandoned",beta_reset_archived:true,state:{original:true}});
  const savedRun=(await args("SELECT snapshot FROM kq_private_beta_conduite_v1.rows WHERE tab='kq_runs'"))[0].snapshot;
  assert.equal(savedRun.status,"active");
  assert.equal(savedRun.beta_reset_archived,false);
  assert.deepEqual(savedRun.state,{original:true});
  assert.equal((await args("SELECT arbitrary FROM contest_reviews"))[0].arbitrary,"notebook");
  assert.equal((await args("SELECT arbitrary FROM orders"))[0].arbitrary,"real purchase");
  assert.equal((await args("SELECT has_schema_privilege('service_role','kq_private_beta_conduite_v1','USAGE') AS visible"))[0].visible,false);
  for(let read=0;read<2;read++) {
    const ready = await db.query("SELECT rpc_kq_ensure_equipment_profile($1) as result",[owners[0]]);
    assert.equal(ready.rows[0].result.ready,true);
  }
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_player_equipment"))[0].n,0);
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_equipment_loadouts"))[0].n,0);
  assert.equal((await args("SELECT cash_cents FROM kq_equipment_wallets ORDER BY user_id"))[0].cash_cents,1000000);
  await db.query("SELECT rpc_kq_ensure_equipment_profile($1)",[other]);
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_player_equipment"))[0].n,3);
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_equipment_loadouts"))[0].n,3);
  await assert.rejects(db.query("INSERT INTO kq_warehouse_receipts VALUES($1,$2)",[owners[0],request]),/game_reset_command_expired/);
  await db.query("UPDATE kq_equipment_wallets SET cash_cents=997000 WHERE user_id=$1",[owners[0]]);
  await db.query("INSERT INTO kq_runs(id,user_id,status) VALUES(gen_random_uuid(),$1,'active')",[owners[0]]);
  await assert.rejects(db.exec(resetSql({...options,commit:true})),/kq_beta_generation_already_applied/);
  await db.exec("ROLLBACK");
  assert.equal((await args("SELECT count(*)::int AS n FROM kq_runs WHERE status='active'"))[0].n,1);
  assert.equal((await args("SELECT cash_cents FROM kq_equipment_wallets ORDER BY user_id"))[0].cash_cents,997000);
  console.log("Bascule : 3 profils fictifs, simulation annulée, garde de schéma/liaison, budget et avis uniques, Carnet/commande préservés, jeu repris après rejeu bloqué.");
} finally {
  await db.close();
}
