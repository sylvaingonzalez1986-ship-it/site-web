import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {expect,it} from "vitest";
import {getKqJuryScoreFromStats} from "../kanab-quest-market";
const migration=readFileSync(new URL("../../../supabase/migrations/20261211173100_kq_individual_jury.sql",import.meta.url),"utf8");
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const stats={appearance:85,aroma:91,vigor:71,mastery:78,regularity:83,cannabinoids:95};
it("freezes an owned fully stored lot once and passes its score to commerce without burning it",async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid primary key);
   CREATE TABLE public.kq_flowers(id uuid primary key,owner_id uuid,status text,battle_stats jsonb);
   CREATE TABLE public.kq_storage_lots(flower_id uuid primary key,user_id uuid,state jsonb,revision int DEFAULT 1);
   CREATE TABLE public.kq_random_battle_queue(flower_id uuid primary key);
   CREATE TABLE public.kq_market_lots(flower_id uuid primary key, status text);
   CREATE FUNCTION public.kq_storage_remaining(fid uuid) RETURNS integer LANGUAGE sql AS
    $$SELECT (state->>'units')::int FROM public.kq_storage_lots WHERE flower_id=fid$$;
   CREATE FUNCTION public.kq_staff_assert_trim(fid uuid) RETURNS void LANGUAGE plpgsql AS $$
   BEGIN
    IF EXISTS(SELECT 1 FROM public.kq_storage_lots WHERE flower_id=fid AND state->>'trim'='incomplete') THEN
     RAISE EXCEPTION 'staff_trim_required';
    END IF;
   END $$;
   CREATE FUNCTION public.kq_storage_prepare_jury(fid uuid,stats jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
   BEGIN
    UPDATE public.kq_storage_lots SET state=state||jsonb_build_object('juryApplied',jsonb_build_object('at',now(),'stats',stats)) WHERE flower_id=fid;
    RETURN stats;
   END $$;
   CREATE FUNCTION public.rpc_kq_commerce_state(p_user_id uuid) RETURNS jsonb LANGUAGE sql AS 'SELECT ''{"rawFlowerIds":[]}''::jsonb';
   CREATE FUNCTION public.rpc_kq_prepare_market_lot(p_user_id uuid,p_flower_id uuid,p_harvest_grams numeric,p_jury_score numeric,p_quality_band text,p_equipment_codes text[],p_options jsonb)
   RETURNS jsonb LANGUAGE plpgsql AS $$
   BEGIN
     PERFORM id FROM public.kq_flowers
  WHERE id = p_flower_id AND owner_id = p_user_id AND status = 'burned';
     IF NOT FOUND THEN RAISE EXCEPTION 'market_flower_not_burned'; END IF;
     RETURN jsonb_build_object('score',p_jury_score,'grams',p_harvest_grams);
   END $$;
  `);
  await db.exec(migration);
  await db.query("INSERT INTO auth.users VALUES($1),($2)",[id(1),id(2)]);
  for(const n of [10,11,12]){
   await db.query("INSERT INTO public.kq_flowers VALUES($1,$2,'available',$3)",[id(n),id(1),JSON.stringify(stats)]);
   await db.query("INSERT INTO public.kq_storage_lots VALUES($1,$2,$3,1)",[id(n),id(1),
     JSON.stringify({units:2500,preJury:true,trim:n===12?"incomplete":"done",capacity:{allocations:[{storedUnits:n===11?1800:2500}]}})]);
  }
  const judge=async(user:number,flower:number)=>(await db.query<{receipt:{score_tenths:number,units:number}}>("SELECT public.rpc_kq_confirm_individual_jury($1,$2) receipt",[id(user),id(flower)])).rows[0].receipt;
  await expect(judge(2,10)).rejects.toThrow("kq_individual_unavailable");
  await expect(judge(1,11)).rejects.toThrow("kq_individual_unprotected");
  await expect(judge(1,12)).rejects.toThrow("staff_trim_required");
  const receipt=await judge(1,10);
  expect(receipt.score_tenths).toBe(getKqJuryScoreFromStats(stats)*10);
  expect(receipt.units).toBe(2500);
  expect(await judge(1,10)).toEqual(receipt);
  expect((await db.query("SELECT status, (SELECT count(*)::int FROM public.kq_individual_jury_receipts) n FROM public.kq_flowers WHERE id=$1",[id(10)])).rows[0]).toEqual({status:"available",n:1});
  expect((await db.query<{state:{rawFlowerIds:string[]}}>("SELECT public.rpc_kq_commerce_state($1) state",[id(1)])).rows[0].state.rawFlowerIds).toEqual([id(10)]);
  expect((await db.query<{state:{rawFlowerIds:string[]}}>("SELECT public.rpc_kq_commerce_state($1) state",[id(2)])).rows[0].state.rawFlowerIds).toEqual([]);
  const offer=(jury:number)=>db.query("SELECT public.rpc_kq_prepare_market_lot($1,$2,250,$3,'premium',ARRAY[]::text[],'[]'::jsonb) offer",[id(1),id(10),jury]);
  expect((await offer(receipt.score_tenths/10)).rows[0]).toMatchObject({offer:{score:receipt.score_tenths/10,grams:250}});
  await expect(offer(10)).rejects.toThrow("market_flower_not_burned");
 }finally{await db.close();}
},30_000);
