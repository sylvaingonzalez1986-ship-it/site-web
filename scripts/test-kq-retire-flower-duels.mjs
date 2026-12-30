import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const read = name=>readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
const cutover=await read('20261230201000_kq_retire_flower_duels.sql');
const individual=(await read('20261211173100_kq_individual_jury.sql')).split('-- When preparing a sale')[0]+'COMMIT;';
const db=new PGlite(), q=(s,p=[])=>db.query(s,p), scalar=async(s,p=[])=>Object.values((await q(s,p)).rows[0])[0];
let checks=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
async function rejects(f,re){await assert.rejects(f,re);checks++}
const defs=cutover.slice(cutover.lastIndexOf('REVOKE ALL ON FUNCTION public.rpc_kq_enqueue')).split('REVOKE ALL ON FUNCTION ')[1].split(' FROM PUBLIC')[0].split(/,\s*(?=public\.)/);
try {
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
 CREATE TABLE kq_flowers(id uuid PRIMARY KEY,owner_id uuid REFERENCES auth.users,status text,locked_at timestamptz,burned_at timestamptz,battle_stats jsonb);
 CREATE TABLE kq_battles(id uuid PRIMARY KEY,flower_one_id uuid,flower_two_id uuid,player_one_id uuid,player_two_id uuid,status text,verdict_at timestamptz,winner_id uuid);
 CREATE TABLE kq_random_battle_queue(flower_id uuid PRIMARY KEY,owner_id uuid);
 CREATE TABLE kq_bot_battles(flower_id uuid,user_id uuid,verdict_at timestamptz);
 CREATE TABLE kq_storage_lots(flower_id uuid PRIMARY KEY,user_id uuid,state jsonb,revision bigint);
 CREATE TABLE kq_market_lots(flower_id uuid,status text);
 CREATE TABLE kq_lot_league_entries(flower_id uuid); CREATE TABLE kq_lot_league_matches(id uuid);
 CREATE FUNCTION kq_storage_remaining(uuid) RETURNS integer LANGUAGE sql STABLE AS $$SELECT 100$$;
 CREATE FUNCTION kq_staff_assert_trim(uuid) RETURNS void LANGUAGE sql AS $$SELECT NULL::void$$;
 CREATE FUNCTION kq_storage_prepare_jury(p_id uuid,p_stats jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$DECLARE s jsonb; BEGIN SELECT state INTO s FROM kq_storage_lots WHERE flower_id=p_id; IF s ? 'juryApplied' THEN RETURN s->'juryApplied'->'stats'; END IF; UPDATE kq_storage_lots SET state=jsonb_set(state,'{juryApplied}',jsonb_build_object('at',now(),'stats',p_stats)),revision=revision+1 WHERE flower_id=p_id; RETURN p_stats; END$$;
 CREATE FUNCTION public.kq_mission_metrics(p_user UUID) RETURNS JSONB LANGUAGE sql STABLE AS $$ WITH jury AS (
  SELECT flower_id FROM public.kq_bot_battles WHERE user_id=p_user AND verdict_at IS NOT NULL
  UNION SELECT flower_one_id FROM public.kq_battles WHERE player_one_id=p_user AND status::TEXT='verdict' AND verdict_at IS NOT NULL
  UNION SELECT flower_two_id FROM public.kq_battles WHERE player_two_id=p_user AND status::TEXT='verdict' AND verdict_at IS NOT NULL) SELECT jsonb_build_object('jury_flowers',count(*)) FROM jury $$;`);
 for(const def of defs){await db.exec(`CREATE FUNCTION ${def.trim()} RETURNS integer LANGUAGE sql AS $$SELECT 1$$; GRANT EXECUTE ON FUNCTION ${def.trim()} TO service_role;`)}
 await db.exec(individual);
 const owner=randomUUID(),other=randomUUID(); await q('INSERT INTO auth.users VALUES($1),($2)',[owner,other]);
 const stats={appearance:85,aroma:81,vigor:82,mastery:83,regularity:84,cannabinoids:80};
 async function lot(user,status='available',frozen=false){const id=randomUUID();let state={preJury:true,capacity:{allocations:[{storedUnits:100}]}};if(frozen)state.juryApplied={at:'2026-12-15T00:00:00Z',stats};await q(`INSERT INTO kq_flowers VALUES($1,$2,$3,CASE WHEN $3='locked' THEN now() END,CASE WHEN $3='burned' THEN now() END,$4)`,[id,user,status,stats]);await q('INSERT INTO kq_storage_lots VALUES($1,$2,$3,1)',[id,user,state]);return id}
 const queue=await lot(owner,'locked',true),a=await lot(owner,'locked',true),b=await lot(other,'locked',true),historic=await lot(owner,'burned',true),fresh=await lot(owner),orphan=await lot(other,'locked',true);
 await q('INSERT INTO kq_random_battle_queue VALUES($1,$2)',[queue,owner]);const battle=randomUUID(),oldbattle=randomUUID();await q(`INSERT INTO kq_battles VALUES($1,$2,$3,$4,$5,'locked',NULL,NULL),($6,$7,$3,$4,$5,'verdict',now(),$4)`,[battle,a,b,owner,other,oldbattle,historic]);
 await q('INSERT INTO kq_bot_battles VALUES($1,$2,now())',[historic,owner]);
 const snapshot=()=>q('SELECT * FROM kq_storage_lots ORDER BY flower_id').then(r=>r.rows);const before=await snapshot();
 await rejects(()=>db.exec(cutover),/kq_retired_duel_inconsistent_lock/);await db.exec('ROLLBACK');eq(await snapshot(),before);eq(await scalar('SELECT count(*)::int FROM kq_random_battle_queue'),1);
 await q('UPDATE kq_flowers SET status=\'available\',locked_at=NULL WHERE id=$1',[orphan]);
 await db.exec(cutover);eq(await snapshot(),before);eq(await scalar('SELECT count(*)::int FROM kq_retired_flower_duel_releases'),3);eq(await scalar('SELECT count(*)::int FROM kq_random_battle_queue'),0);eq(await scalar('SELECT status FROM kq_battles WHERE id=$1',[battle]),'cancelled');eq(await scalar('SELECT status FROM kq_battles WHERE id=$1',[oldbattle]),'verdict');eq(await scalar('SELECT status FROM kq_flowers WHERE id=$1',[historic]),'burned');eq(await scalar('SELECT count(*)::int FROM kq_individual_jury_receipts'),0);
 await db.exec(cutover);eq(await snapshot(),before);eq(await scalar('SELECT count(*)::int FROM kq_retired_flower_duel_releases'),3);
 await rejects(()=>q('SELECT rpc_kq_confirm_individual_jury($1,$2)',[other,queue]),/individual_unavailable/);
 const judged=await scalar('SELECT rpc_kq_confirm_individual_jury($1,$2)',[owner,queue]);eq(judged.units,100);eq(judged.score_tenths,83);eq(judged.stats,stats);assert.ok(Date.parse(judged.judged_at)>Date.parse('2026-12-15'));checks++;
 eq(await scalar('SELECT rpc_kq_confirm_individual_jury($1,$2)',[owner,queue]),judged);const newReceipt=await scalar('SELECT rpc_kq_confirm_individual_jury($1,$2)',[owner,fresh]);eq(newReceipt.units,100);eq(await scalar('SELECT kq_mission_metrics($1)',[owner]),{jury_flowers:3});eq(await scalar('SELECT kq_mission_metrics($1)',[other]),{jury_flowers:1});
 await rejects(()=>q('UPDATE kq_flowers SET status=\'locked\' WHERE id=$1',[fresh]),/duels_retired/);await rejects(()=>q('INSERT INTO kq_random_battle_queue VALUES($1,$2)',[fresh,owner]),/duels_retired/);await rejects(()=>q('UPDATE kq_battles SET status=\'verdict\' WHERE id=$1',[battle]),/duels_retired/);await rejects(()=>q('INSERT INTO kq_lot_league_entries VALUES($1)',[fresh]),/duels_retired/);
 for(const def of defs)eq(await scalar('SELECT has_function_privilege($1,$2,\'EXECUTE\')',['service_role',def.trim()]),false);
 console.log(`${checks} assertions OK: migration idempotente et transactionnelle; historique, quantités, reçus par propriétaire, blocage des anciens appels. Stockage et autres compteurs: fixture synthétique.`);
}finally{await db.close()}
