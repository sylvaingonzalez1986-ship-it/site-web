import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";

const sku = "CARE-TERRALBA-LC1";
const packs = "supabase/migrations/20261122000500_kq_warehouse_supply_packs.sql";
const retail = "supabase/migrations/20261122000200_kq_warehouse_retail_supplies.sql";
const fn = (file: string, name: string) => {
  const match = readFileSync(file, "utf8").match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\." + name + "\\([\\s\\S]*?\\$\\$;", "i"));
  if (!match) throw new Error("Missing pinned function " + name);
  return match[0];
};

it("buys a dated 1 kg pack once, uses one portion and preserves legacy stock", async () => {
  const db = new PGlite();
  try {
    await installWarehouseCareFixture(db, { cleaning: true, network: true });
    // Complete the test fixture with the exact production pack/shop definitions.
    await db.exec(fn(retail, "kq_warehouse_retail_supply_price"));
    await db.exec("ALTER FUNCTION public.kq_warehouse_retail_supply_price(text) RENAME TO kq_retail_supply_price_before_packs;");
    await db.exec(fn(packs, "kq_warehouse_retail_supply_price"));
    await db.exec("ALTER FUNCTION public.kq_warehouse_preparation_catalog() RENAME TO kq_warehouse_preparation_descriptions;");
    await db.exec(fn(packs, "kq_warehouse_preparation_catalog"));
    await db.exec("ALTER FUNCTION public.rpc_kq_warehouse_preparations(uuid) RENAME TO kq_preparations_before_packs;");
    await db.exec(fn(packs, "rpc_kq_warehouse_preparations"));
    await db.exec(readFileSync("supabase/migrations/20261208000300_kq_terralba_first_pack.sql", "utf8"));
    const user = randomUUID(), id = randomUUID(), run = randomUUID();
    await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)", [user]);
    await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,'CARE-VERMICOMPOST',3,3,'{[0,3)}')", [user]);
    const query = "SELECT rpc_kq_warehouse_preparation_command($1,$2,$3) AS v";
    const buy = { action: "purchasePack", code: sku, requestKey: id, quantity: 1, expectedCents: 690 };
    await expect(db.query(query,[user,id,{...buy,expectedCents:650}])).rejects.toThrow("kq_preparation_price_changed");
    await db.query(query,[user,id,buy]);
    await db.query(query,[user,id,buy]);
    await expect(db.query(query,[user,id,{...buy,quantity:2,expectedCents:1380}])).rejects.toThrow("kq_preparation_request_mismatch");
    expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1",[user])).rows[0]).toEqual({ cash_cents: 199310 });
    const purchases = await db.query("SELECT command FROM kq_warehouse_preparation_receipts WHERE user_id=$1",[user]);
    expect(purchases.rows).toHaveLength(1);
    expect(purchases.rows[0]).toMatchObject({command:{code:sku,expectedCents:690}});
    const runState = { warehouse: { activeAreaM2: 1, preparationVersion: 2 }, warehousePreparations: { a: { used: {} } }, stageIndex: 1, phase: "prepare" };
    await db.query("INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,'a',$3,now())", [run,user,runState]);
    await db.query("INSERT INTO kq_warehouse_run_inputs(run_id,code,reserved,consumed,seed_units) VALUES($1,$2,0,0,'{[0,10)}')",[run,sku]);
    await db.query("SELECT kq_warehouse_consume_inputs($1,$2,$3)", [user,run,{[sku]:1}]);
    expect((await db.query("SELECT code,quantity FROM kq_warehouse_input_stock WHERE user_id=$1 ORDER BY code",[user])).rows)
      .toEqual([{code:sku,quantity:9},{code:"CARE-VERMICOMPOST",quantity:3}]);
  } finally { await db.close(); }
}, 30_000);
