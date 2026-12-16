import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";

const db = new PGlite();
const addRanking = () => db.exec(readFileSync("supabase/migrations/20261216115049_kq_competition_complete_ranking.sql", "utf8"));
const ownerPrefix = "00000000-0000-0000-0000-";
const player = (index: number) => ownerPrefix + String(index).padStart(12, "0");
const closedDay = "2026-01-02";
const get = async <T>(sql: string, args: unknown[] = []) => (await db.query<{ value: T }>(sql, args)).rows[0].value;
type Pair = { a: { id: string }; b: { id: string }; season: string; tieVersion: number };
const pending = () => get<Pair[]>("select public.rpc_kq_competition_pending(150) value");
const write = (pairs: Pair[]) => get<number>("select public.rpc_kq_competition_write($1::jsonb) value", [JSON.stringify(pairs.map(p => ({
  a: p.a.id, b: p.b.id, winner: p.a.id, season: p.season, tieVersion: p.tieVersion, rounds: [{}, {}, {}],
})))]);
const ranking = () => get<{ calculating: boolean; ranking: Array<{ owner_id: string; wins: number; duels: number; rank: number }> }>(
  "select public.rpc_kq_competition_complete_ranking($1::uuid, $2::date) value", [player(1), "2026-01-01"]);

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(readFileSync("supabase/migrations/20261215221000_kq_competition.sql", "utf8"));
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
  expect(old).toMatchObject({ calculating: false });
  expect(old.ranking).toHaveLength(2);

  for (let i = 1; i <= 18; i++) await register(closedDay, i, true);
  await register(closedDay, 19, false);
  await register(closedDay, 20, false, "practice");
  await register("2026-01-03", 21, true);
  const first = await pending();
  expect(first).toHaveLength(150);
  expect(await write(first)).toBe(150);
  expect(await ranking()).toEqual({ calculating: true, ranking: old.ranking });
  expect(await write(first)).toBe(0);
  const last = await pending();
  expect(last).toHaveLength(3);
  expect(await write(last)).toBe(3);
  const final = await ranking();
  expect(final.calculating).toBe(false);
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
