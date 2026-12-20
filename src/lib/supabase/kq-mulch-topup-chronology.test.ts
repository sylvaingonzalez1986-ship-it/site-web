import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("exclut la couverture d’un complément futur, sans modifier la restitution à sa pose", async () => {
  const sql = readFileSync("supabase/migrations/20261220163000_kq_bed_mulch_topup.sql", "utf8");
  const parts = sql.match(/CREATE FUNCTION public\.kq_bed_mulch_parts\([\s\S]*?\$\$;/)?.[0];
  const release = sql.match(/CREATE OR REPLACE FUNCTION public\.kq_bed_mulch_release\([\s\S]*?\$\$;/)?.[0];
  if (!parts || !release) throw Error("Contrat SQL du paillage non trouvé");
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE kq_living_beds (
       mulch_reactive boolean, mulch_since timestamptz, mulch_until timestamptz,
       mulch_breakdown_until timestamptz, mulch_topups jsonb, mulch_code text, mulch_nutrient_tracked boolean
      );
      CREATE FUNCTION rpc_kq_game_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE AS $$SELECT NULL::timestamptz$$;
      CREATE FUNCTION kq_game_elapsed_seconds(a timestamptz,b timestamptz,c timestamptz)
       RETURNS numeric LANGUAGE sql IMMUTABLE AS $$SELECT extract(epoch FROM b-a)$$;
      CREATE FUNCTION kq_bed_mulch_work_at(b kq_living_beds,timestamptz)
       RETURNS int LANGUAGE sql STABLE AS $$SELECT 30$$;
      CREATE FUNCTION kq_mulch_nutrient_profile(text) RETURNS TABLE(n numeric,p numeric,k numeric,shape numeric)
       LANGUAGE sql STABLE AS $$SELECT 10::numeric,5::numeric,7::numeric,1::numeric$$;
      ${parts}
      ${release}
      INSERT INTO kq_living_beds VALUES
       (true,'2026-12-10 12:00Z','2026-12-12 12:00Z',NULL,
       '[{"at":"2026-12-11T12:00:00Z","work":30,"percent":20}]','leaves',true);
    `);
    const { rows: [result] } = await db.query<{past:{addedPercent:number;remainingPercent:number;released:object};
      now:{addedPercent:number;remainingPercent:number;released:object}}>(`
      SELECT kq_bed_mulch_release(b,'2026-12-11 11:59:59.999999Z') past,
       kq_bed_mulch_release(b,'2026-12-11 12:00Z') now FROM kq_living_beds b
    `);
    expect(result.past.addedPercent).toBe(0);
    expect(result.now.addedPercent).toBe(20);
    expect(result.now.remainingPercent - result.past.remainingPercent).toBe(20);
    expect(result.past.released).toEqual(result.now.released);
  } finally { await db.close(); }
}, 30_000);
