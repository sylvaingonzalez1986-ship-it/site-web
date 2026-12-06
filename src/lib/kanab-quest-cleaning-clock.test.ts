import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

const load = (name: string) => readFile(new URL("../../supabase/migrations/" + name, import.meta.url), "utf8");
const extract = (sql: string, start: string, finish: string) => {
  const index = sql.indexOf(start), end = sql.indexOf(finish, index + start.length);
  if (index < 0 || end < 0) throw new Error("Fonction de recette introuvable");
  return sql.slice(index, end);
};
test("une serpillière ×3 dure 200 s mais réserve une heure, même avec un reçu historique", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY, created_at timestamptz NOT NULL);
      CREATE TABLE kq_commerce_accounts(user_id uuid PRIMARY KEY, business_started_at timestamptz NOT NULL);
      CREATE TABLE kq_staff_accounts(user_id uuid PRIMARY KEY,state jsonb,revision integer DEFAULT 0,updated_at timestamptz);
      CREATE TABLE kq_processing_jobs(user_id uuid,segments jsonb);
      CREATE FUNCTION public.kq_staff_snapshot(p_user uuid) RETURNS jsonb
      LANGUAGE sql AS 'SELECT jsonb_build_object(''context'',jsonb_build_object(''businessStartedAt'',business_started_at)) FROM public.kq_commerce_accounts WHERE user_id=p_user';
      CREATE TABLE test_work_receipt(user_id uuid,hours numeric);
      CREATE FUNCTION public.kq_player_work_charge(p_user uuid,hours numeric) RETURNS void
      LANGUAGE sql AS 'INSERT INTO public.test_work_receipt VALUES (p_user,hours)';
    `);
    const warehouse = await load("20261121001000_kq_warehouse_preparations.sql");
    await db.exec(warehouse.slice(0, warehouse.indexOf("CREATE TABLE public.kq_warehouse_irrigation_programs")) + "COMMIT;");
    await db.exec("ALTER TABLE kq_warehouse_cleaning_work ADD COLUMN care_status text; CREATE FUNCTION public.kq_warehouse_care_rules() RETURNS jsonb LANGUAGE sql AS 'SELECT ''{\"workHours\":1}''::jsonb';");
    const schedule = await load("20261121001210_kq_cleaning_work_schedule.sql");
    await db.exec("CREATE FUNCTION public.kq_team_work_before_cleaning(uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT ''[]''::jsonb';");
    const team = extract(schedule,"CREATE FUNCTION public.kq_team_work_receipts","CREATE FUNCTION public.kq_validate_new_work_during_cleaning")
      .replace("extract(epoch FROM ends_at-starts_at)/600", "CASE WHEN care_status IS NULL THEN extract(epoch FROM ends_at-starts_at)/600 ELSE (public.kq_warehouse_care_rules()->>'workHours')::numeric END");
    await db.exec(extract(warehouse,"CREATE FUNCTION public.kq_warehouse_cleaning_status","CREATE FUNCTION public.kq_warehouse_preparation_quote_key"));
    await db.exec(extract(await load("20261121001010_kq_warehouse_preparation_commands.sql"),"CREATE FUNCTION public.kq_warehouse_book_cleaning","CREATE FUNCTION public.kq_warehouse_prepare_irrigation"));
    const clock = await load("20261205001600_kq_culture_play_windows.sql");
    await db.exec(clock.slice(0,clock.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    await db.exec(await load("20261205001800_kq_clock_workday.sql"));
    await db.exec(team);
    await db.exec(extract(await load("20261205001900_kq_clock_staff_contracts.sql"),"CREATE FUNCTION public.kq_staff_effective_contract_end","CREATE OR REPLACE FUNCTION public.kq_staff_contract_available_at"));
    await db.exec(await load("20261205002100_kq_clock_cleaning.sql"));
    const user = "00000000-0000-4000-8000-000000000001";
    await db.query("INSERT INTO kq_equipment_wallets VALUES ($1,now()-interval '30 min')",[user]);
    await db.query("INSERT INTO kq_warehouse_input_stock VALUES ($1,'WAREHOUSE-MOP',1)",[user]);
    await db.query("INSERT INTO kq_warehouse_cleaning_work VALUES ($1,'00000000-0000-4000-8000-000000000002','vacuum','player',now()-interval '17 min',now()-interval '12 min',NULL)",[user]);
    await db.exec("INSERT INTO kq_game_clock_policy(cutover_at) VALUES(now()-interval '10 minutes')");
    await db.query("SELECT public.kq_warehouse_book_cleaning($1,'00000000-0000-4000-8000-000000000003','mop','player',created_at,now()) FROM public.kq_equipment_wallets WHERE user_id=$1",[user]);
    const row=(await db.query<{durations:number[]; work:number; receipts:Array<{hours:number}>}>(`
      SELECT
        (SELECT jsonb_agg(extract(epoch FROM ends_at-starts_at) ORDER BY starts_at) FROM kq_warehouse_cleaning_work WHERE user_id=$1) durations,
        (SELECT hours::double precision FROM test_work_receipt WHERE user_id=$1) work,
        public.kq_team_work_receipts($1) receipts
    `,[user])).rows[0];
    expect(row.durations).toEqual([300,200]);
    expect(row.work).toBe(1);
    expect(row.receipts.map(x=>x.hours)).toEqual([.5,1]);
  } finally { await db.close(); }
});
