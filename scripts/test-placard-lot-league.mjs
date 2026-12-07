import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db=new PGlite(), q=(sql,p=[])=>db.query(sql,p);
const scalar=async(sql,p=[])=>Object.values((await q(sql,p)).rows[0])[0];
const migration=await readFile(new URL("../supabase/migrations/20261205001400_kq_lot_league.sql",import.meta.url),"utf8");
const personalResults=await readFile(new URL("../supabase/migrations/20261206000200_kq_lot_league_personal_results.sql",import.meta.url),"utf8");
const storage=await readFile(new URL("../supabase/migrations/20261010000200_storage_curing.sql",import.meta.url),"utf8");
const start=storage.indexOf("CREATE FUNCTION public.kq_storage_settle(");
const end=storage.indexOf("CREATE FUNCTION",storage.indexOf("CREATE FUNCTION public.kq_storage_condition(")+20);
const methodStart=storage.indexOf("CREATE FUNCTION public.kq_storage_method(");
const methodEnd=storage.indexOf("CREATE TABLE",methodStart);
assert.ok(start>=0&&end>start&&methodStart>=0&&methodEnd>methodStart);
try {
  await db.exec(`
   CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
   CREATE SCHEMA auth; CREATE TABLE auth.users(id UUID PRIMARY KEY);
   CREATE TABLE public.kq_seasons(season_code TEXT PRIMARY KEY,status TEXT,starts_at TIMESTAMPTZ,ends_at TIMESTAMPTZ,activated_at TIMESTAMPTZ,closed_at TIMESTAMPTZ);
   CREATE TABLE public.kq_flowers(id UUID PRIMARY KEY,owner_id UUID REFERENCES auth.users(id),variety_name TEXT,rules_version SMALLINT,battle_stats JSONB,status TEXT);
   CREATE TABLE public.kq_storage_lots(flower_id UUID PRIMARY KEY REFERENCES public.kq_flowers(id),state JSONB,revision BIGINT);
   CREATE TABLE public.kq_staff_trim_lots(flower_id UUID PRIMARY KEY REFERENCES public.kq_flowers(id),completed_at TIMESTAMPTZ);
   INSERT INTO kq_seasons VALUES('S1','active','2026-01-01',NULL,'2026-01-01',NULL);
  `);
  await db.exec(storage.slice(methodStart,methodEnd) + storage.slice(start,end));
  await db.exec(migration);
  await db.exec(personalResults);
  await db.exec("UPDATE kq_lot_league_settings SET enabled_from=now()-interval '2 hours'");
  const base={appearance:85,aroma:81,vigor:82,mastery:83,regularity:84,cannabinoids:80};
  const admitted=async()=>scalar("SELECT rpc_kq_lot_league_admit(20)");
  const ranking=async(user,season=null)=>scalar("SELECT rpc_kq_lot_league_ranking($1,$2)",[user,season]);
  const settle=async()=>{
    let n=0;
    for(;;) {
      const pairs=await scalar("SELECT rpc_kq_lot_league_pending(150)");
      if(!pairs.length) return n;
      const results=pairs.map(({season,a,b})=>({season,a:a.id,b:b.id,winner:a.id,rounds:[{winner:"player"},{winner:"player"},{winner:"opponent"}]}));
      n+=await scalar("SELECT rpc_kq_lot_league_write($1::JSONB)",[JSON.stringify(results)]);
      assert.equal(await scalar("SELECT rpc_kq_lot_league_write($1::JSONB)",[JSON.stringify(results)]),0);
    }
  };
  async function lot(ready="now()-interval '5 seconds'",trim="now()-interval '10 seconds'",user=randomUUID()) {
    const id=randomUUID();
    await q("INSERT INTO auth.users VALUES($1) ON CONFLICT DO NOTHING",[user]);
    await q("INSERT INTO kq_flowers VALUES($1,$2,'Brume du large',3,$3::JSONB,'available')",[id,user,JSON.stringify(base)]);
    await q(`INSERT INTO kq_storage_lots VALUES($1,jsonb_build_object('preJury',true,'readyAt',${ready},
      'curingStartedAt',now()-interval '6 hours','lastSettledAt',now()-interval '10 seconds','methodCode','STORAGE-GLASS',
      'exposure',jsonb_build_object('aromaWeightedMs',0,'chemistryWeightedMs',0),
      'baseline',jsonb_build_object('juryScore',8,'aroma',81,'care',jsonb_build_object('terpenes',75,'cannabinoidExpression',70,'cannabinoidConversion',0,'cannabinoidOxidation',0))),1)`,[id]);
    await q(`INSERT INTO kq_staff_trim_lots VALUES($1,${trim})`,[id]);
    return {user,id};
  }
  const first=await lot();
  for(let i=1;i<20;i++) await lot();
  const curing=await lot("now()+interval '1 hour'");
  const untrimmed=await lot(undefined,"NULL");
  const old=await lot("now()-interval '5 hours'","now()-interval '6 hours'");
  assert.equal(await admitted(),20);
  assert.equal(await admitted(),0);
  assert.equal((await ranking(first.user)).pending,190);
  assert.equal(await settle(),190);
  const oldRows=await ranking(first.user);
  assert.equal(oldRows.lots,20);
  assert.ok(oldRows.rows.every(r=>r.played===19));
  const later=await lot();
  assert.equal(await admitted(),1);
  assert.equal(await settle(),20);
  const withLate=await ranking(later.user);
  assert.equal(withLate.lots,21);
  assert.ok(withLate.rows.every(r=>r.played===20));
  assert.equal(await scalar("SELECT count(*)::int FROM kq_lot_league_entries WHERE flower_id=ANY($1::uuid[])",[[curing.id,untrimmed.id,old.id]]),0);
  const same=await lot(undefined,undefined,first.user);
  assert.equal(await admitted(),1);
  assert.equal(await settle(),20);
  assert.equal((await ranking(first.user)).rows.find(r=>r.lot===same.id.slice(0,8)).played,20);
  assert.equal(await scalar("SELECT count(*)::int FROM kq_flowers WHERE status<>'available' OR battle_stats<>$1::JSONB",[JSON.stringify(base)]),0);
  assert.equal(await scalar("SELECT max(revision)::int FROM kq_storage_lots"),1);
  await db.exec("UPDATE kq_seasons SET status='closed',closed_at=now()-interval '1 second' WHERE season_code='S1'; INSERT INTO kq_seasons VALUES('S2','active',now()-interval '1 second',NULL,now()-interval '1 second',NULL);");
  // Neither player visits an endpoint: the cron admits on the readiness date.
  const before=await lot("now()-interval '2 seconds'","now()-interval '3 seconds'");
  const after=await lot("now()-interval '2 seconds'","now()");
  assert.equal(await admitted(),2);
  assert.equal(await settle(),22);
  const closed=await ranking(first.user,"S1");
  assert.equal(closed.lots,23);
  assert.equal(closed.rows.find(r=>r.lot===before.id.slice(0,8)).played,22);
  assert.equal((await ranking(after.user)).lots,1);
  const s2extra=await lot("now()","now()");
  assert.equal(await admitted(),1);
  assert.equal(await settle(),1);
  assert.deepEqual(await ranking(first.user,"S1"),closed);
  assert.equal((await ranking(s2extra.user)).lots,2);
  await db.exec("UPDATE kq_seasons SET status='closed',closed_at=now() WHERE season_code='S2'; INSERT INTO kq_seasons VALUES('S3','active',now(),NULL,now(),NULL);");
  const owner=await lot("now()","now()");
  for(let i=0;i<19;i++) await lot("now()","now()");
  await lot("now()","now()",owner.user);
  await lot("now()","now()",owner.user);
  assert.equal(await admitted(),20);
  assert.equal(await admitted(),2);
  assert.equal(await settle(),228);
  const multi=await ranking(owner.user);
  assert.equal(multi.lots,22);
  assert.equal(multi.rows.filter(r=>r.mine).length,3);
  assert.ok(multi.rows.every(r=>r.played===(r.mine?19:21)));
  assert.equal(await scalar("SELECT count(*)::int FROM kq_flowers WHERE status<>'available' OR battle_stats<>$1::JSONB",[JSON.stringify(base)]),0);
  assert.equal(await scalar("SELECT max(revision)::int FROM kq_storage_lots"),1);
  await db.exec("UPDATE kq_seasons SET status='closed',closed_at=now() WHERE season_code='S3'; INSERT INTO kq_seasons VALUES('S4','active',now(),NULL,now(),NULL);");
  const lone=await lot("now()","now()");
  assert.equal(await admitted(),1);
  let board=await ranking(lone.user);
  assert.deepEqual(board.rows.map(r=>[r.played,r.wins,r.pending,r.lastResult]),[[0,0,0,null]]);
  const sibling=await lot("now()","now()",lone.user);
  assert.equal(await admitted(),1);
  board=await ranking(lone.user);
  assert.deepEqual(board.rows.map(r=>[r.played,r.pending,r.lastResult]),[[0,0,null],[0,0,null]]);
  const rival=await lot("now()","now()");
  assert.equal(await admitted(),1);
  board=await ranking(lone.user);
  assert.equal(board.pending,2);
  assert.deepEqual(board.rows.filter(r=>r.mine).map(r=>[r.played,r.pending,r.lastResult]),[[0,1,null],[0,1,null]]);
  assert.equal(await settle(),2);
  // Set a deterministic order after settlement, not an ordering by process or lot id.
  await q("UPDATE kq_lot_league_matches SET decided_at=CASE WHEN $1::uuid IN (flower_a,flower_b) THEN date_trunc('second',now())-interval '10 seconds' ELSE date_trunc('second',now())-interval '1 minute' END WHERE season_code='S4'",[lone.id]);
  const check=async(owner,ownLot,expectedOpponent)=>{
    const exact=(await q("SELECT winner,decided_at,CASE WHEN flower_a=$1 THEN flower_b ELSE flower_a END opponent FROM kq_lot_league_matches WHERE season_code='S4' AND $1 IN(flower_a,flower_b) ORDER BY decided_at DESC LIMIT 1",[ownLot.id])).rows[0];
    assert.equal(exact.opponent,expectedOpponent.id);
    const personal=(await ranking(owner.user)).rows.find(r=>r.lot===ownLot.id.slice(0,8));
    assert.deepEqual(Object.keys(personal.lastResult).sort(),["at","outcome"]);
    assert.equal(Date.parse(personal.lastResult.at),Date.parse(exact.decided_at));
    assert.equal(personal.lastResult.outcome,exact.winner===ownLot.id?"win":"loss");
    assert.equal(personal.pending,0);
  };
  await check(lone,lone,rival);
  await check(lone,sibling,rival);
  await check(rival,rival,lone);
  assert.ok((await ranking(rival.user)).rows.filter(r=>!r.mine).every(r=>r.lastResult===null));
  await assert.rejects(async()=>{ await db.exec("SET ROLE authenticated; SELECT public.rpc_kq_lot_league_ranking(NULL,NULL);"); },/permission denied/);
  await db.exec("RESET ROLE");
  await assert.rejects(async()=>{ await db.exec("SET ROLE authenticated; SELECT * FROM public.kq_lot_league_entries;"); },/permission denied/);
  console.log("Ligue des lots SQL : 190 matchs/20 lots, +20 pour le 21e, rejeu, même propriétaire, trim, stock, bascule hors connexion et 228 paires/22 lots, attente sans adversaire et dernier résultat privé OK.");
} finally { await db.close(); }
