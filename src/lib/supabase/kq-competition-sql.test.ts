import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";

const db = new PGlite();
const a = randomUUID(), b = randomUUID(), c = randomUUID();
const one = randomUUID(), two = randomUUID();
const prepare = (buddie: string, day: string) => JSON.stringify({ phase: "prepare", varietyCode: buddie, varietyName: buddie, challengeDayKey: day });
const complete = (buddie: string) => JSON.stringify({ phase: "complete", varietyCode: buddie });
const result = JSON.stringify({ score: 6, stats: { appearance: 60, aroma: 55, vigor: 65, mastery: 60, regularity: 70 } });
let day: string;
async function get<T>(sql: string, params: unknown[] = []) {
  return (await db.query<{ value: T }>(sql, params)).rows[0].value;
}
const start = (id: string, owner: string, mode: string, key: string, signature: string, buddy = "HH2026-001", targetDay = day) =>
  get<string>("select public.rpc_kq_competition_start($1,$2,$3,$4,$5,$6,$7::jsonb) value", [id,owner,mode,key,signature,buddy,prepare(buddy,targetDay)]);
const move = (owner: string, id: string, key: string, signature: string, revision: number, done: boolean, submit = false, buddy = "HH2026-001") =>
  get<string>("select public.rpc_kq_competition_move($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8) value", [owner,id,key,signature,revision,done ? complete(buddy) : prepare(buddy,day),done ? result : null,submit]);

beforeAll(async () => {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(readFileSync("supabase/migrations/20261215221000_kq_competition.sql", "utf-8"));
  day = await get<string>("select ((clock_timestamp() at time zone 'Europe/Paris' - interval '21 hours')::date + 1)::text value");
});
afterAll(() => db.close());

test("contrôle les accès directs et ne laisse les commandes qu'au service", async () => {
  for (const role of ["anon","authenticated"]) {
    expect(await get<boolean>("select has_table_privilege($1,'public.kq_competition_attempts','SELECT') value",[role])).toBe(false);
    expect(await get<boolean>("select has_function_privilege($1,'public.rpc_kq_competition_pending(integer)','EXECUTE') value",[role])).toBe(false);
  }
  expect(await get<boolean>("select has_table_privilege('service_role','public.kq_competition_attempts','INSERT') value")).toBe(false);
});

test("lance deux joueurs séparés, un reçu par commande et aucune mutation étrangère", async () => {
  const key = randomUUID(), moved = randomUUID();
  expect(await start(one,a,"ranked",key,"start")).toBe("ok");
  expect(await start(randomUUID(),a,"ranked",key,"start")).toBe("ok");
  expect(await start(randomUUID(),a,"ranked",key,"different")).toBe("conflict");
  expect(await start(randomUUID(),a,"ranked",randomUUID(),"second")).toBe("already_started");
  expect(await start(two,b,"ranked",randomUUID(),"start")).toBe("ok");
  expect(await start(randomUUID(),c,"ranked",randomUUID(),"start","HH2026-001","2000-01-01")).toBe("expired");
  expect(await move(b,one,randomUUID(),"foreign",0,true)).toBe("not_found");
  expect(await move(a,one,moved,"finish",0,true)).toBe("ok");
  expect(await move(a,one,moved,"finish",0,true)).toBe("ok");
  expect(await move(a,one,randomUUID(),"stale",0,true)).toBe("conflict");
  expect(await move(a,one,randomUUID(),"submit",1,false,true)).toBe("ok");
  expect(await move(a,one,randomUUID(),"alter",2,true)).toBe("conflict");
  expect(await move(b,two,randomUUID(),"finish",0,true)).toBe("ok");
  expect(await move(b,two,randomUUID(),"submit",1,false,true)).toBe("ok");
  expect(await get("select rpc_kq_competition_pending(150) value")).toEqual([]);
});

test("clôture avant le duel, rattrape une seule paire et rend le classement réel", async () => {
  await db.query("update public.kq_competition_attempts set day=day-1 where id in ($1,$2)",[one,two]);
  expect(await move(a,one,randomUUID(),"late",2,false)).toBe("expired");
  const pairs = await get<Array<{season:string;tieVersion:number;a:{id:string};b:{id:string}}>>("select rpc_kq_competition_pending(150) value");
  expect(pairs).toHaveLength(1);
  const x = pairs[0];
  expect([x.a.id,x.b.id]).toEqual([one,two].sort());
  const settled = { ...x,a:x.a.id,b:x.b.id,winner:one,rounds:[{},{},{}] };
  expect(await get("select rpc_kq_competition_write($1) value",[JSON.stringify([{...settled,winner:c}])])).toBe(0);
  expect(await get("select rpc_kq_competition_write($1) value",[JSON.stringify([settled])])).toBe(1);
  expect(await get("select rpc_kq_competition_write($1) value",[JSON.stringify([settled])])).toBe(0);
  expect(await get("select rpc_kq_competition_pending(150) value")).toEqual([]);
  expect(await get("select rpc_kq_competition_ranking($1,$2) value",[a,"2000-01-01"])).toEqual([
    { owner_id:a,wins:1,duels:1,rank:1 },{ owner_id:b,wins:0,duels:1,rank:2 },
  ]);
});

test("rotation classée indépendante et entraînement sans rotation", async () => {
  expect(await start(randomUUID(),a,"ranked",randomUUID(),"repeat")).toBe("rotation");
  expect(await start(randomUUID(),a,"ranked",randomUUID(),"switch","HH2026-002")).toBe("ok");
  expect(await start(randomUUID(),a,"practice",randomUUID(),"practice")).toBe("ok");
  expect(await start(randomUUID(),a,"practice",randomUUID(),"duplicate")).toBe("already_started");
});

test("A, B, C puis A, même en abandonnant sans inscrire de score", async () => {
  const owner = randomUUID();
  const attempt = (buddy: string) => start(randomUUID(), owner, "ranked", randomUUID(), "abandon", buddy);
  const age = () => db.query("update public.kq_competition_attempts set day=day-1, created_at=created_at-interval '1 day' where owner_id=$1 and mode='ranked'", [owner]);
  expect(await attempt("A")).toBe("ok");
  await age();
  expect(await start(randomUUID(),owner,"practice",randomUUID(),"free","A")).toBe("ok");
  expect(await attempt("A")).toBe("rotation");
  expect(await attempt("B")).toBe("ok");
  await age();
  expect(await attempt("A")).toBe("rotation");
  expect(await attempt("C")).toBe("ok");
  await age();
  expect(await attempt("A")).toBe("ok");
});
