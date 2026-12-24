import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { isKqBedResources, type KqBedResources, type ResourcePoints } from "../kq-bed-resources";

type Observation = {
  ledger: KqBedResources;
  mass: number;
  pot: number;
  released: number;
  receipts: number;
  carry: unknown;
  paid: number;
};

const setClock = "UPDATE fixture_cutover SET at_time='2026-05-01'; UPDATE fixture_storage_clock SET at_time='2026-04-01'";

function growthFixture(db: PGlite) {
  const full = { n: 18, p: 9, k: 15, mg: 6 };
  const zero = { n: 0, p: 0, k: 0, mg: 0 };
  const origin = Date.parse("2026-01-01T00:00:00Z");
  const day = (i: number) => new Date(origin + i * 14_400_000).toISOString();
  const basil = { id: randomUUID(), species: "basil", position: 0, stage: "seedling", container: "bed",
    biomass: 20, roots: 17, age: 4, localRoots: true, plantedAt: day(-4) };
  const pot = { ...basil, id: randomUUID(), container: "pot", position: 1, water: 72 };
  async function seed(stock: ResourcePoints, fenced = false) {
    const owner = randomUUID();
    await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)", [owner]);
    await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',0,1)", [owner]);
    await db.query(`UPDATE kq_living_beds SET
      resource_ledger=resource_ledger||jsonb_build_object('opening',$2::jsonb,'available',$2::jsonb),
      companion_state=$3, companion_mineral_at=$4, companion_mineral_credit_fences=$5 WHERE user_id=$1`,
    [owner,stock,{ at: day(0), plants: [basil,pot], fresh: 0, processed: 0, fragments: 0, litterVersion: 2 },
      day(0),fenced ? JSON.stringify([{ at: day(4), points: stock }]) : null]);
    await db.query(`INSERT INTO kq_bed_habitat_history(user_id,zone_id,run_id,since,closed_at,rest_anchor_at,
      rest_slot,rest_anchor_slot,pockets,water_last,air_last) VALUES($1,'bac',$2,$3,$3,$3,0,0,$4,70,60)`,
    [owner,randomUUID(),day(0),{ water: [70,70,70] }]);
    return owner;
  }
  async function settle(owner: string, n: number, session: Pick<PGlite, "query"> = db) {
    const result = await session.query<{ v: { status: string; ticks: number } }>(
      "SELECT kq_settle_rest_companion_minerals_v1($1,'bac',$2,12) v", [owner,day(n)]);
    expect(result.rows[0].v.status).toBe("ok");
    return result.rows[0].v.ticks;
  }
  async function observe(owner: string) {
    const { rows: [result] } = await db.query<Observation>(`SELECT resource_ledger ledger,
      (companion_state#>>'{plants,0,biomass}')::int mass, (companion_state#>>'{plants,1,biomass}')::int pot,
      nitrogen_sealed::int released, companion_mineral_carry carry,
      (companion_state#>>'{organicAccountV2,purchased}')::int paid,
      (SELECT count(*)::int FROM kq_bed_companion_mineral_receipts WHERE user_id=$1) receipts
      FROM kq_living_beds WHERE user_id=$1`, [owner]);
    expect(isKqBedResources(result.ledger)).toBe(true);
    expect(result.released).toBeLessThanOrEqual(result.paid);
    return result;
  }
  return { full, zero, day, basil, pot, seed, settle, observe };
}

/** Exercise actual projection, retained witnesses, ledger constraint and litter trigger. */
export async function checkCompanionGrowth(db: PGlite) {
  const { full, zero, day, basil, pot, seed, settle, observe } = growthFixture(db);
  await db.exec("BEGIN");
  try {
    await db.exec(setClock);
    const rich = await seed(full), empty = await seed(zero), limited = await seed({ ...full, n: 1 });
    const direct = await seed(full), queued = await seed(full), fenced = await seed(full, true);
    for (const owner of [rich,empty,limited]) expect(await settle(owner,10)).toBe(10);
    const good = await observe(rich), poor = await observe(empty);
    expect(good.mass).toBe(80);
    expect(good.ledger.companionUptake).toEqual({ n: 11, p: 4, k: 10, mg: 3 });
    expect(poor.mass).toBe(20);
    expect(poor.ledger.companionUptake).toEqual(zero);
    expect(poor.pot).toBe(good.pot);
    expect(poor.pot).toBeGreaterThan(poor.mass);
    expect(await observe(limited)).toMatchObject({ mass: 25, paid: 1 });
    expect(await settle(rich,10)).toBe(0);
    expect(await observe(rich)).toEqual(good);

    for (let i=1;i<=10;i++) await settle(direct,i);
    expect(await observe(direct)).toEqual(good);
    for (const i of [3,7,10]) await db.query(`UPDATE kq_living_beds b
      SET companion_state=kq_bed_companion_project(companion_state,$2,b) WHERE user_id=$1`,[queued,day(i)]);
    expect(await observe(queued)).toMatchObject({ mass: 80, receipts: 0, paid: 0 });
    await settle(queued,10);
    expect(await observe(queued)).toEqual(good);
    await settle(fenced,3);
    expect(await observe(fenced)).toMatchObject({ mass: 20, paid: 0 });
    await settle(fenced,4);
    expect(await observe(fenced)).toMatchObject({ mass: 26, paid: 2 });

    // A previous version already witnessed the physical day. Do not
    // charge it twice, recompute its historical gain or round it up.
    const legacy = await seed(full);
    await db.query(`UPDATE kq_living_beds SET companion_state=companion_state||jsonb_build_object(
      'at',$2::timestamptz,'plants',$3::jsonb,'mineralIntervals',jsonb_build_object(
        extract(epoch FROM $2::timestamptz)::text,$4::jsonb)) WHERE user_id=$1`,
    [legacy,day(1),JSON.stringify([{ ...basil,biomass:26 },pot]),
      JSON.stringify([{id:basil.id,species:"basil",increase:6}])]);
    await settle(legacy,1);
    expect(await observe(legacy)).toMatchObject({ mass: 26, paid: 1, ledger: { companionUptake: { ...zero,n:1 } } });
    expect(await settle(legacy,1)).toBe(0);
    const partial = await seed(full);
    await db.query("UPDATE kq_living_beds SET companion_mineral_started_at=$2 WHERE user_id=$1", [partial,day(0.5)]);
    await settle(partial,1);
    expect(await observe(partial)).toMatchObject({ mass: 26, paid: 0 });
    await settle(partial,2);
    expect(await observe(partial)).toMatchObject({ mass: 32, paid: 2 });

    // Same physical state changes as a pruning action and then removal.
    // The clipping gets only its share of newly assimilated N.
    const organic = async () => (await db.query<{ book: { litterN: number; live: Record<string,{ n: number }> } }>(
      "SELECT companion_state->'organicV2' book FROM kq_living_beds WHERE user_id=$1", [direct])).rows[0].book;
    const before = await organic();
    expect(before.live[basil.id].n).toBe(10800);
    await db.query(`UPDATE kq_living_beds SET companion_state=jsonb_set(companion_state,
      '{plants,0,biomass}','60')||'{"fresh":20}'::jsonb WHERE user_id=$1`,[direct]);
    const clipped = await organic();
    expect(clipped.litterN).toBe(2700);
    expect(clipped.live[basil.id].n).toBe(8100);
    await db.query(`UPDATE kq_living_beds SET companion_state=(companion_state #- '{plants,0}')
      ||'{"fresh":80}'::jsonb WHERE user_id=$1`, [direct]);
    expect(await organic()).toMatchObject({ litterN: 10800, live: {} });
    expect((await observe(rich)).released).toBe(0);

    // Refill only the synthetic habitat between chunks, never the nutrients.
    for (const owner of [rich,empty,limited]) {
      for (let i=10;i<100;i+=10) {
        await db.query(`UPDATE kq_bed_habitat_history SET rest_anchor_at=$2,rest_slot=0,
          rest_anchor_slot=0,pockets='{"water":[70,70,70]}',water_last=70,air_last=60 WHERE user_id=$1`,
        [owner,day(i)]);
        await settle(owner,i+10);
      }
    }
    expect(await observe(rich)).toMatchObject({ mass: 0, released: 8 });
    expect(await observe(empty)).toMatchObject({ mass: 0, released: 0 });
    expect((await observe(limited)).released).toBeLessThanOrEqual(1);
    const { rows: [rights] } = await db.query(`SELECT has_function_privilege(
      'authenticated','public.kq_companion_funding_v2(jsonb,jsonb,jsonb,jsonb,boolean)','EXECUTE') player,
      has_function_privilege('service_role','public.kq_companion_organic_v2(jsonb,jsonb,int,bigint,jsonb,boolean)','EXECUTE') service`);
    expect(rights).toEqual({ player: false, service: false });
  } finally { await db.exec("ROLLBACK"); }
}

/** Native PostgreSQL only. Both clients must see the same committed initial stock. */
export async function checkCompanionConcurrency(db: PGlite, second: PGlite) {
  const { full, seed, settle, observe } = growthFixture(db);
  const { rows: [clock] } = await db.query<{ cut: string; now_at: string }>(
    "SELECT c.at_time::text cut, s.at_time::text now_at FROM fixture_cutover c CROSS JOIN fixture_storage_clock s");
  const { rows: [{ pid }] } = await second.query<{ pid: number }>("SELECT pg_backend_pid() pid");
  try {
    await db.exec(setClock);
    const owner = await seed(full), control = await seed(full);
    expect(await settle(control,10)).toBe(10);
    const expected = await observe(control);
    expect(expected).toMatchObject({
      receipts: 10, mass: 80,
      ledger: { companionUptake: { n: 11, p: 4, k: 10, mg: 3 }, available: { n: 7, p: 5, k: 5, mg: 3 } },
    });

    // Keep the first debit uncommitted until PostgreSQL confirms the second
    // client is actually waiting on this transaction. Never rely on a sleep.
    const { pending } = await db.transaction(async tx => {
      expect(await settle(owner,10,tx)).toBe(10);
      const pending = Promise.allSettled([settle(owner,10,second)]);
      await expect.poll(async () => (await tx.query<{ blocked: boolean }>(
        "SELECT pg_backend_pid() = ANY(pg_blocking_pids($1)) blocked", [pid])).rows[0].blocked,
      { timeout: 5000 }).toBe(true);
      return { pending };
    });
    const [retry] = await pending;
    if (retry.status === "rejected") throw retry.reason;
    expect(retry.value).toBe(0);
    expect(await observe(owner)).toEqual(expected);
    expect(await settle(owner,10,second)).toBe(0);
    expect(await observe(owner)).toEqual(expected);
  } finally {
    await db.query("UPDATE fixture_cutover SET at_time=$1", [clock.cut]);
    await db.query("UPDATE fixture_storage_clock SET at_time=$1", [clock.now_at]);
  }
}
