import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "vitest";
import { getKqBuddieCultivationProfile } from "./kanab-quest-buddie-cultivation";
import { getKqBusinessClock } from "./kanab-quest-business";
import { accelerateKqCultureCycle, createKqCultureCycle, getKqCultureEventWindow, getKqCultureCycleView, isKqCultureCycle } from "./kanab-quest-culture-cycle";
import { assertKqCultureCycleAction, getKqCultureCycleBoundary, recordKqCultureCycleAction } from "./kanab-quest-culture-cycle-engine";
import { resolveKqStage, rollKqDice, startKqGame, type KqGameState } from "./kanab-quest-game";
import { KQ_FAST_GAME_DAY_MS, kqAccelerateDeadline, kqGameDeadlineMs, kqGameElapsedMs } from "./kanab-quest-game-clock";
import { encodeKqSave, parseKqGameSave } from "./kanab-quest-persistence";

const H = 3_600_000;
const origin = "2026-01-02T03:04:05.000Z";
const plantedAt = Date.parse(origin);
const buddie = "HH2026-003";
const profile = getKqBuddieCultivationProfile(buddie, 2);
const iso = (ms: number) => new Date(ms).toISOString();
const plant = (accelerated: boolean) => ({
  ...startKqGame(901, { varietyCode: buddie, cultivationProfile: profile, deckCodes: [] }),
  cultureCycle: createKqCultureCycle({ profile, businessStartedAt: origin, plantedAt, accelerated }),
});
function settle(state: KqGameState, now: number): KqGameState {
  for (let i=0;i<11;i++) {
    const boundary = getKqCultureCycleBoundary(state, now);
    if (!boundary) return state;
    state = boundary.state;
  }
  throw new Error("Transition non bornée");
}
function play(state: KqGameState, at: number) {
  assertKqCultureCycleAction(state, "roll", at);
  const rolled = rollKqDice(state);
  return recordKqCultureCycleAction(rolled, resolveKqStage(rolled), "resolve", at);
}

test("les cinq jalons accélèrent sans changer de date relative ni fusionner deux étapes", () => {
  const legacy = plant(false).cultureCycle;
  const fast = plant(true).cultureCycle;
  fast.events.forEach((event, i) => {
    expect(Date.parse(event.opensAt)-plantedAt).toBe((Date.parse(legacy.events[i].opensAt)-plantedAt)/3);
    expect(isKqCultureCycle(fast)).toBe(true);
    const window = getKqCultureEventWindow(fast, i);
    expect(window.closesAt-window.opensAt).toBeGreaterThanOrEqual(24*H);
  });
  expect(getKqCultureCycleView(fast, plantedAt+KQ_FAST_GAME_DAY_MS).ageDays).toBe(1);
});

test("une croissance biologiquement prête attend le dé précédent puis reste jouable 24 h", () => {
  const initial = plant(true);
  const install = getKqCultureEventWindow(initial.cultureCycle, 0);
  const growth = Date.parse(initial.cultureCycle.events[1].opensAt);
  expect(growth).toBeLessThan(install.closesAt);
  expect(getKqCultureCycleView(initial.cultureCycle, growth).events[1].status).toBe("upcoming");
  const playedAt = install.closesAt-1;
  const firstPlayed = play(settle(initial, playedAt), playedAt);
  const second = settle(firstPlayed, playedAt);
  expect(second.stageIndex).toBe(1);
  expect(second.cultureCycle!.events[1].openedAt).toBe(iso(playedAt));
  expect(second.cultureCycle!.events[1].closesAt).toBe(iso(playedAt+24*H));
  expect(second.cultureCycle!.events[1].opensAt).toBe(iso(growth));
  expect(() => assertKqCultureCycleAction(second, "roll", playedAt+24*H-1)).not.toThrow();
  expect(() => assertKqCultureCycleAction(second, "roll", playedAt+24*H)).toThrow();
  expect(parseKqGameSave(encodeKqSave(second))).toEqual(second);
});

test("le rattrapage hors ligne ne crée pas de nouveaux délais à chaque reconnexion", () => {
  const initial = plant(true);
  let incremental: KqGameState = initial;
  for (let hour=0;hour<=200;hour++) incremental = settle(incremental, plantedAt+hour*H);
  const afterAbsence = settle(initial, plantedAt+200*H);
  expect(afterAbsence).toEqual(incremental);
  expect(afterAbsence.cultureCycle!.events.every(e => e.status === "expired")).toBe(true);
  expect(afterAbsence.history).toHaveLength(5);
  expect(afterAbsence.history.every(x => x.expired)).toBe(true);
});

test("la migration conserve un dé ouvert, les acquis et est idempotente", () => {
  const original = plant(false);
  const first = play(settle(original, Date.parse(original.cultureCycle.events[0].opensAt)), Date.parse(original.cultureCycle.events[0].opensAt));
  const now = Date.parse(original.cultureCycle.events[1].opensAt)+H;
  const open = settle(first, now);
  const migrated = accelerateKqCultureCycle(open.cultureCycle!, now);
  expect(migrated.events[0]).toEqual(open.cultureCycle!.events[0]);
  expect(migrated.events[1]).toEqual(open.cultureCycle!.events[1]);
  expect(migrated.events[2].opensAt).toBe(iso(kqAccelerateDeadline(Date.parse(open.cultureCycle!.events[2].opensAt),now)));
  expect(accelerateKqCultureCycle(migrated, now+H)).toBe(migrated);
  expect(parseKqGameSave(encodeKqSave({...open,cultureCycle:migrated}))).not.toBeNull();
  expect(getKqCultureCycleView(open.cultureCycle!,now).ageDays).toBe(getKqCultureCycleView(migrated,now).ageDays);
});

test("le mois accélère sans saut de date ni des journées comptées avant la création", () => {
  const cut = plantedAt+23*4*H+H;
  expect(getKqBusinessClock(origin,cut,cut)).toMatchObject({ day:24,month:1,nextDayAt:iso(cut+H) });
  expect(getKqBusinessClock(origin,cut+H,cut)).toMatchObject({day:25,month:1});
  expect(getKqBusinessClock(iso(cut),cut+40*H-1,cut).month).toBe(1);
  expect(getKqBusinessClock(iso(cut),cut+40*H,cut).month).toBe(2);
  expect(getKqBusinessClock(iso(cut+5*H),cut+5*H,cut).day).toBe(1);
});

test("PostgreSQL et le moteur TypeScript calculent la même ouverture et la même clôture", async () => {
  const migration = await readFile(new URL("../../supabase/migrations/20261205001600_kq_culture_play_windows.sql",import.meta.url),"utf8");
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role;");
    await db.exec(migration.slice(0,migration.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    const cut = plantedAt+23*4*H+H;
    for (const [from, anchor, at] of [
      [plantedAt, cut, cut-1], [plantedAt, cut, cut+H], [cut+H, cut, cut+24*H], [plantedAt, null,cut+24*H],
    ] as const) {
      const expectedElapsed = kqGameElapsedMs(from,at,anchor ?? undefined);
      const sql = await db.query<{elapsed:number,deadline:Date}>(`
        SELECT public.kq_game_elapsed_seconds($1,$2,$3)::float8 AS elapsed,
               public.kq_game_elapsed_deadline($1,$4,$3) AS deadline`,
        [iso(from),iso(at),anchor === null ? null : iso(anchor),120*3600]);
      expect(Math.round(sql.rows[0].elapsed*1000)).toBe(expectedElapsed);
      expect(new Date(sql.rows[0].deadline).getTime()).toBe(kqGameDeadlineMs(from,120*H,anchor ?? undefined));
    }
    const a=plant(true);
    const afterFirst = play(settle(a,getKqCultureEventWindow(a.cultureCycle,0).closesAt-1),
      getKqCultureEventWindow(a.cultureCycle,0).closesAt-1).cultureCycle!;
    for (const cycle of [a.cultureCycle,plant(false).cultureCycle, afterFirst]) {
      for (let i=0;i<5;i++) {
        const sql = await db.query<{open_at:Date,close_at:Date}>("select * from kq_culture_event_window($1::jsonb,$2::integer)",[JSON.stringify(cycle),i]);
        expect({ opensAt:new Date(sql.rows[0].open_at).getTime(),closesAt:new Date(sql.rows[0].close_at).getTime() }).toEqual(getKqCultureEventWindow(cycle,i));
      }
    }
  } finally { await db.close(); }
});

test("la transaction SQL refuse une clôture falsifiée et persiste le dé suivant avec ses 24 h", async () => {
  const migration = async (name: string) => readFile(new URL(`../../supabase/migrations/${name}`,import.meta.url),"utf8");
  const baseline = await migration("20261201001100_kq_culture_calendar.sql");
  const patch = await migration("20261205001600_kq_culture_play_windows.sql");
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create table kq_runs (id uuid primary key,user_id uuid,status text,campaign_id uuid,state jsonb,
        started_at timestamptz,updated_at timestamptz,warehouse_water_at timestamptz);
      create table kq_warehouse_layouts (user_id uuid,state jsonb);
      create table kq_equipment_wallets (user_id uuid,created_at timestamptz);
      create table kq_commerce_accounts (user_id uuid,business_started_at timestamptz);
    `);
    await db.exec(baseline);
    await db.exec(patch);
    const a=plant(true);
    const late=getKqCultureEventWindow(a.cultureCycle,0).closesAt-1;
    const before=play(settle(a,late),late);
    const transition=getKqCultureCycleBoundary(before,late)!;
    const user="00000000-0000-0000-0000-000000000001";
    const run="00000000-0000-0000-0000-000000000002";
    await db.query("insert into kq_runs values ($1,$2,'active',null,$3,$4,$4,null)",[run,user,JSON.stringify(before),origin]);
    const legacy = plant(false);
    const legacyRun="00000000-0000-0000-0000-000000000003";
    const cutover=Date.parse(legacy.cultureCycle.events[0].opensAt)+30*60_000;
    await db.query("insert into kq_runs values ($1,$2,'active',null,$3,$4,$4,null)",[legacyRun,user,JSON.stringify(legacy),origin]);
    await db.query("insert into kq_game_clock_policy(cutover_at) values ($1)",[iso(cutover)]);
    const snapshot=await db.query<{clock:{pending:Array<{id:string}>,cutoverAt:string}}>(
      "select rpc_kq_culture_cycle_clock($1) as clock",[user]);
    expect(snapshot.rows[0].clock.pending.map(x=>x.id)).toContain(legacyRun);
    expect(new Date(snapshot.rows[0].clock.cutoverAt).getTime()).toBe(cutover);
    const retimed=await db.query<{result:{state:KqGameState}}>(
      "select rpc_kq_settle_culture_cycle($1,$2,$3,'retime',0,$4,$5) as result",
      [user,legacyRun,origin,iso(cutover),JSON.stringify(legacy)]);
    expect(retimed.rows[0].result.state.cultureCycle).toEqual(accelerateKqCultureCycle(legacy.cultureCycle,cutover));
    const cmd = "select rpc_kq_settle_culture_cycle($1,$2,$3,$4,$5,$6,$7) as result";
    const args = [user,run,origin,transition.kind,transition.index,transition.at];
    const invalid=structuredClone(transition.state);
    invalid.cultureCycle!.events[1].closesAt=iso(late+H);
    await expect(db.query(cmd,[...args,JSON.stringify(invalid)])).rejects.toThrow("kq_cycle_boundary");
    const result=await db.query<{result:{state:KqGameState}}>(cmd,[...args,JSON.stringify(transition.state)]);
    const after=result.rows[0].result.state;
    expect(after.cultureCycle!.events[1].openedAt).toBe(iso(late));
    expect(after.cultureCycle!.events[1].closesAt).toBe(iso(late+24*H));
    expect(parseKqGameSave(encodeKqSave(after))).toEqual(after);
    expect((await db.query<{result:null}>(cmd,[...args,JSON.stringify(transition.state)])).rows[0].result).toBeNull();
  } finally { await db.close(); }
});
