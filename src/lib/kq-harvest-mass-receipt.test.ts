import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createKqHarvestMassReceipt, isKqHarvestMassReceipt, reconcileKqHarvestMass } from "./kq-harvest-mass-receipt";

const who = "10000000-0000-4000-8000-000000000001";
const clock = "2026-12-18T12:15:00Z";
const id = "10000000-0000-4000-8000-000000000002";
const identity = { lotId:id, zoneId:"starter", varietyCode:"ACDC", harvestedAt:clock };
const seed = {stageIndex:5, phase:"prepare", rulesVersion:3, farmObservationVersion:1,
  varietyCode:"ACDC",cultureCycle:{harvestedAt:clock},harvestMassReceiptPending:1};

describe("harvest mass receipt", () => {
  it("uses explicit game-only water and balances to a tenth of a gram", () => {
    const r = createKqHarvestMassReceipt(identity, 312.4);
    expect(r).toMatchObject({dryReferenceGrams:312.4,initialWaterGrams:728.9,initialFreshGrams:1041.3});
    expect(isKqHarvestMassReceipt(r)).toBe(true);
    expect(isKqHarvestMassReceipt({...r, initialFreshGrams:0})).toBe(false);
    expect(reconcileKqHarvestMass(r,62.4,250)).toEqual({freshGrams:1041.3,evaporatedWaterGrams:728.9,spoiledDryGrams:62.4,transferableDryGrams:250});
    expect(reconcileKqHarvestMass(r,62.5,250)).toBeNull();
    expect(Math.round(r.initialFreshGrams*10)).toBe(Math.round(r.initialWaterGrams*10)+Math.round(r.dryReferenceGrams*10));
  });

  it("gates the write at committed drying, refuses stale and unauthorized writes, and preserves the first receipt",async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
        CREATE TABLE public.kq_runs(id uuid PRIMARY KEY,user_id uuid,status text,warehouse_zone_id text,state jsonb,updated_at timestamptz);
      `);
      await db.exec(readFileSync("supabase/migrations/20261218121000_kq_harvest_mass_receipt.sql","utf8"));
      await db.query("INSERT INTO public.kq_runs VALUES($1,$2,'active','starter',$3,$4)",[id,who,{...seed,stageIndex:4},clock]);
      const receipt = createKqHarvestMassReceipt(identity,300);
      const put = async (value:unknown = receipt, tick=clock) => (await db.query<{receipt:unknown}>(
        "SELECT public.rpc_kq_record_harvest_mass_receipt($1,$2,$3,$4) AS receipt",[who,id,tick,value])).rows[0].receipt;
      await expect(put()).rejects.toThrow("kq_mass_receipt_ineligible");
      await db.query("UPDATE public.kq_runs SET state=$1 WHERE id=$2",[seed,id]);
      await expect(put(receipt,"2026-12-18T12:14:59Z")).rejects.toThrow("kq_mass_receipt_stale");
      await expect(put({...receipt,initialFreshGrams:42})).rejects.toThrow("kq_mass_receipt_invalid");
      const permissions = await db.query<{anon:boolean;auth:boolean;svc:boolean}>(`SELECT
        has_function_privilege('anon','public.rpc_kq_record_harvest_mass_receipt(uuid,uuid,timestamptz,jsonb)','EXECUTE') anon,
        has_function_privilege('authenticated','public.rpc_kq_record_harvest_mass_receipt(uuid,uuid,timestamptz,jsonb)','EXECUTE') auth,
        has_function_privilege('service_role','public.rpc_kq_record_harvest_mass_receipt(uuid,uuid,timestamptz,jsonb)','EXECUTE') svc`);
      expect(permissions.rows).toEqual([{anon:false,auth:false,svc:true}]);
      const alternate = createKqHarvestMassReceipt(identity,200);
      const results = await Promise.all([put(),put(alternate)]);
      expect(results).toEqual([receipt,receipt]);
      await db.query("UPDATE public.kq_runs SET state=$1,status='completed' WHERE id=$2",[{...seed,phase:"complete",harvestGrams:280},id]);
      expect((await db.query<{state:Record<string,unknown>}>("SELECT state FROM public.kq_runs")).rows[0].state)
        .toMatchObject({phase:"complete",harvestGrams:280,harvestMassReceipt:receipt});
      expect((await db.query<{pending:unknown}>("SELECT state->'harvestMassReceiptPending' AS pending FROM public.kq_runs")).rows[0].pending).toBeNull();
      expect(await put(alternate)).toEqual(receipt);
    } finally { await db.close(); }
  });
});
