import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect,test } from "vitest";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { createKqCareState } from "./kanab-quest-care";
import { createKqStorageLot,projectKqStorageLot,settleKqStorageLot } from "./kanab-quest-storage";

const load = (name:string) => readFile(new URL("../../supabase/migrations/"+name,import.meta.url),"utf8");
const start = Date.parse("2026-10-10T12:00:00Z");
const cut = start + 10*KQ_GAME_DAY_MS;
const iso = (ms:number) => new Date(ms).toISOString();

test("la conservation à la bascule est identique dans les vrais calculs SQL et TypeScript",async()=>{
  const db=new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE public.kq_storage_lots(flower_id uuid PRIMARY KEY,state jsonb,revision integer DEFAULT 0);
      CREATE FUNCTION public.kq_storage_snapshot(uuid,boolean) RETURNS jsonb
        LANGUAGE sql SECURITY DEFINER AS 'SELECT ''{"lots":[]}''::jsonb';
      CREATE FUNCTION public.rpc_kq_commerce_state(uuid) RETURNS jsonb
        LANGUAGE sql SECURITY DEFINER AS 'SELECT ''{"stocks":[]}''::jsonb';
    `);
    const time=await load("20261205001600_kq_culture_play_windows.sql");
    await db.exec(time.slice(0,time.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    const legacy=await load("20261010000200_storage_curing.sql");
    const storage=await load("20261010000300_storage_capacity.sql");
    const method=legacy.match(/CREATE FUNCTION public\.kq_storage_method[\s\S]+?\$\$;/)?.[0];
    const container=storage.match(/CREATE FUNCTION public\.kq_storage_container[\s\S]+?\$\$;/)?.[0];
    await db.exec(method!);await db.exec(container!);
    const quality = await load("20261018000500_kq_postharvest_quality.sql");
    await db.exec(quality.slice(quality.indexOf("CREATE OR REPLACE FUNCTION public.kq_storage_settle"),quality.indexOf("-- New harvests freeze")));
    const jury = await load("20261029000300_kq_curing_before_jury.sql");
    await db.exec(jury.slice(jury.indexOf("ALTER FUNCTION public.kq_storage_condition"),jury.indexOf("-- Unjudged stock")));
    await db.exec(await load("20261205002200_kq_clock_storage_exposure.sql"));
    await db.exec(jury.slice(jury.indexOf("CREATE FUNCTION public.kq_storage_prepare_jury"),jury.indexOf("CREATE FUNCTION public.kq_flower_before_jury")));
    await db.exec(await load("20261205002300_kq_clock_curing.sql"));
    const scalar = async <T>(text:string, params:unknown[]=[]) => (await db.query<{value:T}>(text,params)).rows[0].value;
    expect(await scalar("SELECT public.rpc_kq_commerce_state(NULL) AS value")).toEqual({stocks:[]});
    const old=createKqStorageLot({flowerId:"fictif",harvestedAt:iso(start),curingStartedAt:iso(start),
      baseline:{varietyCode:"KANAB-001",juryScore:9,aroma:92,care:{...createKqCareState(),terpenes:92,cannabinoidExpression:90}}});
    const settled=await scalar<typeof old>("SELECT public.kq_storage_settle($1,$2) AS value",[old,iso(cut)]);
    expect(settled.exposure).toEqual(settleKqStorageLot(old,cut).exposure);
    await db.query("INSERT INTO kq_game_clock_policy(cutover_at) VALUES($1)",[iso(cut)]);
    expect(Date.parse((await scalar<{gameClockCutoverAt:string}>("SELECT public.rpc_kq_commerce_state(NULL) AS value")).gameClockCutoverAt)).toBe(cut);
    for(const now of [cut,cut+23_999_999,cut+24_000_000,cut+28_800_000]){
      const checkpoint=await scalar<typeof old>("SELECT public.kq_storage_settle($1,$2) AS value",[settled,iso(now)]);
      expect(checkpoint.exposure).toEqual(settleKqStorageLot(settled,now,cut).exposure);
      const sql=await scalar<{conditionScore:number;nextChangeAt:string}>("SELECT public.kq_storage_condition($1,9,$2) AS value",[settled,iso(now)]);
      const ts=projectKqStorageLot(settled,now,undefined,cut);
      expect(sql.conditionScore).toBe(ts.conditionScore);
      expect(Date.parse(sql.nextChangeAt)).toBe(Date.parse(ts.nextChangeAt));
    }
    const midway = start + 10_800_000;
    await db.query("UPDATE kq_game_clock_policy SET cutover_at=$1",[iso(midway)]);
    const beforeFastReady=midway+3_600_000-1, fastReady=beforeFastReady+1;
    const projection=projectKqStorageLot(old,beforeFastReady,undefined,midway);
    expect(projection).toMatchObject({stage:"curing",remainingMs:1,readyAt:iso(fastReady)});
    expect(projectKqStorageLot(old,fastReady,undefined,midway).stage).toBe("ready");
    expect(Date.parse(await scalar<string>("SELECT public.kq_storage_effective_ready($1) AS value",[old]))).toBe(fastReady);
    const fresh=createKqStorageLot({flowerId:"fictif-2",harvestedAt:iso(midway),curingStartedAt:iso(midway),baseline:old.baseline});
    expect(projectKqStorageLot(fresh,midway,undefined,midway).remainingMs).toBe(7_200_000);
    const guardDefinition=await scalar<string>("SELECT pg_get_functiondef('public.kq_storage_prepare_jury(uuid,jsonb)'::regprocedure) AS value");
    expect(guardDefinition).toContain("IF now()<public.kq_storage_effective_ready(lot.state)");
  } finally { await db.close(); }
});
