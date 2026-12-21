import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
const alice = randomUUID();
const bob = randomUUID();
const legacy = randomUUID();
const purchase = randomUUID();
const otherPurchase = randomUUID();

async function value<T>(sql: string, values: unknown[] = []) {
  return (await db.query<{ value: T }>(sql, values)).rows[0].value;
}

type PackState = { album:number[]; foil:number[]; copies:number; pack:number[]; available:number; compensation:number; firstOpen:boolean; nextId:string | null };
const operate = (owner:string, action:"read"|"open"|"gild", pack:string|null=null, card:number|null=null, lot:string|null=null) =>
  value<PackState>("select public.rpc_kq_bottes_v101($1,$2,$3,$4,$5) value", [owner,action,pack,card,lot]);
const instances = (owner:string) => value<number[]>(
  "select coalesce(array_agg(pack_slot order by pack_slot),'{}') value from public.lottery_card_instances where user_id=$1", [owner]);
const entitlement = (id:string) => value<{status:string;opened_at:string|null}>(
  "select to_jsonb(e) value from public.kq_support_booster_entitlements e where id=$1", [id]);

beforeAll(async () => {
  // Synthetic predecessor schema only. The V10.1 migration below is the real one.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create table public.kq_support_booster_entitlements(
      id uuid primary key,user_id uuid not null references auth.users(id),
      ticket_id uuid,status text not null,source text not null,card_count int not null,created_at timestamptz not null default now(),opened_at timestamptz);
    create table public.kq_v8_attempts(owner_id uuid not null,day date not null,submitted_at timestamptz);
    create table public.lottery_card_collections(id int primary key,code text not null,is_active boolean not null);
    create table public.lottery_card_definitions(
      id int primary key,collection_id int not null references public.lottery_card_collections(id),
      code text not null,is_active boolean not null,name text not null,rarity text not null,image_url text);
    create table public.lottery_card_instances(
      user_id uuid not null,ticket_id uuid,kq_support_entitlement_id uuid not null,pack_slot int not null,card_definition_id int not null,
      unique(kq_support_entitlement_id,pack_slot));
    create function public.lottery_secure_random_int(low integer, high integer)
      returns integer language sql immutable as $$ select low $$;
    insert into public.lottery_card_collections values (1,'BOTTE_DU_CHANVRIER_2026',true);
    insert into public.lottery_card_definitions
      select x,1,'BOTTE-'||lpad(x::text,3,'0'),true,'Fictive '||x,'test',null from generate_series(1,42) x;
  `);
  await db.query("insert into auth.users values($1),($2)",[alice,bob]);
  await db.query(`insert into public.kq_support_booster_entitlements (id,user_id,status,source,card_count,opened_at)
    values ($1,$2,'opened','purchase',3,'2026-12-10T12:00:00Z'),($3,$2,'available','purchase',10,null),($4,$5,'available','purchase',5,null)`,
    [legacy,alice,purchase,otherPurchase,bob]);
  const migration = readFileSync("supabase/migrations/20261220151500_kq_bottes_v101.sql","utf8");
  await db.exec("begin;\n"+migration+"\ncommit;");
},30_000);
afterAll(() => db.close());

it("garde les écritures V10.1 privées, uniquement via la commande de service", async()=>{
  for (const role of ["anon","authenticated","service_role"]) {
    expect(await value<boolean>("select has_table_privilege($1,'public.kq_bottes_v101_packs','UPDATE') value",[role])).toBe(false);
    expect(await value<boolean>("select has_table_privilege($1,'public.kq_bottes_v101_albums','SELECT') value",[role])).toBe(false);
    expect(await value<boolean>("select has_function_privilege($1,'public.rpc_kq_bottes_v101(uuid,text,uuid,integer,uuid)','EXECUTE') value",[role])).toBe(role==="service_role");
  }
});

it("conserve une repioche, les deux parties achetées et les reçus de cinq au rejeu",async()=>{
  const historical = await entitlement(legacy);
  const own = await operate(alice,"read");
  const other = await operate(bob,"read");
  expect(own).toMatchObject({available:3,compensation:1,album:[],copies:0});
  expect(other).toMatchObject({available:1,compensation:0,album:[],copies:0});
  expect(own.nextId).not.toBeNull();

  // Two synthetic player identities exercise the DB's owner filter.
  await expect(operate(bob,"open",own.nextId)).rejects.toThrow("kq_v101_unknown_pack");
  expect(await operate(bob,"read")).toEqual(other);
  expect(await operate(alice,"read")).toEqual(own);
  expect(await value<number>("select count(*)::int value from public.kq_bottes_v101_albums")).toBe(0);

  const opened = await operate(alice,"open",own.nextId);
  expect(opened).toMatchObject({available:2,compensation:0,album:[3,14],copies:3,firstOpen:true});
  expect(opened.pack).toEqual([3,3,3,3,14]);
  expect(await operate(alice,"open",own.nextId)).toEqual({...opened,firstOpen:false});
  expect(await entitlement(legacy)).toEqual(historical);
  expect(await instances(alice)).toEqual([]);
  expect(await operate(bob,"read")).toEqual(other);

  const gilded = await operate(alice,"gild",null,3);
  expect(gilded).toMatchObject({foil:[3],copies:0});
  expect(await operate(alice,"gild",null,3)).toEqual(gilded);
  expect(await operate(bob,"read")).toEqual(other);

  const start = await operate(alice,"read",null,null,purchase);
  expect(start).toMatchObject({available:2,compensation:0});
  expect(start.nextId).not.toBeNull();
  const first = await operate(alice,"open",start.nextId,null,purchase);
  expect(first).toMatchObject({available:1,firstOpen:true});
  expect(first.pack).toHaveLength(5);
  expect(await instances(alice)).toEqual([1,2,3,4,5]);
  expect((await entitlement(purchase)).status).toBe("available");
  expect(await operate(alice,"open",start.nextId,null,purchase)).toEqual({...first,firstOpen:false});

  const last = await operate(alice,"open",first.nextId,null,purchase);
  expect(last).toMatchObject({available:0,firstOpen:true});
  expect(last.pack).toHaveLength(5);
  expect(await instances(alice)).toEqual([1,2,3,4,5,6,7,8,9,10]);
  const saved = await entitlement(purchase);
  expect(saved).toMatchObject({status:"opened",opened_at:expect.any(String)});
  expect(await operate(alice,"open",first.nextId,null,purchase)).toEqual({...last,firstOpen:false});
  expect(await entitlement(purchase)).toEqual(saved);
  expect(await instances(alice)).toHaveLength(10);
  expect(await instances(bob)).toEqual([]);
});
