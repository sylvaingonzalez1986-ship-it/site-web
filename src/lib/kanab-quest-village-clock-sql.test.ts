import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect,test } from "vitest";
import { KQ_GAME_DAY_MS } from "./kanab-quest-business";
import { kqGameDeadlineMs } from "./kanab-quest-game-clock";
import { getVillageCalendar, VILLAGE_PHASE_START } from "../components/placard/world/village-calendar";
const load = (name:string) => readFile(new URL("../../supabase/migrations/"+name,import.meta.url),"utf8");
const origin = Date.parse("2026-10-10T12:00:00Z");
const iso = (ms:number) => new Date(ms).toISOString();
test("the village and market agree before, across, and after the authoritative cutover",async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;");
  const time=await load("20261205001600_kq_culture_play_windows.sql");
  await db.exec(time.slice(0,time.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
  const original=await load("20261122001400_kq_korrigan_market.sql");
  await db.exec(original.match(/CREATE FUNCTION public\.kq_korrigan_clock[\s\S]+?\$\$;/)![0]);
  await db.exec(await load("20261222215901_kq_village_shared_clock.sql"));
  const clock={dayMs:KQ_GAME_DAY_MS,dawn:VILLAGE_PHASE_START.dawn,night:VILLAGE_PHASE_START.night};
  for(const cut of [undefined,origin-1,origin+90*60_000]){
   if(cut===undefined)await db.exec("DELETE FROM kq_game_clock_policy");
   else await db.query("INSERT INTO kq_game_clock_policy(cutover_at) VALUES($1) ON CONFLICT(singleton) DO UPDATE SET cutover_at=excluded.cutover_at",[iso(cut)]);
   for(const minute of [0,299,300,479,480,539,540,1079,1080,1259,1260,1439,1440,1739,1740,2699,2700]){
    const at=kqGameDeadlineMs(origin,minute*10_000,cut);
    for(const now of [at-1,at,at+1]){
     const v=getVillageCalendar(iso(origin),now,cut)!;
     const row=(await db.query<{is_night:boolean;next_open_at:Date|string}>("SELECT * FROM public.kq_korrigan_clock($1,$2,$3::jsonb)",[iso(origin),iso(now),clock])).rows[0];
     expect(row.is_night).toBe(v.phase==="night");
     const nextNight=(v.day-1)*KQ_GAME_DAY_MS+(v.minuteOfDay>=1260?KQ_GAME_DAY_MS:0)+1260*10_000;
     expect(new Date(row.next_open_at).getTime()).toBe(kqGameDeadlineMs(origin,nextNight,cut));
    }
   }
  }
  expect((await db.query<{allowed:boolean}>("SELECT has_function_privilege('authenticated','public.kq_korrigan_clock(timestamptz,timestamptz,jsonb)','execute') AS allowed")).rows[0].allowed).toBe(false);
 }finally{await db.close();}
});
