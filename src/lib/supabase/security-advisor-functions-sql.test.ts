import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type FunctionSpec = [name: string, args: string[], migration: string, trigger: boolean];

// These are the exact signatures identified by the production advisor, and
// their last body definitions in the committed migration history.
const restricted: FunctionSpec[] = [
  ["arena_snapshot_order_item_product", [], "20260826000100_arena_customer_reward_pool", true],
  ["contest_review_terpene_guesses_guard", [], "20260525000100_contest_concours_only_terpenes_rewards", true],
  ["contest_review_votes_guard", [], "20260606000200_contest_paid_only_vote_guard", true],
  ["lottery_seed_bonus_pool_for_cycle", ["bigint"], "20260302002100_lottery_bonus_cards_foundation", false],
  ["lottery_start_next_cycle", ["boolean"], "20260302002100_lottery_bonus_cards_foundation", false],
  ["rpc_admin_grant_lottery_tickets", ["uuid","integer","text","text"], "20260228000800_lottery_dynamic_rewards", false],
  ["rpc_apply_order_loyalty_bonus", ["text"], "20260228000700_loyalty_bonus_once_per_line", false],
  ["rpc_apply_referral_reward_on_paid_order", ["text","integer","integer"], "20260225000400_referral_program", false],
  ["rpc_begin_webhook_event", ["text","text","text"], "20260811000100_checkout_payment_security_hardening", false],
  ["rpc_bind_referral_code", ["uuid","text"], "20260225000400_referral_program", false],
  ["rpc_burn_lottery_reward_line", ["uuid","uuid"], "20260228000800_lottery_dynamic_rewards", false],
  ["rpc_complete_checkout_attempt", ["uuid","uuid","text","text","text"], "20260811000100_checkout_payment_security_hardening", false],
  ["rpc_complete_webhook_event", ["text","text","text"], "20260811000100_checkout_payment_security_hardening", false],
  ["rpc_consume_lottery_reward_claims_for_order", ["text"], "20260228000800_lottery_dynamic_rewards", false],
  ["rpc_create_order", ["jsonb","jsonb","jsonb"], "20260811000100_checkout_payment_security_hardening", false],
  ["rpc_fail_webhook_event", ["text","text","text","text"], "20260811000100_checkout_payment_security_hardening", false],
  ["rpc_issue_invoice", ["text"], "20260330120000_harden_invoice_rpc_counter_resync", false],
  ["rpc_mint_lottery_tickets", ["uuid","text","numeric","integer"], "20260304143000_loyalty_badge_pack_benefits", false],
  ["rpc_purchase_lottery_packs_with_points", ["uuid","integer","integer","integer"], "20260302001200_loyalty_pack_purchase", false],
  ["rpc_rate_limit_hit", ["text","integer","integer"], "20260219_0005_security_hardening", false],
  ["rpc_release_lottery_reward_claims_for_order", ["text"], "20260228000800_lottery_dynamic_rewards", false],
  ["rpc_reserve_lottery_reward_claim", ["uuid","uuid","text","integer"], "20260228000800_lottery_dynamic_rewards", false],
];
const fixedPaths: FunctionSpec[] = [
  ["arena_customer_reward_rate_from_dice", ["numeric"], "20260826000200_arena_customer_reward_weekly_dice", false],
  ["lottery_build_reward_snapshot", ["uuid"], "20260228000800_lottery_dynamic_rewards", false],
  ["lottery_create_reward_claim", ["uuid","uuid","uuid","uuid"], "20260228000800_lottery_dynamic_rewards", false],
  ["lottery_generate_claim_code", [], "20260228000800_lottery_dynamic_rewards", false],
  ["lottery_get_next_reward_rule", ["uuid","public.lottery_sticker_rarity"], "20260228001000_lottery_multi_lines_rewards", false],
  ["lottery_materialize_reward_line", ["uuid","public.lottery_sticker_rarity"], "20260228001000_lottery_multi_lines_rewards", false],
  ["lottery_release_expired_claim_reservations", ["uuid"], "20260228000800_lottery_dynamic_rewards", false],
  ["lottery_secure_random_int", ["integer"], "20260228000900_lottery_fix_random_bytes_schema", false],
  ["lottery_secure_random_int", ["integer","integer"], "20260302000400_lottery_secure_random_int_range", false],
  ["lottery_touch_updated_at", [], "20260228000800_lottery_dynamic_rewards", true],
  ["touch_lottery_bonus_updated_at", [], "20260302002100_lottery_bonus_cards_foundation", true],
];

const all = [...restricted, ...fixedPaths];
const migration = readFileSync("supabase/migrations/20261231234400_security_rpc_execution_and_search_path.sql", "utf8");
const signature = ([name, args]: FunctionSpec) => `public.${name}(${args.join(",")})`;

function definition([name, , file]: FunctionSpec) {
  const source = readFileSync(`supabase/migrations/${file}.sql`, "utf8");
  const start = source.search(new RegExp(`CREATE(?: OR REPLACE)? FUNCTION public\\.${name}\\(`, "i"));
  const end = source.indexOf("$$;", start);
  if (start < 0 || end < 0) throw new Error(`Missing frozen migration definition for ${name}`);
  return source.slice(start, end + 3);
}
let db: PGlite;
let before: Array<Record<string, unknown>>;
let after: Array<Record<string, unknown>>;
let afterReplay: Array<Record<string, unknown>>;
const customer = "11111111-1111-4111-8111-111111111111";
const voter = "22222222-2222-4222-8222-222222222222";
const definitionId = "33333333-3333-4333-8333-333333333333";
const rule = "44444444-4444-4444-8444-444444444444";

async function catalog() {
  const rows = [];
  for (const spec of all) {
    const { rows: result } = await db.query(`SELECT p.prosrc, p.proconfig, p.prosecdef, p.provolatile, p.proparallel,
      p.proacl::text acl, has_function_privilege('anon',p.oid,'EXECUTE') anon,
      has_function_privilege('authenticated',p.oid,'EXECUTE') authenticated,
      has_function_privilege('service_role',p.oid,'EXECUTE') service,
      has_function_privilege('outside_client',p.oid,'EXECUTE') outside
      FROM pg_proc p WHERE oid=to_regprocedure($1)`, [signature(spec)]);
    expect(result).toHaveLength(1);
    rows.push(result[0]);
  }
  return rows as Array<Record<string, unknown>>;
}
async function asRole<T>(role: string, action: () => Promise<T>) {
  await db.exec(`SET ROLE ${role}`);
  try { return await action(); } finally { await db.exec("RESET ROLE"); }
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  // An isolated PostgreSQL catalog, with minimal fake table shapes. Load the
  // real definitions and defer validation of unused portions of the original
  // application schema; only the selected real bodies below are executed.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE outside_client;
    CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id UUID PRIMARY KEY, email TEXT);
    CREATE TYPE public.lottery_sticker_rarity AS ENUM ('common','silver');
    CREATE TYPE public.contest_entry_track AS ENUM('concours','degustation');
    CREATE TABLE public.lottery_draw_cycles(id BIGINT);
    CREATE TABLE public.lottery_reward_definitions(id UUID PRIMARY KEY, title TEXT, description TEXT, level INT, kind TEXT, image_url TEXT,
      discount_percent INT, gift_weight_grams INT, gift_product_sku TEXT, gift_label TEXT, custom_payload JSONB, deleted_at TIMESTAMPTZ,
      is_active BOOLEAN, replacement_reward_definition_id UUID);
    CREATE TABLE public.lottery_reward_claims(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID,reward_line_id UUID,source_ticket_id UUID,
      reward_definition_id UUID,reward_snapshot JSONB,status TEXT, generated_code TEXT, discount_percent INT,gift_weight_grams INT,gift_product_sku TEXT,gift_label TEXT,
      reserved_order_id TEXT, reserved_at TIMESTAMPTZ, reserved_until TIMESTAMPTZ, used_at TIMESTAMPTZ);
    CREATE TABLE public.lottery_reward_rules(id UUID PRIMARY KEY,sticker_rarity public.lottery_sticker_rarity,is_active BOOLEAN,priority INT,
      created_at TIMESTAMPTZ,stickers_required INT,reward_definition_id UUID);
    CREATE TABLE public.lottery_reward_lines(id UUID PRIMARY KEY DEFAULT gen_random_uuid(),user_id UUID,sticker_rarity public.lottery_sticker_rarity,
      stickers_required INT,reward_rule_id UUID,reward_definition_id UUID,reward_snapshot JSONB,status TEXT,freeze_reason TEXT,
      claim_id UUID,claimed_at TIMESTAMPTZ);
    CREATE TABLE public.lottery_game_config(id INT PRIMARY KEY,stickers_per_line INT);
    CREATE TABLE public.lottery_stickers(id UUID DEFAULT gen_random_uuid(),user_id UUID,rarity public.lottery_sticker_rarity,consumed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now(),reward_line_id UUID);
    CREATE TABLE public.lottery_audit_log(event_type TEXT,user_id UUID,ticket_id UUID,reward_line_id UUID,reward_claim_id UUID,details JSONB);
    CREATE TABLE public.security_rate_limits(key TEXT PRIMARY KEY,window_started_at TIMESTAMPTZ,hits INT,updated_at TIMESTAMPTZ);
    CREATE TABLE public.webhook_events(id INT GENERATED ALWAYS AS IDENTITY,provider TEXT,event_type TEXT,external_id TEXT,status TEXT,
      attempts INT,last_error TEXT,updated_at TIMESTAMPTZ,completed_at TIMESTAMPTZ);
    CREATE TABLE public.products(id TEXT PRIMARY KEY,category TEXT,weight_grams NUMERIC);
    CREATE TABLE public.order_items(product_id TEXT,product_category TEXT,unit_weight_grams NUMERIC);
    CREATE TABLE public.contest_entries(id INT PRIMARY KEY,track public.contest_entry_track);
    CREATE TABLE public.contest_reviews(id INT PRIMARY KEY,entry_id INT,customer_id UUID,status TEXT);
    CREATE TABLE public.contest_review_terpene_guesses(review_id INT);
    CREATE TABLE public.contest_review_votes(review_id INT,voter_customer_id UUID,updated_at TIMESTAMPTZ);
    CREATE TABLE public.orders(customer_id UUID,customer_email TEXT,payment_state TEXT,status TEXT);
    CREATE TABLE public.touch_lottery_fixture(updated_at TIMESTAMPTZ);
    CREATE TABLE public.touch_bonus_fixture(updated_at TIMESTAMPTZ);
    INSERT INTO public.lottery_reward_definitions VALUES ('${definitionId}', 'Fictif', 'Test', 1, 'discount_percent', '', 10, NULL,NULL,NULL,'{}',NULL,TRUE,NULL);
    INSERT INTO public.lottery_game_config VALUES (1,1);
    INSERT INTO public.lottery_reward_rules VALUES ('${rule}','common',TRUE,1,now(),1,'${definitionId}');
    INSERT INTO public.lottery_stickers(user_id,rarity) VALUES ('${customer}','common');
    INSERT INTO public.products VALUES ('item','fleurs',3);
    INSERT INTO public.contest_entries VALUES (1,'concours'),(2,'degustation');
    INSERT INTO public.contest_reviews VALUES (1,1,'${customer}','approved'),(2,2,'${customer}','approved');
    INSERT INTO auth.users VALUES ('${voter}','fixture@example.invalid');
    INSERT INTO public.orders VALUES ('${voter}',NULL,'paid','paid');
    INSERT INTO public.webhook_events(provider,event_type,external_id,status,attempts,updated_at)
      VALUES ('fixture','payment','event-1','processing',1,now());
    INSERT INTO public.touch_lottery_fixture VALUES ('2000-01-01');
    INSERT INTO public.touch_bonus_fixture VALUES ('2000-01-01');
    SET check_function_bodies=off;
  `);
  for (const spec of all) await db.exec(definition(spec));
  await db.exec("SET check_function_bodies=on;");
  // Reproduce the advisor's effective rights before the proposed migration.
  for (const spec of restricted) {
    await db.exec(`GRANT EXECUTE ON FUNCTION ${signature(spec)} TO PUBLIC, anon, authenticated, service_role`);
  }
  await db.exec(`
    CREATE TRIGGER order_snapshot BEFORE INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.arena_snapshot_order_item_product();
    CREATE TRIGGER guard_terpene BEFORE INSERT ON public.contest_review_terpene_guesses FOR EACH ROW EXECUTE FUNCTION public.contest_review_terpene_guesses_guard();
    CREATE TRIGGER guard_vote BEFORE INSERT ON public.contest_review_votes FOR EACH ROW EXECUTE FUNCTION public.contest_review_votes_guard();
    CREATE TRIGGER touch_lottery BEFORE UPDATE ON public.touch_lottery_fixture FOR EACH ROW EXECUTE FUNCTION public.lottery_touch_updated_at();
    CREATE TRIGGER touch_bonus BEFORE UPDATE ON public.touch_bonus_fixture FOR EACH ROW EXECUTE FUNCTION public.touch_lottery_bonus_updated_at();
    GRANT SELECT, INSERT ON public.order_items, public.contest_review_terpene_guesses, public.contest_review_votes TO authenticated;
    GRANT SELECT, UPDATE, INSERT ON public.lottery_reward_definitions, public.lottery_game_config,
       public.lottery_reward_rules, public.lottery_stickers, public.lottery_reward_lines,
       public.lottery_reward_claims, public.lottery_audit_log, public.touch_lottery_fixture, public.touch_bonus_fixture TO service_role;
    GRANT USAGE ON SCHEMA public, extensions TO service_role;
  `);
  before = await catalog();
  await db.exec(migration);
  after = await catalog();
  await db.exec(migration);
  afterReplay = await catalog();
}, 30_000);
afterAll(async () => { await db?.close(); });

describe("Security Advisor function permissions in isolated PostgreSQL", () => {
  it("revokes precisely the 22 identified grants, fixes the 11 paths, and is replayable without changing bodies, modes, or helper ACLs", async () => {
    for (const row of before.slice(0, restricted.length)) {
      expect(row).toMatchObject({ anon: true, authenticated: true, service: true, outside: true, prosecdef: true });
    }
    for (let i = 0; i < restricted.length; i++) {
      expect(after[i]).toMatchObject({ anon: false, authenticated: false, service: true, outside: false, proconfig: before[i].proconfig });
    }
    for (let i = restricted.length; i < all.length; i++) {
      expect(after[i]).toMatchObject({ proconfig: ["search_path=pg_catalog, pg_temp"], acl: before[i].acl });
    }
    for (let i = 0; i < all.length; i++) {
      const row = before[i];
      expect(after[i]).toMatchObject({ prosrc: row.prosrc, prosecdef: row.prosecdef, provolatile: row.provolatile, proparallel: row.proparallel });
    }
    expect(afterReplay).toEqual(after);
  }, 30_000);

  it.each(["anon","authenticated","outside_client"])("denies direct invocation of all 19 non-trigger RPCs to %s", async (role) => {
    await asRole(role, async () => {
      for (const [name,args,,trigger] of restricted) {
        if (trigger) continue;
        const statement = `SELECT public.${name}(${args.map(type => `NULL::${type}`).join(",")})`;
        await expect(db.query(statement)).rejects.toMatchObject({ code: "42501" });
      }
    });
  }, 30_000);

  it("allows the server client rate limiter and webhook completion but does not permit a duplicate webhook completion", async () => {
    await asRole("service_role", async () => {
      expect((await db.query("SELECT allowed,remaining FROM public.rpc_rate_limit_hit('local-fixture',60,1)")).rows).toEqual([{allowed:true,remaining:0}]);
      expect((await db.query("SELECT allowed,remaining FROM public.rpc_rate_limit_hit('local-fixture',60,1)")).rows).toEqual([{allowed:false,remaining:0}]);
      expect((await db.query("SELECT public.rpc_complete_webhook_event('fixture','payment','event-1') AS result")).rows).toEqual([{result:true}]);
      expect((await db.query("SELECT public.rpc_complete_webhook_event('fixture','payment','event-1') AS result")).rows).toEqual([{result:null}]);
    });
  });

  it("preserves all three existing trigger functions for an application role after direct grants are revoked", async () => {
    await asRole("authenticated", async () => {
      expect((await db.query("INSERT INTO public.order_items(product_id) VALUES('item') RETURNING product_category,unit_weight_grams::text")).rows)
        .toEqual([{product_category:"fleurs",unit_weight_grams:"3"}]);
      await db.exec(`INSERT INTO public.contest_review_terpene_guesses VALUES (1);
        INSERT INTO public.contest_review_votes(review_id,voter_customer_id) VALUES (1,'${voter}');`);
      await expect(db.query("INSERT INTO public.contest_review_terpene_guesses VALUES (2)")).rejects.toThrow("contest_terpene_guess_requires_concours_entry");
      await expect(db.query(`INSERT INTO public.contest_review_votes(review_id,voter_customer_id) VALUES (1,'${customer}')`)).rejects.toThrow("contest_review_vote_own_review");
    });
  });

  it("executes all 11 fixed-path bodies, including qualified pgcrypto and both overloads, with real fictitious reward data", async () => {
    await asRole("service_role", async () => {
      await db.exec("CREATE TEMP TABLE lottery_reward_definitions(id UUID); SET search_path = pg_temp, public, pg_catalog;");
      const [{draw}] = (await db.query<{draw:number}>("SELECT public.lottery_secure_random_int(10) AS draw")).rows;
      expect(draw).toBeGreaterThanOrEqual(1); expect(draw).toBeLessThanOrEqual(10);
      const [{draw:range}] = (await db.query<{draw:number}>("SELECT public.lottery_secure_random_int(20,25) AS draw")).rows;
      expect(range).toBeGreaterThanOrEqual(20); expect(range).toBeLessThanOrEqual(25);
      expect((await db.query("SELECT public.arena_customer_reward_rate_from_dice(3.5) AS rate")).rows).toEqual([{rate:700}]);
      expect((await db.query(`SELECT public.lottery_build_reward_snapshot('${definitionId}')->>'title' AS title`)).rows).toEqual([{title:"Fictif"}]);
      expect((await db.query(`SELECT (public.lottery_get_next_reward_rule('${customer}','common')).id AS id`)).rows).toEqual([{id:rule}]);
      const [{reward_line_id}] = (await db.query<{reward_line_id:string}>(`SELECT * FROM public.lottery_materialize_reward_line('${customer}','common')`)).rows;
      expect(reward_line_id).toMatch(/^[a-f0-9-]{36}$/);
      const [{id}] = (await db.query<{id:string}>(`SELECT public.lottery_create_reward_claim('${customer}','${definitionId}',$1::uuid) AS id`,[reward_line_id])).rows;
      expect(id).toMatch(/^[a-f0-9-]{36}$/);
      const [{generated_code}] = (await db.query<{generated_code:string}>("SELECT generated_code FROM public.lottery_reward_claims WHERE id=$1",[id])).rows;
      expect(generated_code).toMatch(/^LOT-[0-9A-F]{12}$/);
      await db.query("UPDATE public.lottery_reward_claims SET status='reserved',reserved_until=now()-interval '1 minute' WHERE id=$1",[id]);
      expect((await db.query(`SELECT public.lottery_release_expired_claim_reservations('${customer}') AS count`)).rows).toEqual([{count:1}]);
      expect((await db.query("SELECT status FROM public.lottery_reward_claims WHERE id=$1",[id])).rows).toEqual([{status:"available"}]);
      expect((await db.query("UPDATE public.touch_lottery_fixture SET updated_at='2000-01-01' RETURNING updated_at>'2000-01-01' AS touched")).rows).toEqual([{touched:true}]);
      expect((await db.query("UPDATE public.touch_bonus_fixture SET updated_at='2000-01-01' RETURNING updated_at>'2000-01-01' AS touched")).rows).toEqual([{touched:true}]);
    });
  });
});
