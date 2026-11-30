import { installMonthlyDrawFixture } from "./lib/monthly-draw-fixture.mjs";
// Isolated PostgreSQL checks; optionally pass an installed PGlite dist/index.js.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])).href : "@electric-sql/pglite");
const db = new PGlite();
const checks = [];
const ids = {};
const query = (sql, args = []) => db.query(sql, args);
const exec = (sql) => db.exec(sql);
const scalar = async (sql, args = []) => Object.values((await query(sql, args)).rows[0])[0];
const read = (file) => readFile(path.resolve(file), "utf8");
const check = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
const reject = async (name, operation, pattern) => { await assert.rejects(operation, pattern, name); checks.push(name); };
const get = (name = null) => scalar("SELECT rpc_get_monthly_review_draw($1)", [ids[name] ?? name]);
const settle = () => scalar("SELECT rpc_settle_monthly_review_draws()");
const testClock = (iso) => exec(`CREATE OR REPLACE FUNCTION public.test_monthly_draw_now() RETURNS TIMESTAMPTZ
  LANGUAGE sql STABLE AS $$ SELECT '${iso}'::TIMESTAMPTZ; $$;`);
const candidateRows = async (from, to, name = null) => (await query(
  "SELECT * FROM monthly_review_draw_candidates($1,$2,$3) ORDER BY customer_id", [from, to, ids[name] ?? name])).rows;
const candidateNames = async (from, to) => (await candidateRows(from, to)).map((row) =>
  Object.keys(ids).find((name) => ids[name] === row.customer_id)).sort();
const addUser = async (name, options = {}) => {
  ids[name] = `00000000-0000-4000-8000-${String(Object.keys(ids).length + 1).padStart(12, "0")}`;
  await query("INSERT INTO auth.users(id,email,email_confirmed_at,deleted_at) VALUES($1,$2,$3,$4)",
    [ids[name], options.email ?? `${name}@example.test`, options.verified === false ? null : new Date(), options.deletedAt ?? null]);
};
const order = async (id, name, product = "flower-a", options = {}) => {
  await query(`INSERT INTO orders(id,customer_id,customer_email,payment_state,status,created_at,paid_at,archived_at,payment_review_required)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [id, options.guest ? null : ids[name] ?? null,
    options.email ?? `${name}@example.test`, options.state ?? "paid", options.status ?? "paid",
    options.createdAt ?? "2000-01-01T00:00:00Z", options.paidAt ?? "2000-01-02T00:00:00Z",
    options.archivedAt ?? null, options.review ?? false]);
  await query("INSERT INTO order_items(order_id,product_id,quantity) VALUES($1,$2,$3)", [id, product, options.quantity ?? 1]);
};
const review = async (name, createdAt, options = {}) => {
  const id = crypto.randomUUID();
  await query("INSERT INTO contest_reviews(id,entry_id,customer_id,status,created_at,reviewed_at) VALUES($1,$2,$3,$4,$5,$6)",
    [id, options.entry ?? "entry-a", ids[name], options.status ?? "approved", createdAt, options.reviewedAt ?? createdAt]);
  await query("INSERT INTO contest_review_scores(review_id,score) VALUES($1,$2)", [id, options.score ?? 8]);
  return id;
};
const publicRows = async () => {
  const result = {};
  for (const { tablename } of (await query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows) {
    assert.match(tablename, /^[a-z_]+$/);
    result[tablename] = (await query(`SELECT to_jsonb(row) AS row FROM public."${tablename}" row ORDER BY to_jsonb(row)::text`)).rows;
  }
  return result;
};
const clearActivity = () => exec("DELETE FROM contest_review_scores; DELETE FROM contest_reviews; DELETE FROM order_items; DELETE FROM orders;");

try {
  await installMonthlyDrawFixture(exec);

  await testClock("2026-11-30T12:00:00Z");
  const dates = (await query(`SELECT
    to_char(date_trunc('month',test_monthly_draw_now() AT TIME ZONE 'Europe/Paris'),'YYYY-MM-DD') AS current_month,
    to_char(date_trunc('month',test_monthly_draw_now() AT TIME ZONE 'Europe/Paris') + interval '1 month','YYYY-MM-DD') AS next_month,
    to_char(date_trunc('month',test_monthly_draw_now() AT TIME ZONE 'Europe/Paris') - interval '1 month','YYYY-MM-DD') AS previous_month,
    to_char(date_trunc('month',test_monthly_draw_now() AT TIME ZONE 'Europe/Paris') - interval '2 months','YYYY-MM-DD') AS two_months_ago`)).rows[0];
  for (const name of ["alice", "bob", "pending", "rejected", "wrong-product", "oil", "cancelled", "refunded", "archived", "payment-review",
    "after-cutoff", "late-approval", "before-month", "at-end", "just-before-end", "deleted", "direct-other-owner", "missing-purchase"])
    await addUser(name, name === "deleted" ? { deletedAt: new Date() } : {});
  await addUser("guest");
  await addUser("unverified", { verified: false });
  await addUser("ambiguous-one", { email: "duplicate@example.test" });
  await addUser("ambiguous-two", { email: " DUPLICATE@example.test " });
  await order("historical-purchase", "alice");
  await review("alice", `${dates.previous_month}T12:00:00Z`);
  const beforeMigration = await publicRows();
  await exec((await read("supabase/migrations/20261025000300_monthly_review_draw.sql"))
    .replaceAll("now()", "public.test_monthly_draw_now()"));
  const afterMigration = await publicRows();
  delete afterMigration.monthly_review_draw_settings;
  delete afterMigration.monthly_review_draws;
  check("activation preserves existing purchases, reviews and claims", afterMigration, beforeMigration);
  check("first drawing is the next first of the month in Paris", await scalar("SELECT to_char(first_draw_date,'YYYY-MM-DD') FROM monthly_review_draw_settings"), dates.next_month);
  check("activation never draws historical months or a future month", await settle(), { settledDraws: 0, awardedPrizes: 0, emptyDraws: 0, hasMore: false });
  check("activation creates no historical prize", await scalar("SELECT count(*)::INTEGER FROM lottery_reward_claims"), 0);
  check("next date is stable across repeated reads", [(await get()).nextDrawDate, (await get()).nextDrawDate], [dates.next_month, dates.next_month]);
  await query("UPDATE monthly_review_draw_settings SET first_draw_date=$1", [dates.current_month]);
  check("a due draw remains visible before the scheduler settles it", (await get()).nextDrawDate, dates.current_month);
  check("reading a due draw never creates its result", await scalar("SELECT count(*)::INTEGER FROM monthly_review_draws"), 0);
  await query("UPDATE monthly_review_draw_settings SET first_draw_date=$1", [dates.next_month]);
  await clearActivity();

  // A complete eligibility matrix, independent of who RNG chooses afterwards.
  const from = "2025-03-01", to = "2025-04-01", middle = "2025-03-15T12:00:00Z";
  for (const name of ["alice", "bob", "pending", "rejected", "oil", "cancelled", "refunded", "archived", "payment-review", "after-cutoff",
    "late-approval", "before-month", "at-end", "just-before-end", "deleted", "guest", "unverified", "ambiguous-one", "ambiguous-two", "direct-other-owner"]) {
    const options = {
      cancelled: { status: "cancelled" }, refunded: { state: "refunded" }, archived: { archivedAt: middle }, "payment-review": { review: true },
      "after-cutoff": { paidAt: "2025-03-31T22:00:00Z" }, guest: { guest: true, email: " GUEST@EXAMPLE.TEST " },
      unverified: { guest: true }, "ambiguous-one": { guest: true, email: "duplicate@example.test" },
      "ambiguous-two": { guest: true, email: "duplicate@example.test" }, "direct-other-owner": { email: "bob@example.test" },
    }[name] ?? {};
    await order(`purchase-${name}`, name, name === "oil" ? "oil" : name === "guest" ? "flower-a::10g" : "flower-a", options);
  }
  await order("alice-second-product", "alice", "flower-b::5g");
  await order("alice-repeat-product", "alice", "flower-a::10g");
  await order("wrong-product-purchase", "wrong-product", "flower-b");
  const aliceFirst = await review("alice", "2025-02-28T23:00:00Z");
  const aliceSecond = await review("alice", middle, { entry: "entry-b" });
  await review("bob", middle, { score: 1 });
  for (const name of ["pending", "rejected", "wrong-product", "oil", "cancelled", "refunded", "archived", "payment-review", "after-cutoff",
    "late-approval", "before-month", "at-end", "just-before-end", "deleted", "guest", "unverified", "ambiguous-one", "ambiguous-two", "missing-purchase"]) {
    const options = { pending: { status: "pending" }, rejected: { status: "rejected" }, oil: { entry: "entry-oil" },
      "late-approval": { reviewedAt: "2025-03-31T22:00:00Z" } }[name] ?? {};
    const createdAt = { "before-month": "2025-02-28T22:59:59.999Z", "at-end": "2025-03-31T22:00:00Z",
      "just-before-end": "2025-03-31T21:59:59.999Z" }[name] ?? middle;
    await review(name, createdAt, options);
  }
  check("all past approved reviews of purchased flowers qualify before the cutoff", await candidateNames(from, to), ["alice", "before-month", "bob", "guest", "just-before-end"]);
  const aliceCandidate = (await candidateRows(from, to, "alice"))[0];
  check("multiple reviews and purchases give one participant with two distinct reviews",
    [aliceCandidate.approved_review_count, [...aliceCandidate.review_ids].sort(), (await candidateRows(from, to, "alice")).length],
    [2, [aliceFirst, aliceSecond].sort(), 1]);
  check("a negative one-out-of-ten score qualifies equally", (await candidateRows(from, to, "bob")).length, 1);
  check("verified normalized guest identity and product variant qualify", (await candidateRows(from, to, "guest")).length, 1);
  check("guest purchase cannot be claimed by an unverified email", (await candidateRows(from, to, "unverified")).length, 0);
  check("duplicate verified normalized emails do not establish a guest owner", (await candidateRows(from, to, "ambiguous-one")).length, 0);
  await query("UPDATE orders SET customer_id=$1 WHERE id='purchase-bob'", [ids["direct-other-owner"]]);
  check("a different explicit owner cannot be overridden by matching email", (await candidateRows(from, to, "bob")).length, 0);
  await query("UPDATE orders SET customer_id=$1 WHERE id='purchase-bob'", [ids.bob]);
  await query("UPDATE orders SET created_at=$1 WHERE id='purchase-bob'", ["2025-03-31T22:00:00Z"]);
  check("an order created at the draw cutoff is too late", (await candidateRows(from, to, "bob")).length, 0);
  await query("UPDATE orders SET created_at='2000-01-01',paid_at='2099-01-01' WHERE id='purchase-bob'");
  check("a future payment is never purchase evidence", (await candidateRows(from, to, "bob")).length, 0);

  // October crosses daylight-saving fall-back; March above crosses spring-forward.
  await clearActivity();
  for (const name of ["alice", "bob", "before-month", "at-end"]) await order(`dst-${name}`, name);
  await review("alice", "2025-09-30T22:00:00Z");
  await review("bob", "2025-10-31T22:59:59.999Z");
  await review("before-month", "2025-09-30T21:59:59.999Z");
  await review("at-end", "2025-10-31T23:00:00Z");
  check("Paris autumn cutoff includes late October and older reviews", await candidateNames("2025-10-01", "2025-11-01"), ["alice", "before-month", "bob"]);
  check("a historical review remains eligible in later monthly drawings", (await candidateRows("2025-11-01", "2025-12-01", "alice")).length, 1);
  await clearActivity();

  // Move only the isolated activation fixture into the past; production exposes
  // no clock/date override. The first due month predates any reviews; the next
  // two include the same historical reviewers without requiring another review.
  await query("UPDATE monthly_review_draw_settings SET first_draw_date=$1", [dates.two_months_ago]);
  check("status shows the earliest missed scheduled draw", (await get()).nextDrawDate, dates.two_months_ago);
  await order("draw-alice", "alice");
  await order("draw-alice-b", "alice", "flower-b");
  await order("draw-bob", "bob");
  await review("alice", `${dates.two_months_ago}T12:00:00Z`);
  await review("alice", `${dates.two_months_ago}T12:00:00Z`, { entry: "entry-b" });
  await review("bob", `${dates.two_months_ago}T12:00:00Z`, { score: 1 });
  await exec(`CREATE FUNCTION test_reject_claim() RETURNS TRIGGER LANGUAGE plpgsql AS $$ BEGIN
      RAISE EXCEPTION 'simulated_claim_failure'; END $$;
    CREATE TRIGGER test_reject_claim BEFORE INSERT ON lottery_reward_claims FOR EACH ROW EXECUTE FUNCTION test_reject_claim();`);
  const beforeFailure = await publicRows();
  await reject("claim failure fails the whole settlement", settle, /simulated_claim_failure/);
  check("failed claim rolls back drawing, receipt and all side effects", await publicRows(), beforeFailure);
  await exec("DROP TRIGGER test_reject_claim ON lottery_reward_claims");
  check("catch-up settles two recurring winning months and one empty month", await settle(), { settledDraws: 3, awardedPrizes: 2, emptyDraws: 1, hasMore: false });
  check("next drawing advances only after all due draws are settled", (await get()).nextDrawDate, dates.next_month);
  const draw = (await query("SELECT * FROM monthly_review_draws WHERE draw_date=$1", [dates.previous_month])).rows[0];
  check("drawing has one candidate per customer despite two reviews", [draw.participant_count, draw.candidates.length, draw.winner_user_id], [2, 2, ids.alice]);
  const claim = (await query("SELECT * FROM lottery_reward_claims WHERE id=$1", [draw.claim_id])).rows[0];
  check("winner receives exactly one available ten-gram flower claim", [claim.user_id, claim.status, claim.gift_weight_grams, claim.reward_snapshot.kind],
    [ids.alice, "available", 10, "gift_weight_grams"]);
  check("empty month persists no winner and no claim", (await query("SELECT participant_count,winner_user_id,claim_id FROM monthly_review_draws WHERE draw_date=$1", [dates.two_months_ago])).rows,
    [{ participant_count: 0, winner_user_id: null, claim_id: null }]);
  check("both monthly drawings retain the same one-ticket-per-player population", (await query("SELECT participant_count,candidates FROM monthly_review_draws WHERE participant_count>0 ORDER BY draw_date")).rows,
    [{ participant_count: 2, candidates: draw.candidates }, { participant_count: 2, candidates: draw.candidates }]);
  check("each completed nonempty month creates exactly one ten-gram claim", (await query("SELECT gift_weight_grams,count(*)::INTEGER AS count FROM lottery_reward_claims GROUP BY gift_weight_grams")).rows,
    [{ gift_weight_grams: 10, count: 2 }]);
  const beforeReplay = await publicRows();
  await Promise.all(Array.from({ length: 5 }, () => settle()));
  check("repeated worker calls cannot redraw or duplicate a prize", await publicRows(), beforeReplay);
  await reject("settled receipt cannot be edited", () => query("UPDATE monthly_review_draws SET participant_count=99 WHERE draw_date=$1", [dates.previous_month]), /immutable|append|update|delete|read.only/i);
  await reject("settled receipt cannot be removed", () => query("DELETE FROM monthly_review_draws WHERE draw_date=$1", [dates.previous_month]), /immutable|append|update|delete|read.only/i);

  const beforeGet = await publicRows();
  const anonymous = await get(), winner = await get("alice"), other = await get("bob");
  check("public status reveals neither eligibility nor prize ownership", [anonymous.eligible, anonymous.approvedReviewCount, anonymous.rewards, anonymous.latestDraw.viewerWon], [null, null, [], false]);
  check("winner alone sees both of their monthly prizes", [winner.rewards.length, winner.rewards.find((reward) => reward.claimId === claim.id), other.rewards],
    [2, { claimId: claim.id, drawDate: dates.previous_month, status: "available" }, []]);
  check("public result exposes only aggregate drawing fields", Object.keys(anonymous.latestDraw).sort(), ["drawDate", "participantCount", "viewerWon"]);
  check("status reads never settle or mutate data", await publicRows(), beforeGet);
  await review("bob", `${dates.current_month}T12:00:00Z`, { entry: "entry-b" });
  await order("current-bob-b", "bob", "flower-b");
  check("current participation counts each viewer's historical and current reviews", [(await get("bob")).eligible, (await get("bob")).approvedReviewCount,
    (await get("alice")).eligible, (await get("alice")).approvedReviewCount], [true, 2, true, 2]);

  // Exercise the existing checkout lifecycle with the newly created draw claim.
  await order("redemption-one", "alice");
  await order("redemption-two", "alice");
  await reject("another customer cannot reserve the winner's flowers", () => scalar("SELECT rpc_reserve_lottery_reward_claim($1,$2,$3)", [claim.id, ids.bob, "redemption-one"]), /reward_claim_not_found/);
  check("winner reserves the prize on an order", await scalar("SELECT rpc_reserve_lottery_reward_claim($1,$2,$3)", [claim.id, ids.alice, "redemption-one"]), true);
  check("status follows checkout reservation", (await get("alice")).rewards.find((reward) => reward.claimId === claim.id).status, "reserved");
  check("monthly flowers remain reserved until the pending order is resolved", await scalar("SELECT reserved_until FROM lottery_reward_claims WHERE id=$1", [claim.id]), null);
  await query("UPDATE lottery_reward_claims SET reserved_until=now()-interval '1 day' WHERE id=$1", [claim.id]);
  check("a legacy expiry cannot silently recycle the monthly prize", [await scalar("SELECT lottery_release_expired_claim_reservations($1)", [ids.alice]),
    await scalar("SELECT status FROM lottery_reward_claims WHERE id=$1", [claim.id])], [0, "reserved"]);
  await reject("same prize cannot be reserved on a second order", () => scalar("SELECT rpc_reserve_lottery_reward_claim($1,$2,$3)", [claim.id, ids.alice, "redemption-two"]), /reward_claim_already_reserved/);
  check("abandoned checkout releases the flowers", await scalar("SELECT rpc_release_lottery_reward_claims_for_order('redemption-one')"), 1);
  await scalar("SELECT rpc_reserve_lottery_reward_claim($1,$2,$3)", [claim.id, ids.alice, "redemption-two"]);
  check("successful order consumes its reserved flowers once", [await scalar("SELECT rpc_consume_lottery_reward_claims_for_order('redemption-two')"),
    await scalar("SELECT rpc_consume_lottery_reward_claims_for_order('redemption-two')")], [1, 0]);
  check("used reward stays associated with the redeeming order", (await query("SELECT status,used_order_id,gift_weight_grams FROM lottery_reward_claims WHERE id=$1", [claim.id])).rows,
    [{ status: "used", used_order_id: "redemption-two", gift_weight_grams: 10 }]);
  await reject("used flowers cannot be claimed again", () => scalar("SELECT rpc_reserve_lottery_reward_claim($1,$2,$3)", [claim.id, ids.alice, "redemption-one"]), /reward_claim_unavailable/);
  check("monthly reward history reflects the consumed prize", (await get("alice")).rewards.find((reward) => reward.claimId === claim.id).status, "used");

  for (const table of ["monthly_review_draw_settings", "monthly_review_draws"]) {
    for (const role of ["anon", "authenticated", "service_role"]) {
      check(`${table} grants no table operations to ${role}`, await scalar("SELECT NOT has_table_privilege($1,$2,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')", [role, table]), true);
    }
    check(`${table} enables row-level security`, await scalar("SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass", [table]), true);
  }
  const functions = (await query("SELECT oid::regprocedure::TEXT AS signature,proname,prosecdef,proconfig FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE '%monthly_review_draw%'")).rows;
  for (const fn of functions) {
    const callable = ["rpc_get_monthly_review_draw", "rpc_settle_monthly_review_draws"].includes(fn.proname);
    check(`${fn.signature} has the intended API execution grants`, await scalar(`SELECT
      has_function_privilege('service_role',$1,'EXECUTE')=$2
      AND NOT has_function_privilege('anon',$1,'EXECUTE')
      AND NOT has_function_privilege('authenticated',$1,'EXECUTE')`, [fn.signature, callable]), true);
    if (callable) check(`${fn.signature} pins its security definer search path`, fn.prosecdef && fn.proconfig.some((value) => ["search_path=public", 'search_path=""'].includes(value)), true);
  }
  await exec("SET ROLE service_role");
  check("server role can read the status through its RPC", (await get("alice")).rewards.some((reward) => reward.claimId === claim.id), true);
  check("server role can safely replay the worker through its RPC", (await settle()).settledDraws, 0);
  await exec("RESET ROLE");

  // Thirteen previously scheduled empty months exercise the worker's bounded
  // recovery without changing the prizes already awarded by later drawings.
  const backlog = (await query(`SELECT to_char($1::DATE - interval '15 months','YYYY-MM-DD') AS starts_on,
    to_char($1::DATE - interval '3 months','YYYY-MM-DD') AS remaining_on`, [dates.current_month])).rows[0];
  await query("UPDATE monthly_review_draw_settings SET first_draw_date=$1", [backlog.starts_on]);
  check("status exposes the first overdue month even beyond one recovery batch", (await get()).nextDrawDate, backlog.starts_on);
  check("worker limits one recovery batch to twelve months", await settle(), { settledDraws: 12, awardedPrizes: 0, emptyDraws: 12, hasMore: true });
  check("status retains the earliest remaining overdue draw after a partial recovery", (await get()).nextDrawDate, backlog.remaining_on);
  check("next worker invocation settles the remaining due month", await settle(), { settledDraws: 1, awardedPrizes: 0, emptyDraws: 1, hasMore: false });
  check("fully recovered status advances to the next future draw", (await get()).nextDrawDate, dates.next_month);

  const firstCustomerDraw = "2027-01-01";
  const closeAt = "2026-12-31T23:00:00Z";
  const priorMonth = "2026-12-01";
  const legacyWins = (await get("alice")).rewards.map((reward) => reward.claimId);
  await query("UPDATE auth.users SET email_confirmed_at='2025-01-01', updated_at='2025-04-01' WHERE id = ANY($1::uuid[])",
    [[ids.guest, ids["ambiguous-one"], ids["ambiguous-two"]]]);
  await exec(await read("supabase/migrations/20261130000100_order_refunds.sql"));
  const customerMigration = (await read("supabase/migrations/20261130000200_monthly_customer_draw.sql"))
    .replaceAll(/(?:clock_timestamp|now)\(\)/g, "public.test_monthly_draw_now()");
  await testClock("2027-01-01T04:00:00Z");
  await reject("installing v2 after its first closing fails before creating a false receipt", () => exec(customerMigration),
    /monthly_customer_draw_installation_after_first_close/);
  await exec("ROLLBACK");
  await testClock("2026-11-30T12:00:00Z");
  await exec(customerMigration);
  const purchases = async () => (await query("SELECT customer_id FROM monthly_customer_draw_candidates($1)", [firstCustomerDraw]))
    .rows.map(({ customer_id }) => Object.keys(ids).find((name) => ids[name] === customer_id)).sort();
  const basePurchase = { createdAt: "2026-07-01T03:00:00Z", paidAt: "2026-09-01T03:00:00Z" };
  await order("client-winner", "alice", "oil", { ...basePurchase, createdAt: "2026-06-30T21:59:59Z", paidAt: "2026-06-30T22:00:00Z" });
  await order("client-winner-duplicate", "alice", "flower-a", basePurchase);
  await order("client-no-review", "pending", "oil", basePurchase);
  await order("client-before-floor", "before-month", "oil", { ...basePurchase, createdAt: "2026-06-29T22:00:00Z", paidAt: "2026-06-30T21:59:59Z" });
  await order("client-at-close", "at-end", "oil", { ...basePurchase, paidAt: closeAt });
  await order("client-cancelled-before", "cancelled", "oil", basePurchase);
  await query("UPDATE orders SET status='cancelled' WHERE id='client-cancelled-before'");
  await order("client-cancelled-after", "late-approval", "oil", basePurchase);
  await query("UPDATE orders SET status='cancelled' WHERE id='client-cancelled-after'");
  await query(`UPDATE monthly_draw_order_states SET recorded_at=$1::timestamptz + interval '1 minute'
    WHERE order_id='client-cancelled-after' AND order_status='cancelled'`, [closeAt]);
  await order("client-archived", "archived", "oil", { ...basePurchase, archivedAt: "2026-10-01" });
  await order("client-partial-refund", "bob", "oil", basePurchase);
  await order("client-full-refund", "refunded", "oil", basePurchase);
  await order("client-refunded-after", "after-cutoff", "oil", basePurchase);
  await order("client-review-required", "payment-review", "oil", { ...basePurchase, review: true });
  await order("client-zero", "rejected", "oil", basePurchase);
  await query("UPDATE orders SET total_amount=0 WHERE id='client-zero'");
  await query(`INSERT INTO order_refunds(reference,order_id,amount_cents,refunded_at) VALUES
    ('partial','client-partial-refund',900,'2026-12-29'),
    ('split-first','client-full-refund',600,'2026-12-30'),
    ('split-final','client-full-refund',400,'2026-12-31'),
    ('later','client-refunded-after',1000,$1)`, [closeAt]);
  await order("client-guest-proof", "guest", "oil", { ...basePurchase, email: " GUEST@example.test ", guest: true });
  await order("client-guest-later-confirmed", "wrong-product", "oil", { ...basePurchase, guest: true });
  await order("client-guest-ambiguous", "ambiguous-one", "oil", { ...basePurchase, guest: true, email: "duplicate@example.test" });
  await order("client-direct-wins", "direct-other-owner", "oil", { ...basePurchase, email: "wrong-product@example.test" });
  await order("client-legacy-owner", "oil", "oil", { ...basePurchase, guest: true, email: "wrong-product@example.test" });
  await query("UPDATE orders SET legacy_customer_id=$1 WHERE id='client-legacy-owner'", [ids.oil]);
  await testClock("2027-01-01T04:00:00Z");

  check("v2 candidates use a deduplicated Paris six-month paid window and verified ownership", await purchases(),
    ["after-cutoff", "alice", "archived", "bob", "direct-other-owner", "guest", "late-approval", "oil", "payment-review", "pending"]);
  check("pre-settlement response is explicitly pending", (await get("alice")).current.state, "pending");
  const oldClaimsCount = await scalar("SELECT count(*)::int FROM lottery_reward_claims");
  await settle();
  check("the December campaign retains v1 and January begins v2", (await query(
    "SELECT draw_date::text,rules_version,period_starts_on::text FROM monthly_review_draws WHERE draw_date IN ($1,$2) ORDER BY draw_date",
    [priorMonth, firstCustomerDraw])).rows,
  [{ draw_date: priorMonth, rules_version: "avis-v1", period_starts_on: "2026-11-01" },
    { draw_date: firstCustomerDraw, rules_version: "clients-v2", period_starts_on: "2026-07-01" }]);
  const newClaim = await scalar("SELECT claim_id FROM monthly_review_draws WHERE draw_date=$1", [firstCustomerDraw]);
  check("winner receives a persistent 10 g v2 prize before visiting", await scalar(
    "SELECT gift_weight_grams FROM lottery_reward_claims WHERE id=$1 AND user_id=$2", [newClaim, ids.alice]), 10);
  check("v1 claims survive the transition", legacyWins.every(claimId => !!claimId) &&
    (await get("alice")).rewards.filter((reward) => legacyWins.includes(reward.claimId)).length, legacyWins.length);
  check("non-participant never receives a false loss", (await get("wrong-product")).current.state, "not-participant");
  check("anonymous observer learns no personal result", [(await get()).current, (await get()).history], [null, []]);
  check("an unrevealed current outcome is hidden", [(await get("alice")).current,
    (await get("alice")).rewards.some((reward) => reward.claimId === newClaim)],
  [{ drawDate: firstCustomerDraw, state: "unrevealed", reservationExpiresAt: null, outcome: null }, false]);

  const attempt = crypto.randomUUID(), otherAttempt = crypto.randomUUID();
  const present = (name, action, attemptId = null, drawDate = firstCustomerDraw) =>
    scalar("SELECT rpc_present_monthly_customer_draw($1,$2,$3,$4)", [ids[name] ?? name, drawDate, action, attemptId]);
  check("a customer cannot present a different participant's result", await present("wrong-product", "reserve", attempt),
    { error: "not-found" });
  check("the old month cannot open the automatic presentation", await present("alice", "reserve", attempt, priorMonth),
    { error: "not-found" });
  const initialReservation = await present("alice", "reserve", attempt);
  check("first device reserves without learning outcome", [initialReservation.state, initialReservation.outcome], ["reserved", null]);
  check("retrying the same reservation does not extend it", await present("alice", "reserve", attempt), initialReservation);
  check("other device cannot acquire the same live reservation", await present("alice", "reserve", otherAttempt), { error: "busy" });
  await testClock("2027-01-01T04:00:31Z");
  check("expired reservation can be recovered by another device", (await present("alice", "reserve", otherAttempt)).state, "reserved");
  check("expired former owner cannot launch", await present("alice", "launch", attempt), { error: "busy" });
  const launched = await present("alice", "launch", otherAttempt);
  check("the new holder launches once and learns the true outcome", [launched.state, launched.firstLaunch, launched.outcome],
    ["launched", true, "won"]);
  check("reconnection resumes with a result even before presentation", [(await get("alice")).current.state, (await get("alice")).current.outcome],
    ["launched", "won"]);
  check("a retry or second device never receives launch permission", [(await present("alice", "launch", otherAttempt)).firstLaunch,
    (await present("alice", "launch", attempt)).firstLaunch], [false, false]);
  check("present and consult persist independently", [(await present("alice", "present")).state, (await present("alice", "consult")).state],
    ["presented", "revealed"]);
  check("late presentation cannot roll back consultation", (await present("alice", "present")).state, "revealed");
  check("review was unnecessary to enter and lose", [(await present("pending", "reserve", attempt)).state,
    (await present("pending", "launch", attempt)).outcome], ["reserved", "lost"]);
  check("presentation never adds a claim or settles another draw", [(await settle()).settledDraws,
    await scalar("SELECT count(*)::int FROM lottery_reward_claims")], [0, oldClaimsCount + 2]);
  for (const table of ["monthly_draw_order_states", "monthly_draw_customer_addresses", "monthly_draw_presentations"]) {
    check(`${table} uses RLS and private table permissions`, await scalar(`SELECT relrowsecurity
      AND NOT has_table_privilege('service_role',oid,'SELECT,INSERT,UPDATE,DELETE')
      AND NOT has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE')
      AND NOT has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE')
      FROM pg_class WHERE oid=$1::regclass`, [table]), true);
  }
  await exec("SET ROLE authenticated");
  await reject("customer role cannot invoke the presentation RPC directly", () => present("alice", "consult"), /permission denied/);
  await exec("RESET ROLE");

  await testClock("2027-02-01T04:00:00Z");
  await settle();
  const absentClaim = await scalar("SELECT claim_id FROM monthly_review_draws WHERE draw_date='2027-02-01'");
  await testClock("2027-03-01T04:00:00Z");
  const nextVisit = await get("alice");
  check("an absent winner sees the still-unused reward in the account history on a later visit",
    nextVisit.rewards.find((reward) => reward.claimId === absentClaim),
    { claimId: absentClaim, drawDate: "2027-02-01", status: "available", consulted: false });
  check("returning next month does not replay the earlier result", [nextVisit.current.drawDate, nextVisit.current.state,
    nextVisit.history.find((entry) => entry.drawDate === "2027-02-01")?.outcome], ["2027-03-01", "pending", "won"]);
  const pastConsult = await present("alice", "consult", null, "2027-02-01");
  check("an old win can be marked consulted without recording a launch", [
    pastConsult.state, pastConsult.firstLaunch, pastConsult.outcome,
    (await get("alice")).rewards.find((reward) => reward.claimId === absentClaim).consulted,
    await scalar("SELECT launched_at FROM monthly_draw_presentations WHERE draw_date='2027-02-01' AND customer_id=$1", [ids.alice]),
  ], ["revealed", false, "won", true, null]);
  await query("UPDATE auth.users SET deleted_at=test_monthly_draw_now() WHERE id=$1", [ids["direct-other-owner"]]);
  check("account deletion during recovery leaves it in the already closed population", await scalar(`SELECT candidates @>
    jsonb_build_array(jsonb_build_object('customerId',$1::uuid))
    FROM monthly_review_draws WHERE draw_date='2027-03-01'`, [ids["direct-other-owner"]]), true);

  // Give the unbiased generator the largest 31-bit value, then the number 2.
  await exec(`CREATE TEMP SEQUENCE test_draw_rng_calls;
    CREATE OR REPLACE FUNCTION public.lottery_secure_random_int(p_min INTEGER,p_max INTEGER)
    RETURNS INTEGER LANGUAGE sql AS $$
      SELECT CASE nextval('pg_temp.test_draw_rng_calls') WHEN 1 THEN p_max WHEN 2 THEN p_max
        WHEN 3 THEN p_min ELSE 2 END;
    $$;`);
  check("client generator rejects the biased tail before choosing an index", await scalar(
    "SELECT monthly_customer_draw_random_index(3)"), 2);
  await query("UPDATE monthly_review_draw_settings SET first_draw_date='2027-04-01'");
  check("a newly configured future first draw does not show a fictitious pending campaign",
    [(await get("alice")).current, (await get("alice")).nextDrawDate], [null, "2027-04-01"]);

  const report = { result: "passed", checks: checks.length, details: checks, engine: "PGlite isolated PostgreSQL",
    fixtures: "Production claim schema and reserve/release/consume RPCs; minimal purchase/review tables, deterministic RNG, injected claim failure.",
    concurrency: "PGlite queues on one connection; cross-connection advisory lock contention requires separate PostgreSQL integration testing.",
    checkedAt: new Date().toISOString() };
  await mkdir("output/monthly-review-draw", { recursive: true });
  await writeFile("output/monthly-review-draw/sql-verification.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error.message);
  if (error.detail) console.error(error.detail);
  if (error.query) console.error(error.query);
  process.exitCode = 1;
} finally {
  await db.close();
}
