import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect,test } from "vitest";

const load=(name:string)=>readFile(new URL("../../supabase/migrations/"+name,import.meta.url),"utf8");
const h=3600000, iso=(ms:number)=>new Date(ms).toISOString();
const part=(source:string,start:string,end:string)=>{
  const left=source.indexOf(start), right=source.indexOf(end,left+start.length);
  if(left<0||right<0) throw new Error("Missing SQL test fixture anchor");
  return source.slice(left,right);
};

test("une facture climatique traverse la bascule au prorata, sans double débit",async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE kq_equipment_wallets(user_id uuid PRIMARY KEY,cash_cents integer);
      CREATE TABLE kq_business_ledger(user_id uuid,kind text,amount_cents integer,occurred_at timestamptz);
      CREATE TABLE kq_warehouse_layouts(user_id uuid PRIMARY KEY,state jsonb);
      CREATE FUNCTION public.kq_storage_climate_quote(jsonb) RETURNS jsonb
        LANGUAGE sql AS 'SELECT ''{"monthlyCostCents":150,"code":"SIM-STORAGE-CLIMATE-01","areaM2":1}''::jsonb';
    `);
    const old = await load("20261018000600_kq_postharvest_prices_and_climate_billing.sql");
    await db.exec(part(old,"CREATE TABLE public.kq_storage_climate_accounts","CREATE FUNCTION public.kq_storage_climate_invoice_accounting"));
    await db.exec(`CREATE FUNCTION public.kq_storage_climate_collect(p_user uuid,p_max integer,p_at timestamptz) RETURNS void
      LANGUAGE sql AS $charge$
       WITH due AS (SELECT id,remaining_cents FROM public.kq_storage_climate_invoices WHERE user_id=p_user AND remaining_cents>0),
       bills AS (UPDATE public.kq_storage_climate_invoices i SET remaining_cents=0,last_paid_at=p_at
          FROM due WHERE i.id=due.id RETURNING due.remaining_cents)
       UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-(SELECT COALESCE(sum(remaining_cents),0) FROM bills) WHERE user_id=p_user
      $charge$;`);
    await db.exec(part(old,"CREATE FUNCTION public.kq_storage_climate_settle_until","CREATE FUNCTION public.kq_storage_climate_layout_changed"));
    await db.exec(part(old,"CREATE FUNCTION public.kq_storage_climate_snapshot","-- Reject a stale pre-migration client"));
    const tc=await load("20261205001600_kq_culture_play_windows.sql");
    await db.exec(tc.slice(0,tc.indexOf("CREATE OR REPLACE FUNCTION"))+"COMMIT;");
    await db.exec(await load("20261205002600_kq_clock_climate_billing.sql"));
    const scalar=async<T>(sql:string,args:unknown[]=[]) => (await db.query<{value:T}>(sql,args)).rows[0].value;
    const user="00000000-0000-4000-8000-000000000001";
    await db.query("INSERT INTO auth.users VALUES($1)",[user]);
    await db.query("INSERT INTO kq_equipment_wallets VALUES($1,12345)",[user]);
    const now=Date.parse(await scalar<string>("SELECT date_trunc('milliseconds',now()) AS value"));
    const cut=now-40*h, origin=cut-60*h, boundary=cut+20*h;
    await scalar("SELECT public.kq_storage_climate_change($1,'{}',$2) AS value",[user,iso(origin)]);
    const settle=(at:number)=>scalar("SELECT public.kq_storage_climate_settle_until($1,$2) AS value",[user,iso(at)]);
    await settle(cut);
    await db.query("INSERT INTO kq_game_clock_policy(cutover_at) VALUES($1)",[iso(cut)]);
    await settle(cut);  // same instant is sufficient to move the unpaid deadline
    const account=()=>scalar<{next:string,accrued:number}>("SELECT jsonb_build_object('next',next_billing_at,'accrued',accrued_cents) AS value FROM public.kq_storage_climate_accounts WHERE user_id=$1",[user]);
    expect(Date.parse((await account()).next)).toBe(boundary);
    expect((await account()).accrued).toBe(75);
    await settle(cut+10*h);
    expect((await account()).accrued).toBe(112.5);
    await settle(boundary); await settle(boundary);
    expect(Date.parse((await account()).next)).toBe(boundary+40*h);
    const invoice=await scalar<{amount:number;days:number;count:number}>("SELECT jsonb_build_object('amount',sum(amount_cents),'days',extract(epoch FROM max(period_ended_at)-min(period_started_at))/3600,'count',count(*)) AS value FROM public.kq_storage_climate_invoices WHERE user_id=$1",[user]);
    expect(invoice).toEqual({amount:150,days:80,count:1});
    expect(await scalar("SELECT cash_cents AS value FROM public.kq_equipment_wallets WHERE user_id=$1",[user])).toBe(12195);
  } finally { await db.close(); }
});
