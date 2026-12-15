import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { getWarehouseCareShelfProducts } from "@/components/placard/KqWarehouseCareStock";
import type { KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import type { KqWarehousePreparations } from "@/lib/kanab-quest-warehouse-preparations";

import { installWarehouseCareFixture } from "../../../scripts/lib/warehouse-care-fixture.mjs";

const packs = "supabase/migrations/20261122000500_kq_warehouse_supply_packs.sql";
const retail = "supabase/migrations/20261122000200_kq_warehouse_retail_supplies.sql";
const fn = (file: string, name: string) => {
  const match=readFileSync(file,"utf8").match(new RegExp("CREATE (?:OR REPLACE )?FUNCTION public\\."+name+"\\([\\s\\S]*?\\$\\$;","i"));
  if(!match)throw new Error(name); return match[0];
};
it("offers verified targeted packs and debits the same shared reserve across crops already growing", async()=>{
  const db=new PGlite();
  try{
    await installWarehouseCareFixture(db,{cleaning:true,network:true});
    await db.exec(fn(retail,"kq_warehouse_retail_supply_price"));
    await db.exec("ALTER FUNCTION public.kq_warehouse_retail_supply_price(text) RENAME TO kq_retail_supply_price_before_packs;");
    await db.exec(fn(packs,"kq_warehouse_retail_supply_price"));
    await db.exec(fn(retail,"kq_care_price"));
    await db.exec("ALTER FUNCTION public.kq_warehouse_preparation_catalog() RENAME TO kq_warehouse_preparation_descriptions;");
    await db.exec(fn(packs,"kq_warehouse_preparation_catalog"));
    await db.exec("ALTER FUNCTION public.rpc_kq_warehouse_preparations(uuid) RENAME TO kq_preparations_before_packs;");
    await db.exec(fn(packs,"rpc_kq_warehouse_preparations"));
    for(const migration of ["20261208000300_kq_terralba_first_pack","20261208000600_kq_terralba_targeted_corrections","20261208001800_kq_terralba_frass"])
      await db.exec(readFileSync("supabase/migrations/"+migration+".sql","utf8"));
    const user=randomUUID(), a=randomUUID(), b=randomUUID();
    await db.query("INSERT INTO kq_equipment_wallets(user_id,cash_cents) VALUES($1,200000)",[user]);
    const catalog = (await db.query<{ state: KqWarehousePreparations }>(
      "SELECT rpc_kq_warehouse_preparations($1) AS state", [user],
    )).rows[0].state;
    const emptyNutrition = { "WAREHOUSE-NUTRITION-BASE": 0, "WAREHOUSE-NUTRITION-SUPPLEMENT": 0 };
    const care: KqWarehouseCareSnapshot = {
      serverNow: "2026-12-10T00:00:00Z", needs: [], missions: [], programs: [],
      network: {
        cashCents: 200000, lineUnitsOwned: 0, lineUnitsAvailable: 0, linePriceCents: 0, spareInjectors: 0,
        nutritionDosesAvailable: 0, nutritionStock: emptyNutrition, nutritionReserved: emptyNutrition,
        stations: [], zones: [], cycles: [], history: [],
      },
    };
    const shelf = getWarehouseCareShelfProducts(care, catalog);
    const supplies = catalog.items.filter(item => item.kind === "consumable");
    expect(supplies).toHaveLength(23);
    expect(supplies.every(item => Number(item.packPriceCents) > 0 && Number(item.chargesPerPack) > 0)).toBe(true);
    expect(shelf).toHaveLength(18);
    expect(shelf.filter(product => product.id.startsWith("CARE-TERRALBA-"))).toHaveLength(4);
    expect(supplies.filter(item => !shelf.some(product => product.id === item.code)).map(item => item.code).sort())
      .toEqual(["CARE-PERLITE", "CARE-TERRALBA-LC1", "CARE-VERMICOMPOST", "WAREHOUSE-MAINTENANCE", "WAREHOUSE-PBI"]);
    await db.query("INSERT INTO kq_warehouse_input_stock VALUES($1,'CARE-VERMICOMPOST',3,3,'{[0,3)}')",[user]);
    for(const [run,zone] of [[a,"a"],[b,"b"]]) await db.query(
      "INSERT INTO kq_runs(id,user_id,warehouse_zone_id,state,started_at) VALUES($1,$2,$3,$4,now()-interval '2 hours')",
      [run,user,zone,{warehouse:{activeAreaM2:1,preparationVersion:2},warehousePreparations:{[zone]:{used:{}}},stageIndex:1,phase:"prepare"}]);
    const epsom="CARE-TERRALBA-EPSOM", k="CARE-TERRALBA-K51", p="CARE-TERRALBA-GUANO-P";
    const buy=(code:string,expectedCents:number,id:string)=>db.query("SELECT rpc_kq_warehouse_preparation_command($1,$2,$3)",[user,id,{action:"purchasePack",code,quantity:1,expectedCents,requestKey:id}]);
    const first=randomUUID();
    await expect(buy(epsom,288,first)).rejects.toThrow("kq_preparation_price_changed");
    await buy(epsom,320,first); await buy(epsom,320,first); await buy(k,389,randomUUID()); await buy(p,2990,randomUUID());
    expect((await db.query("SELECT cash_cents FROM kq_equipment_wallets WHERE user_id=$1",[user])).rows[0]).toEqual({cash_cents:196301});
    expect((await db.query("SELECT kq_care_price($1), kq_care_price($2) AS potassium, kq_care_price($3) AS phosphorus",[epsom,k,p])).rows[0]).toEqual({kq_care_price:32,potassium:39,phosphorus:150});
    const stocks=()=>db.query("SELECT zone_id,code,available FROM kq_supply_run_stock($1) WHERE code IN ($2,$3,$4) ORDER BY zone_id,code",[user,epsom,k,p]);
    expect((await stocks()).rows).toEqual(["a","b"].flatMap(zone_id=>[epsom,p,k].map(code=>({zone_id,code,available:code===p?20:10}))));
    await db.query("SELECT kq_warehouse_consume_inputs($1,$2,$3)",[user,a,{[epsom]:1}]);
    expect((await stocks()).rows).toEqual(["a","b"].flatMap(zone_id=>[epsom,p,k].map(code=>({zone_id,code,available:code===epsom?9:code===p?20:10}))));
    expect((await db.query("SELECT quantity FROM kq_warehouse_input_stock WHERE user_id=$1 AND code='CARE-VERMICOMPOST'",[user])).rows[0]).toEqual({quantity:3});
    const n="CARE-TERRALBA-FRASS-N", order=randomUUID();
    await expect(buy(n,445,order)).rejects.toThrow("kq_preparation_price_changed");
    await buy(n,490,order); await buy(n,490,order);
    const readN=()=>db.query("SELECT zone_id,available FROM kq_supply_run_stock($1) WHERE code=$2 ORDER BY zone_id",[user,n]);
    expect((await readN()).rows).toEqual([{zone_id:"a",available:10},{zone_id:"b",available:10}]);
    await db.query("SELECT kq_warehouse_consume_inputs($1,$2,$3)",[user,b,{[n]:1}]);
    expect((await readN()).rows).toEqual([{zone_id:"a",available:9},{zone_id:"b",available:9}]);
    expect((await db.query("SELECT kq_care_price($1) cents,cash_cents FROM kq_equipment_wallets WHERE user_id=$2",[n,user])).rows[0])
      .toEqual({cents:49,cash_cents:195811});

  }finally{await db.close();}
},30000);
