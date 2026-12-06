import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect,test } from "vitest";
import { getKqPayrollClock,getKqPayrollPeriodFraction } from "./kanab-quest-payroll-clock";
import { getKqStaffCalendar, getKqStaffGameDayStart } from "./kanab-quest-staff";

const H=3_600_000;
const hired=Date.parse("2026-10-24T22:00:00Z");
const cutover=hired+96*H;
const iso=(ms:number)=>new Date(ms).toISOString();

test("une paie non échue est recalée sans nouveau débit à la bascule",()=>{
  const moving=getKqPayrollClock(hired+120*H,cutover,cutover,false);
  expect(moving.months).toBe(0);
  expect(moving.firstAt).toBe(cutover+8*H);
  expect(getKqPayrollPeriodFraction(hired,moving.firstAt,cutover)).toBe(1);
  expect(getKqPayrollClock(hired+120*H,moving.firstAt-1,cutover,false).months).toBe(0);
  expect(getKqPayrollClock(hired+120*H,moving.firstAt,cutover,false).nextPayrollAt).toBe(moving.firstAt+40*H);
  expect(getKqPayrollClock(moving.firstAt+40*H,moving.firstAt,cutover,true).months).toBe(0);
});

test("une paie en retard conserve sa date ; le solde de fin de contrat reste au prorata du mois de jeu",()=>{
  const first=hired+20*H;
  expect(getKqPayrollClock(first,cutover,cutover,false).firstAt).toBe(first);
  expect(getKqPayrollClock(first,cutover,cutover,false).months).toBe(1);
  expect(getKqPayrollPeriodFraction(cutover,cutover+20*H,cutover)).toBe(0.5);
});

test("les jours de travail ne sautent pas de numéro à la bascule ni à travers le changement d’heure",async()=>{
  const db=new PGlite();
  try{
    await db.exec("create role anon; create role authenticated; create role service_role;");
    const sql=await readFile(new URL("../../supabase/migrations/20261205001600_kq_culture_play_windows.sql",import.meta.url),"utf8");
    await db.exec(sql.slice(0,sql.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    await db.exec("set time zone 'Europe/Paris'");
    for(const now of [cutover-1,cutover,cutover+4_800_000-1,cutover+4_800_000]){
      const ts=getKqStaffCalendar(iso(hired),iso(now),cutover);
      const query=await db.query<{day:number;next:Date}>(`
        SELECT (floor(t/14400)+1)::integer AS day,
        kq_game_elapsed_deadline($1,(floor(t/14400)+1)*14400,$3) AS next
        FROM kq_game_elapsed_seconds($1,$2,$3) t`,[iso(hired),iso(now),iso(cutover)]);
      expect(query.rows[0].day).toBe(ts.day);
      expect(new Date(query.rows[0].next).toISOString()).toBe(ts.nextDayAt);
    }
  }finally{await db.close();}
});

test("le registre SQL et Personnel utilisent les mêmes jours avant et après la bascule",async()=>{
  const db=new PGlite();
  const id="00000000-0000-4000-8000-000000000001";
  const origin=hired+H;
  const cut=hired+2*H;
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL);
      CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY, business_started_at timestamptz NOT NULL);
      CREATE FUNCTION public.kq_staff_snapshot(p_user uuid) RETURNS jsonb
      LANGUAGE sql AS 'SELECT jsonb_build_object(''context'',jsonb_build_object(''businessStartedAt'',business_started_at)) FROM public.kq_commerce_accounts WHERE user_id=p_user';
    `);
    const src=await readFile(new URL("../../supabase/migrations/20261205001600_kq_culture_play_windows.sql",import.meta.url),"utf8");
    await db.exec(src.slice(0,src.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    const migration=await readFile(new URL("../../supabase/migrations/20261205001800_kq_clock_workday.sql",import.meta.url),"utf8");
    await db.exec(migration);
    await db.query("INSERT INTO kq_equipment_wallets VALUES ($1,$2)",[id,iso(hired)]);
    await db.query("INSERT INTO kq_commerce_accounts VALUES ($1,$2)",[id,iso(origin)]);
    const read=async(now:number)=>(await db.query<{day:number; payload:{context:{gameClockCutoverAt?:string}}}>(
      "SELECT public.kq_player_work_day($1,$2) AS day, public.kq_staff_snapshot($1) AS payload",[id,iso(now)]
    )).rows[0];
    const snapshot=await read(cut+H);
    expect(snapshot.day).toBe(1);
    expect(snapshot.payload.context).not.toHaveProperty("gameClockCutoverAt");
    await db.query("INSERT INTO kq_game_clock_policy(singleton,cutover_at) VALUES (true,$1)",[iso(cut)]);
    const context={businessStartedAt:iso(origin),gameClockCutoverAt:iso(cut)};
    expect(getKqStaffGameDayStart(context,2)).toBe(iso(cut+H));
    expect(getKqStaffGameDayStart(context,3)).toBe(iso(cut+H+4_800_000));
    for (const now of [cut-1,cut,cut+H-1,cut+H,cut+H+4_800_000]) {
      const row=await read(now);
      expect(row.day).toBe(getKqStaffCalendar(iso(origin),iso(now),cut).day);
      expect(Date.parse(row.payload.context.gameClockCutoverAt!)).toBe(cut);
    }
    await expect(db.exec("SET ROLE service_role; SELECT public.kq_staff_snapshot(NULL);")).rejects.toThrow("permission denied");
  } finally { await db.close(); }
});
