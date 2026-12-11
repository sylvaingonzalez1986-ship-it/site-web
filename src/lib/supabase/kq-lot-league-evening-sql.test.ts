import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {expect,it} from "vitest";

const read=(file:string)=>readFileSync(new URL(`../../../supabase/migrations/${file}`,import.meta.url),"utf8");
const id=(n:number)=>`00000000-0000-0000-0000-${String(n).padStart(12,"0")}`;
it("freezes twenty different owners at 21h Paris and never recruits a lone lot again",async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid primary key);
   CREATE TABLE public.kq_flowers(id uuid primary key,owner_id uuid,variety_name text,rules_version smallint,battle_stats jsonb);
   CREATE TABLE public.kq_seasons(season_code text primary key,status text,starts_at timestamptz,activated_at timestamptz,ends_at timestamptz,closed_at timestamptz);
   CREATE TABLE public.kq_storage_lots(flower_id uuid primary key,state jsonb);
   CREATE TABLE public.kq_staff_trim_lots(flower_id uuid primary key,completed_at timestamptz);
   CREATE FUNCTION public.kq_storage_settle(jsonb,timestamptz) RETURNS jsonb LANGUAGE sql AS 'SELECT $1';
   CREATE FUNCTION public.kq_storage_condition(jsonb,numeric,timestamptz) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{"qualityDelta":0}''::jsonb';
   CREATE TABLE public.fixture_clock(t timestamptz); INSERT INTO public.fixture_clock VALUES('2026-12-11 19:59Z');
   CREATE FUNCTION public.kq_fixture_now() RETURNS timestamptz LANGUAGE sql STABLE AS 'SELECT t FROM public.fixture_clock';
   INSERT INTO public.kq_seasons VALUES('S1','active','2026-01-01','2026-01-01',NULL,NULL);
  `);
  await db.exec(read("20261205001400_kq_lot_league.sql"));
  await db.exec("UPDATE public.kq_lot_league_settings SET enabled_from='2026-12-10 20:00Z'");
  await db.exec(read("20261211173000_kq_lot_league_evening.sql").replaceAll("now()","public.kq_fixture_now()"));
  const add=async(n:number,readyAt:string,owner=n)=>{
   await db.query("INSERT INTO auth.users VALUES($1) ON CONFLICT DO NOTHING",[id(owner)]);
   const stats={appearance:85,aroma:85,vigor:85,mastery:85,regularity:85};
   await db.query("INSERT INTO public.kq_flowers VALUES($1,$2,'Lot',2,$3)",[id(n),id(owner),JSON.stringify(stats)]);
   await db.query("INSERT INTO public.kq_storage_lots VALUES($1,$2)",[id(n),JSON.stringify({preJury:true,readyAt,baseline:{juryScore:8}})]);
  };
  for(let n=1;n<=20;n++)await add(n,"2026-12-11T19:58:00Z");
  await add(21,"2026-12-11T20:00:00Z");
  const tick=async(t:string)=>db.query("UPDATE public.fixture_clock SET t=$1",[t]);
  const admit=async()=>Number((await db.query<{n:number}>("SELECT public.rpc_kq_lot_league_freeze() n")).rows[0].n);
  const count=async()=>Number((await db.query<{n:number}>("SELECT count(*) n FROM public.kq_lot_league_matches")).rows[0].n);
  expect(await admit()).toBe(0);
  await tick("2026-12-11T20:00:00Z");
  expect(await admit()).toBe(20);
  expect(await count()).toBe(190);
  expect((await db.query<{n:number}>("SELECT jsonb_array_length(public.rpc_kq_lot_league_pending(1000)) n")).rows[0].n).toBe(150);
  expect(await admit()).toBe(0);
  await tick("2026-12-13T00:10:00Z"); // Late invocation still processes the prior evening.
  expect(await admit()).toBe(1);
  expect(await count()).toBe(190);
  await add(22,"2026-12-13T19:00:00Z",1); await add(23,"2026-12-13T19:00:00Z",1);
  await tick("2026-12-13T20:00:00Z");
  expect(await admit()).toBe(2);
  expect(await count()).toBe(190); // no same-owner games or carry-over
  expect(await admit()).toBe(0);
  expect((await db.query<{n:number}>("SELECT count(*)::int n FROM public.kq_lot_league_entries WHERE paris_day='2026-12-11'")).rows[0].n).toBe(20);
  await add(24,"2027-07-11T18:58:00Z");
  await tick("2027-07-11T18:59:00Z");
  expect(await admit()).toBe(0);
  await tick("2027-07-11T19:00:00Z");
  expect(await admit()).toBe(1);
  expect(await count()).toBe(190);
 }finally{await db.close();}
},30_000);
