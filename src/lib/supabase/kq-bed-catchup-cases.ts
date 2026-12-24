import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { expect } from "vitest";

// Diagnostic only. Assert conservation, batch size and idempotence, never wall-clock latency.
export async function checkBedCatchup(db: PGlite, ids: string[], label: string) {
  // Use the very same actor and run identifiers on both sides of the migration.
  let index = 0;
  const nextId = () => (ids[index++] ??= randomUUID());
  const states = [];
  const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 14_400_000).toISOString();
  const start = day(0);
  const seed = async (count: number, fauna: boolean) => {
    const id = nextId();
    await db.query("UPDATE fixture_storage_clock SET at_time=$1", [start]);
    const plants = ["basil","alyssum","thyme","marigold"].slice(0,count).map((species,position) => ({
      id: nextId(), species, position, stage: "seedling", container: "bed", biomass: 20,
      roots: 17, age: 4, localRoots: true, plantedAt: day(-4),
    }));
    await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,250000)", [id]);
    await db.query("INSERT INTO kq_living_beds(user_id,zone_id,reserve,area) VALUES($1,'bac',2,2)", [id]);
    await db.query("UPDATE kq_living_beds SET companion_state=$2,companion_mineral_at=$3 WHERE user_id=$1",
      [id,{at:start,plants,fresh:0,processed:0,fragments:0,litterVersion:2},start]);
    await db.query(`INSERT INTO kq_bed_habitat_history(user_id,zone_id,run_id,since,closed_at,rest_anchor_at,
      rest_slot,rest_anchor_slot,pockets,water_last,air_last) VALUES($1,'bac',$2,$3,$3,$3,0,0,$4,70,60)`,
    [id,nextId(),start,{water:[70,70,70]}]);
    if (fauna) {
      await db.query(`UPDATE kq_living_beds SET worms=true, worm_points=4,worm_guild_since=$2,worm_galleries_since=$2,
        worm_endogeic_since=$2,worm_anecic_since=$2,springtails=true,spring_points=4,woodlouse_points=4
        WHERE user_id=$1`, [id,day(-5)]);
      await db.query(`UPDATE kq_bed_habitat_history SET gallery_tracked=true,
        worm_life=(WITH RECURSIVE cohort(g,i,j) AS (SELECT g,0,NULL::jsonb FROM unnest(ARRAY['epigeic','endogeic','anecic']) g
          UNION ALL SELECT g,i+1,kq_worm_life_step(j,g,70,true,1,false) FROM cohort WHERE i<120)
          SELECT jsonb_object_agg(g,j) FROM cohort WHERE i=120),
        arthropod_life=(WITH RECURSIVE cohort(g,i,j) AS (SELECT g,0,NULL::jsonb FROM unnest(ARRAY['woodlice','springtails']) g
          UNION ALL SELECT g,i+1,kq_bed_arthropod_step(j,g,ARRAY[70,70,70],true,1,false) FROM cohort WHERE i<54)
          SELECT jsonb_object_agg(g,j) FROM cohort WHERE i=54) WHERE user_id=$1`, [id]);
    }
    return id;
  };
  const measure = async (id: string, n: number, expected: number) => {
    const t = performance.now();
    const res = await db.query<{ r: {status:string; ticks:number} }>(
      "SELECT kq_settle_rest_companion_minerals_v1($1,'bac',$2,12) r", [id,day(n)]);
    const ms = performance.now() - t;
    expect(res.rows[0].r).toMatchObject({ status: "ok", ticks: expected });
    return Math.round(ms*10)/10;
  };
  const report = [];
  await db.exec("BEGIN");
  try {
    await db.exec("UPDATE fixture_cutover SET at_time='2026-05-01'");
    await measure(await seed(4,true),2,2);
    for (const [plants,fauna] of [[0,false],[4,false],[4,true]] as const) {
      const id = await seed(plants,fauna);
      const { rows: [{ animals }] } = await db.query<{animals:number}>(`SELECT coalesce(sum(jsonb_array_length(value->'animals')),0)::int animals
        FROM kq_bed_habitat_history h CROSS JOIN LATERAL jsonb_each(coalesce(h.worm_life,'{}')||coalesce(h.arthropod_life,'{}'))
        WHERE user_id=$1`, [id]);
      if (fauna) expect(animals).toBeGreaterThan(0);
      await db.query("UPDATE fixture_storage_clock SET at_time=$1",[day(60)]);
      const batches = [];
      const snapshot = async () => (await db.query(`SELECT kq_resource_valid(resource_ledger) valid, resource_ledger ledger,
        companion_state, companion_mineral_at::text, companion_mineral_carry, companion_mineral_credit_fences,
        (SELECT jsonb_agg(jsonb_build_array(at_time,receipt) ORDER BY at_time)
         FROM kq_bed_companion_mineral_receipts WHERE user_id=$1) history,
        (SELECT count(*)::int FROM kq_bed_companion_mineral_receipts WHERE user_id=$1) receipts
        FROM kq_living_beds WHERE user_id=$1`, [id])).rows[0];
      for (let i=0;i<5;i++) {
        batches.push(await measure(id,60,12));
        const step = await snapshot();
        expect(step).toMatchObject({valid:true,receipts:(i+1)*12});
        states.push(step);
      }
      const first = states[states.length-1];
      expect(first).toMatchObject({valid:true,receipts:60});
      const replay = await measure(id,60,0);
      expect(await snapshot()).toEqual(first);
      report.push({plants,animals,batches,replay});
    }
    console.log("KQ_CATCHUP_MS", label, JSON.stringify(report));
    return states;
  } finally { await db.exec("ROLLBACK"); }
}
