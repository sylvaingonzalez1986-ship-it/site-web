import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const owner = "10101010-1010-4010-8010-101010101010";
const stranger = "20202020-2020-4020-8020-202020202020";
const fan = "30303030-3030-4030-8030-303030303030";
const spare = "40404040-4040-4040-8040-404040404040";
const cooler = "50505050-5050-4050-8050-505050505050";

it("returns a distinct status and remaining service by owned installation, never a new write", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public.kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
      INSERT INTO public.kq_warehouse_layouts VALUES('${owner}','{}'), ('${stranger}','{}');
      CREATE FUNCTION public.kq_room_life_now() RETURNS timestamptz LANGUAGE sql STABLE AS $$ SELECT '2026-03-01'::timestamptz $$;
      CREATE FUNCTION public.kq_postharvest_service_at(who uuid,plan jsonb,tick timestamptz) RETURNS jsonb
      LANGUAGE sql STABLE AS $$
       SELECT CASE WHEN who='${owner}' THEN jsonb_build_object('drying',jsonb_build_object('fan',30,'spare',62),
       'storage',jsonb_build_object('code','SIM-STORAGE-CLIMATE-01','seconds',30), 'assets',jsonb_build_object(
       'dry:fan',jsonb_build_object('assetId','${fan}','paidCents',300),
       'dry:spare',jsonb_build_object('assetId','${spare}','paidCents',900),
       'storage:SIM-STORAGE-CLIMATE-01',jsonb_build_object('assetId','${cooler}','paidCents',1200))) END
      $$;
      CREATE FUNCTION public.kq_dryer_failed_codes(who uuid,plan jsonb,tick timestamptz) RETURNS text[] LANGUAGE sql STABLE AS $$ SELECT ARRAY['KQ-DRY-FAN'] $$;
      CREATE FUNCTION public.kq_postharvest_life(who uuid,asset uuid,tick timestamptz)
      RETURNS TABLE(seconds_used numeric, limit_seconds int, failed_at timestamptz) LANGUAGE sql STABLE AS $$
       SELECT CASE WHEN asset='${spare}' THEN 62.9 ELSE 10512000 END,
              10512000, CASE WHEN asset='${spare}' THEN NULL ELSE '2026-02-01'::timestamptz END
       WHERE who='${owner}'
      $$;
    `);
    await db.exec(readFileSync("supabase/migrations/20261214063950_kq_postharvest_life_report.sql","utf8"));
    for (const role of ["anon","authenticated"]) {
      await db.exec("SET ROLE "+role);
      await expect(db.query("SELECT public.rpc_kq_postharvest_service_read($1)",[owner])).rejects.toThrow(/permission denied/);
      await db.exec("RESET ROLE");
    }
    await db.exec("SET ROLE service_role");
    const result = await db.query<{ report:unknown }>("SELECT public.rpc_kq_postharvest_service_read($1) report",[owner]);
    expect(result.rows[0].report).toMatchObject({
      failedDryerCodes:["KQ-DRY-FAN"],
      assets:{
        "dry:fan":{assetId:fan,paidCents:300,failed:true,seconds:10512000,usableSeconds:10512000},
        "dry:spare":{assetId:spare,paidCents:900,failed:false,seconds:62},
        "storage:SIM-STORAGE-CLIMATE-01":{assetId:cooler,paidCents:1200,failed:true}
      }
    });
    const outside = await db.query<{ report:unknown }>("SELECT public.rpc_kq_postharvest_service_read($1) report",[stranger]);
    expect(outside.rows[0].report).toBeNull();
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT state FROM public.kq_warehouse_layouts")).rows).toEqual([{state:{}},{state:{}}]);
  } finally { await db.close(); }
});
