import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { openPlacardIsolatedPostgres } from "./lib/placard-isolated-postgres.mjs";
import { installMonthlyDrawFixture } from "./lib/monthly-draw-fixture.mjs";

const cluster = await openPlacardIsolatedPostgres();
const first = cluster.open();
const second = cluster.open();
const scalar = async (session, sql, args = []) => Object.values((await session.query(sql, args)).rows[0])[0];
const migration = name => readFile("supabase/migrations/" + name + ".sql", "utf8");

// Hold the winning transaction open until the second independent backend waits on it.
async function race(left, right) {
  const pid = await scalar(second, "SELECT pg_backend_pid()");
  await first.exec("BEGIN; SET LOCAL ROLE service_role; SET LOCAL statement_timeout = '10s'");
  await second.exec("SET ROLE service_role; SET statement_timeout = '10s'");
  let pending;
  try {
    const winner = await left(first);
    pending = right(second).then(result => ({ result }), error => ({ error }));
    let blocked = false;
    for (let i = 0; i < 80 && !blocked; i++) {
      blocked = await scalar(first, "SELECT pg_backend_pid() = ANY(pg_blocking_pids($1))", [pid]);
      if (!blocked) await wait(25);
    }
    assert.ok(blocked, "the second transaction must wait for the first");
    await first.exec("COMMIT");
    const other = await pending;
    if (other.error) throw other.error;
    return [winner, other.result];
  } finally {
    await first.exec("ROLLBACK");
    if (pending) await pending;
    await second.exec("RESET ROLE");
  }
}

try {
  await installMonthlyDrawFixture(sql => first.exec(sql));
  await first.exec(await migration("20261025000300_monthly_review_draw"));
  await first.exec(await migration("20261130000100_order_refunds"));
  await first.exec(await migration("20261130000200_monthly_customer_draw"));
  // Replay today's month under the new version on this disposable database only.
  await first.exec(`CREATE OR REPLACE FUNCTION monthly_customer_draw_first_date() RETURNS date
    LANGUAGE sql STABLE AS $$SELECT date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::date$$;
    UPDATE monthly_review_draw_settings SET first_draw_date = monthly_customer_draw_first_date();`);
  const month = await scalar(first, "SELECT monthly_customer_draw_first_date()::text");
  const customer = randomUUID();
  await first.query("INSERT INTO auth.users(id) VALUES ($1)", [customer]);
  await first.query(`INSERT INTO orders(id, customer_id, payment_state, status, created_at, paid_at, payment_review_required)
    VALUES ('order', $1, 'paid', 'paid', $2::date - interval '1 month', $2::date - interval '1 month', false)`, [customer, month]);
  await first.query("UPDATE monthly_draw_order_states SET recorded_at = paid_at");

  const refundTime = await scalar(first, "SELECT (paid_at + interval '1 day')::text FROM orders WHERE id='order'");
  const refund = db => scalar(db, "SELECT rpc_record_order_refund('order','test:refund', 100, $1)", [refundTime]);
  await race(refund, refund);
  assert.equal(await scalar(first, "SELECT count(*)::int FROM order_refunds"), 1);
  await assert.rejects(() => scalar(first, "SELECT rpc_record_order_refund('order','test:refund', 101, $1)", [refundTime]), /conflict/);
  await assert.rejects(() => scalar(first, "SELECT rpc_record_order_refund('order','test:over', 2000, $1)", [refundTime]), /exceeds/);

  const settle = db => scalar(db, "SELECT rpc_settle_monthly_review_draws()");
  const [created, replay] = await race(settle, settle);
  assert.equal(created.awardedPrizes, 1);
  assert.equal(replay.settledDraws, 0);
  assert.equal(await scalar(first, "SELECT count(*)::int FROM lottery_reward_claims"), 1);
  const attempt = randomUUID();
  const action = (name, id) => db => scalar(db, "SELECT rpc_present_monthly_customer_draw($1,$2,$3,$4)", [customer, month, name, id]);
  const [held, busy] = await race(action("reserve", attempt), action("reserve", randomUUID()));
  assert.equal(held.state, "reserved");
  assert.equal(busy.error, "busy");
  const [launched, resumed] = await race(action("launch", attempt), action("launch", attempt));
  assert.equal(launched.firstLaunch, true);
  assert.equal(resumed.firstLaunch, false);
  assert.equal(resumed.outcome, "won");
  console.log("PostgreSQL: concurrent refund, settlement, reservation and launch verified on two independent connections.");
} finally {
  await cluster.close();
}
