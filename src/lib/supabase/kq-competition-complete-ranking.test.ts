import { competitionClock } from "../kq-competition-clock";
import type { CompetitionEntry } from "../kq-competition-contract";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";

const db = new PGlite();
const addRanking = () => db.exec(readFileSync("supabase/migrations/20261218180000_kq_competition_entries.sql", "utf8"));
const ownerPrefix = "00000000-0000-0000-0000-";
const player = (index: number) => ownerPrefix + String(index).padStart(12, "0");
const closedDay = "2026-01-02";
const get = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(sql, args)).rows[0].value;
type Pair = { a: { id: string }; b: { id: string }; season: string; tieVersion: number };
const pending = () => get<Pair[]>("select public.rpc_kq_competition_pending(150) value");
const write = (pairs: Pair[]) => get<number>("select public.rpc_kq_competition_write($1::jsonb) value", [JSON.stringify(pairs.map(p => ({
  a: p.a.id, b: p.b.id, winner: p.a.id, season: p.season, tieVersion: p.tieVersion, rounds: [{}, {}, {}],
})))]);
const ranking = (index = 1, from = "2026-01-01") => get<{ entries: CompetitionEntry[]; calculating: boolean; ranking: Array<{ owner_id: string; wins: number; duels: number; rank: number }> }>(
  "select public.rpc_kq_competition_complete_ranking($1::uuid, $2::date) value", [player(index), from]);

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(readFileSync("supabase/migrations/20261215221000_kq_competition.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/20261216115049_kq_competition_complete_ranking.sql", "utf8"));
  await addRanking();
  await addRanking();
}, 20000);
afterAll(() => db.close());

async function register(day: string, index: number, submitted: boolean, mode = "ranked") {
  await db.query("insert into public.kq_competition_attempts(id,owner_id,mode,day,buddie_code,state,result,submitted_at) values ($1,$2,$3,$4,'HH2026-001',$5::jsonb,$6::jsonb,case when $7::boolean then $4::date::timestamp else null end)",
    [randomUUID(), player(index), mode, day, JSON.stringify({ phase: "complete", varietyName: "Témoin" }), JSON.stringify({ score: 6, stats: {} }), submitted]);
}

test("un cycle de 153 paires ne touche pas au classement avant son dernier lot", async () => {
  await register("2026-01-01", 100, true);
  await register("2026-01-01", 101, true);
  expect(await write(await pending())).toBe(1);
  const old = await ranking();
  expect(old).toMatchObject({ calculating: false, entries: [] });
  expect((await ranking(100)).entries).toEqual([{day:"2026-01-01",status:"complete",duels:1}]);
  expect(old.ranking).toHaveLength(2);

  for (let i = 1; i <= 18; i++) await register(closedDay, i, true);
  await register(closedDay, 19, false);
  await register(closedDay, 20, false, "practice");
  await register("2026-01-03", 21, true);
  const first = await pending();
  expect(first).toHaveLength(150);
  expect(await write(first)).toBe(150);
  expect(await ranking()).toEqual({ calculating: true, ranking: old.ranking, entries:[{day:closedDay,status:"calculating",duels:0}] });
  expect((await ranking(21)).entries).toEqual([{day:"2026-01-03",status:"alone",duels:0}]);
  expect(await write(first)).toBe(0);
  const last = await pending();
  expect(last).toHaveLength(3);
  expect(await write(last)).toBe(3);
  const final = await ranking();
  expect(final.calculating).toBe(false);
  expect(final.entries).toEqual([{day:closedDay,status:"complete",duels:17}]);
  expect(final.ranking).toHaveLength(20);
  expect(final.ranking.filter(row => row.duels === 17)).toHaveLength(18);
  expect(final.ranking.filter(row => row.duels === 1)).toEqual(old.ranking.map(row => ({ ...row, rank: expect.any(Number) })));
  expect(await pending()).toEqual([]);
});

test("l’API du classement final est réservée au service", async () => {
  for (const role of ["anon", "authenticated", "service_role"]) {
    expect(await get<boolean>("select has_function_privilege($1,'public.rpc_kq_competition_complete_ranking(uuid,date)','EXECUTE') value", [role])).toBe(role === "service_role");
  }
});

test("sept journées dans la fenêtre et seule l’inscription du joueur pour la huitième", async () => {
  for (let i=1;i<=8;i++) {
    await register(`2026-02-0${i}`, 31, true);
    await register(`2026-02-0${i}`, 32, true);
  }
  expect(await write(await pending())).toBe(8);
  const from = competitionClock(new Date("2026-02-07T20:01:00Z")).rankingFrom;
  const snapshot = await ranking(31, from);
  expect(snapshot.ranking.map(row => row.duels)).toEqual([7,7]);
  expect(snapshot.entries[0]).toEqual({day:"2026-02-08",status:"registered",duels:0});
  expect(snapshot.entries.at(-1)).toEqual({day:"2026-02-01",status:"complete",duels:1});
  expect((await ranking(33,from)).entries).toEqual([]);
});

test("100 inscrits, 4950 paires et aucune position avant le dernier verdict", async () => {
  const day = "2026-03-01";
  for (let i=1;i<=100;i++) await register(day,i,true);
  await db.exec(`insert into public.kq_competition_duels(day,version,a,b,winner,rounds)
    select a.day,1,a.id,b.id,a.id,'[]'::jsonb from public.kq_competition_attempts a
    join public.kq_competition_attempts b on b.day=a.day and a.id<b.id
    where a.day='${day}' limit 4949`);
  expect(await ranking(1,day)).toEqual({calculating:true,ranking:[],entries:[{day,status:"calculating",duels:0}]});
  expect(await write(await pending())).toBe(1);
  const final = await ranking(1,day);
  expect(final.calculating).toBe(false);
  expect(final.entries).toEqual([{day,status:"complete",duels:99}]);
  expect(final.ranking.find(row => row.owner_id === player(1))?.duels).toBe(99);
});

test("à fréquentation variable les victoires cumulées priment sur le taux", async () => {
  const day = "2026-04-01";
  for (const index of [1,2,3,4]) await register(day,index,true);
  for (const index of [5,6]) await register("2026-04-02",index,true);
  await db.exec(`insert into public.kq_competition_duels(day,version,a,b,winner,rounds)
    select a.day,1,a.id,b.id, case when a.owner_id < b.owner_id then a.id else b.id end, '[]'::jsonb
    from public.kq_competition_attempts a join public.kq_competition_attempts b on b.day=a.day and a.id<b.id
    where a.day>='${day}'`);
  const result = await ranking(1,day);
  const stats = (id:number) => result.ranking.find(row => row.owner_id === player(id));
  expect(stats(2)).toMatchObject({wins:2,duels:3,rank:2});
  expect(stats(5)).toMatchObject({wins:1,duels:1,rank:3});
  expect(stats(3)).toMatchObject({wins:1,duels:3,rank:4});
});
