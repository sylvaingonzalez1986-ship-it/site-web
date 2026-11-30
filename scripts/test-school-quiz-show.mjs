/** The live tournament migrations on isolated PostgreSQL (PGlite). */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTournamentFixture, tournamentFixtureOwner } from './school-tournament-fixture.mjs';
import { openPlacardIsolatedPostgres } from './lib/placard-isolated-postgres.mjs';
import { authorModule } from './audit-school-scenarios.mjs';

const cluster = process.argv.includes('--postgres') ? await openPlacardIsolatedPostgres() : null;
const connect = () => cluster.open();
const fixture = await createTournamentFixture({now:'2026-11-27T13:00:00Z',database:cluster&&connect()}).catch(async error => {
  await cluster?.close();
  throw error;
});
const {db} = fixture;
const users = [1,2,3,4].map(tournamentFixtureOwner);
const act = (user, action, fields = {}, requestKey = randomUUID()) => fixture.request('POST', {action,requestKey,...fields}, user);
async function play(user, action, fields = {}, key) {
  const result = await act(user, action, fields, key);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return result.body.room;
}
async function recover(user) {
  const result = await fixture.request('GET', undefined, user);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return result.body.room;
}
async function bank(room) {
  return (await db.query('SELECT qualification_plan FROM kq_school_tournament_rooms WHERE id=$1',[room.id])).rows[0].qualification_plan;
}
async function untilOpening(room) {
  await fixture.setTime(new Date(Date.parse(room.openedAt)+100).toISOString());
}
let scenarios = 0;
let weeklyRoom;
const [owner] = users;
const samples = [
  ['duo','duo',2], ['carre','carre',4], ['free','free',10], ['duo','carre',3], ['carre','free',7],
  ['duo','free',0], ['carre','duo',0], ['free','carre',0],
];

try {
  assert.equal((await db.query("SELECT public.kq_school_qualification_normalize('  À   L’ENCRE !  ') AS value")).rows[0].value, "a l'encre");

  for (const [first, second, total] of samples) {
    let r=await play(owner,'join');
    const roomId=r.id;
    assert.deepEqual(r.qualification.results, []);
    r=await play(owner,'fill_opponents',{roomId});
    await untilOpening(r);
    const [items]=await bank(r);
    r=await play(owner,'qualification_start',{roomId});
    assert.equal(r.qualification.phase,'format');

    for (const [position,format] of [first,second].entries()) {
      const item=items[position], questionId=item.question.id;
      const target={roomId,questionId};
      assert.equal(r.qualification.position,position+1);
      assert.deepEqual(r.qualification.question.options,[]);
      const payload=JSON.stringify(r);
      assert(!payload.includes(item.answer.explanation));
      assert(!payload.includes('correctOptionId'));
      assert(!payload.includes('acceptedAnswers'));
      if (position===0) assert(!payload.includes(items[1].question.prompt));
      assert.equal((await act(owner,'answer',{...target,optionId:item.answer.correctOptionId})).status,409);
      assert.equal((await act(owner,'qualification_answer',{...target,optionId:item.answer.correctOptionId})).body.code,'school_tournament_format_required');

      r=await play(owner,'qualification_lock',{...target,format});
      const options=r.qualification.question.options;
      assert.equal(options.length,{duo:2,carre:4,free:0}[format]);
      assert.deepEqual((await recover(owner)).qualification.question.options,options);
      const other=format==='free'?'carre':'free';
      assert.equal((await act(owner,'qualification_lock',{...target,format:other})).body.code,'school_tournament_format_locked');

      let action='qualification_answer', response;
      if (format==='free') {
        assert.equal((await act(owner,action,{...target,text:'   ? '})).status,400);
        response={text:total ? '  '+item.answer.acceptedAnswers.at(-1).toUpperCase()+' !  ' : item.answer.answer+' ou son contraire'};
      } else {
        const optionId=total ? item.answer.correctOptionId : options.find(o=>o.id!==item.answer.correctOptionId).id;
        assert(options.some(o=>o.id===optionId));
        response={optionId};
        if (format==='duo') assert.equal((await act(owner,action,{...target,optionId:item.options.find(option=>!item.duoIds.includes(option.id)).id})).status,400);
      }
      if (!total && position===1) { action='qualification_skip'; response={}; }
      const key=randomUUID();
      r=await play(owner,action,{...target,...response},key);
      const [retry,otherTab]=await Promise.all([act(owner,action,{...target,...response},key),
        act(owner,action,{...target,...response})]);
      assert.equal(retry.status,200);
      assert.equal(retry.body.replayed,true);
      assert.equal(otherTab.body.code,'school_tournament_answer_locked');
      assert.equal((await recover(owner)).qualification.score,r.qualification.score);
      assert.equal(r.qualification.results.length,position+1);
      assert.equal(r.qualification.results[position].correct,Boolean(total));
      assert.equal(r.qualification.results[position].answer,item.answer.answer);
      assert.equal(r.qualification.results[position].skipped,action==='qualification_skip');
      r=await play(owner,'qualification_next',target);
      const nextRetry=await play(owner,'qualification_next',target);
      assert.deepEqual(nextRetry.qualification,r.qualification);
    }

    assert.equal(r.qualification.phase,'summary');
    assert.equal(r.qualification.score,total);
    assert.equal(r.qualification.maxScore,10);
    assert.equal(r.qualification.seats,3);
    assert.equal(r.eliminatedIds.length,1);
    assert.equal(r.qualification.qualified,!r.eliminatedIds.includes(owner));
    assert.equal((await act(owner,'qualification_lock',{roomId,questionId:'qs-99',format:'free'})).status,409);
    if (total===10) {
      assert.equal(r.qualification.qualified,true);
      r=await play(owner,'qualification_continue',{roomId});
      assert.equal(r.stage,2);
      assert.equal(r.questionNumber,1);
      assert.equal(r.question.level,2);
      assert.equal(r.qualification.score,10);

      // Fixture for the timed rounds already beyond the UI's full-play test.
      // The final submission, weekly benchmark, replay, and settlement below
      // use the actual production RPCs.
      weeklyRoom=roomId;
      const [{plan:timed}]=(await db.query('SELECT plan FROM kq_school_tournament_rooms WHERE id=$1',[roomId])).rows;
      await db.query(`UPDATE kq_school_tournament_participants SET is_active=(user_id=$1), last_seen_at=public.kq_school_tournament_now(),
        stage_score=296,stage_correct=2,stage_elapsed=1000,stage_manual_answers=2 WHERE room_id=$2`,[owner,roomId]);
      await db.query(`UPDATE kq_school_tournament_rooms SET position=11,stage=4,finalist_id=$1,
        opened_at=public.kq_school_tournament_now()-interval '1 second',closes_at=public.kq_school_tournament_now()+interval '19 seconds' WHERE id=$2`,[owner,roomId]);
      for (let index=3;index<11;index++) {
        await db.query(`INSERT INTO kq_school_tournament_answers(room_id,user_id,position,option_id,correct,points,elapsed_ms,answered_at)
          VALUES ($1,$2,$3,$4,true,148,500,public.kq_school_tournament_now()-interval '2 seconds')`,
        [roomId,owner,index,timed[index].answer.correctOptionId]);
      }
      const final={roomId,questionId:timed[11].question.id,optionId:timed[11].answer.correctOptionId};
      const key=randomUUID();
      const [finish,duplicate]=await Promise.all([act(owner,'answer',final,key),act(owner,'answer',final,key)]);
      assert.equal(finish.status,200);
      assert.equal(duplicate.body.replayed,true);
      assert.equal(finish.body.champion,null);
      assert.equal(finish.body.weeklyLeaderboard[0].userId,owner);
      assert(finish.body.weeklyLeaderboard[0].score>430);
      assert.equal((await db.query('SELECT count(*)::INTEGER AS total FROM kq_school_tournament_weekly_results WHERE room_id=$1',[roomId])).rows[0].total,1);
      await fixture.setTime(new Date(Date.parse(finish.body.room.nextAt)+10_100).toISOString());
      const completed=await recover(owner);
      assert.equal(completed.status,'complete');
      const [{performance}]=(await db.query('SELECT performance FROM kq_school_tournament_replays WHERE source_id=$1',[roomId])).rows;
      assert.deepEqual(performance.slice(0,3),[{isCorrect:true,elapsedMs:0},{isCorrect:true,elapsedMs:0},{isCorrect:false,elapsedMs:20000}]);
    }
    await play(owner,'leave',{roomId});
    scenarios++;
  }

  // Four human players with the same pair of scores. Disconnecting from the
  // fourth seat keeps their attempt and every rival's result pending.
  const rooms=[];
  for (const user of users) rooms.push(await play(user,'join'));
  await untilOpening(rooms.at(-1));
  const roomId=rooms[0].id, plan=await bank(rooms[0]);
  assert.equal(new Set(plan.flat().map(item=>item.question.id)).size,8);
  const userItems=new Map(users.map(user => [user,plan[rooms.at(-1).players.find(p=>p.userId===user).seat-1]]));
  async function pair(user, acknowledgeLast = true) {
    await play(user,'qualification_start',{roomId});
    for (const [index,item] of userItems.get(user).entries()) {
      const fields={roomId,questionId:item.question.id};
      await play(user,'qualification_lock',{...fields,format:'duo'});
      await play(user,'qualification_answer',{...fields,optionId:item.answer.correctOptionId});
      if (index===0 || acknowledgeLast) await play(user,'qualification_next',fields);
    }
  }
  const expected=(await db.query(`SELECT p.user_id FROM kq_school_tournament_participants p
    JOIN kq_school_tournament_rooms r ON r.id=p.room_id WHERE r.id=$1
    ORDER BY md5(r.tie_seed::TEXT||p.user_id::TEXT) DESC LIMIT 1`,[roomId])).rows[0].user_id;
  const waitingOnVerdict=users.slice(0,3).find(user=>user!==expected);
  const waitingOnResults=users.slice(0,3).find(user=>user!==waitingOnVerdict);
  const fourth=users[3];
  const early=await play(fourth,'qualification_start',{roomId});
  const pendingId=early.qualification.question.id;
  for (const user of users.slice(0,3)) await pair(user,user!==waitingOnVerdict);
  await fixture.setTime('2026-11-28T13:00:00Z');
  const pending=await recover(waitingOnResults);
  assert.equal(pending.qualification.phase,'waiting');
  assert.equal(pending.qualification.qualified,null);
  assert.equal((await recover(fourth)).qualification.question.id,pendingId);
  await pair(fourth);
  const persisted=await recover(waitingOnResults);
  assert.deepEqual(persisted.eliminatedIds,[expected]);
  assert.equal(persisted.players.filter(p=>p.isActive).length,3);
  assert(persisted.players.every(p=>p.stageScore===2));
  const [firstReady,leaving]=users.filter(user=>user!==expected && user!==waitingOnVerdict);
  const ready=await play(firstReady,'qualification_continue',{roomId});
  assert.equal(ready.qualification.readyForNextRound,true);
  assert.equal(ready.stage,1);
  await play(leaving,'leave',{roomId});
  await fixture.setTime('2026-11-28T13:01:00Z');
  const stillReading=await recover(waitingOnVerdict);
  assert.equal(stillReading.qualification.phase,'reveal');
  assert.equal(stillReading.stage,1);
  assert.equal((await recover(firstReady)).qualification.readyForNextRound,true);
  await play(waitingOnVerdict,'qualification_next',{roomId,questionId:userItems.get(waitingOnVerdict)[1].question.id});
  assert.equal((await recover(firstReady)).stage,1);
  assert.equal((await play(waitingOnVerdict,'qualification_continue',{roomId})).stage,2);
  assert.equal((await db.query(`SELECT has_table_privilege('service_role','public.kq_school_tournament_rooms','select') AS can_read,
    has_function_privilege('authenticated','public.rpc_kq_school_tournament(uuid,jsonb,jsonb)','execute') AS can_play`)).rows[0].can_read,false);
  assert.equal((await db.query("SELECT has_function_privilege('authenticated','public.rpc_kq_school_tournament(uuid,jsonb,jsonb)','execute') AS can_play")).rows[0].can_play,false);
  scenarios++;

  if (cluster) {
    const contenders=[5,6].map(tournamentFixtureOwner);
    const [contestant]=contenders;
    let newRoom=await play(contestant,'join');
    newRoom=await play(contestant,'fill_opponents',{roomId:newRoom.id});
    await untilOpening(newRoom);
    newRoom=await play(contestant,'qualification_start',{roomId:newRoom.id});
    const [[question]]=await bank(newRoom);
    const target={roomId:newRoom.id,questionId:question.question.id};
    const duel=(action, extra) => ({action,requestKey:randomUUID(),...target,...extra});
    const command = (connection,input) => connection.query('SELECT public.rpc_kq_school_tournament($1,$2,$3) AS snapshot',[contestant,input,null]);
    const settle = promise => promise.then(result=>result.rows[0].snapshot,error=>error.message);
    const left=connect(), right=connect();
    const lock=await Promise.all([settle(command(left,duel('qualification_lock',{format:'duo'}))),
      settle(command(right,duel('qualification_lock',{format:'free'})))]);
    assert.equal(lock.filter(outcome=>outcome==='school_tournament_format_locked').length,1);
    const winner=lock.find(outcome=>typeof outcome==='object').room.qualification.format;
    const answer=winner==='duo'?{optionId:question.answer.correctOptionId}:{text:question.answer.answer};
    await db.exec(`CREATE FUNCTION hold_quiz_result() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF OLD.qualification_results IS DISTINCT FROM NEW.qualification_results AND NEW.user_id='${contestant}'::UUID THEN
        PERFORM pg_sleep(1);
      END IF; RETURN NEW; END $$;
      CREATE TRIGGER hold_quiz_result BEFORE UPDATE ON public.kq_school_tournament_participants
      FOR EACH ROW EXECUTE FUNCTION hold_quiz_result();`);
    const request=duel('qualification_answer',answer);
    const deliveries=await Promise.all([command(left,request),command(right,request)]);
    assert.deepEqual(deliveries.map(result=>result.rows[0].snapshot.replayed).sort(),[false,true]);
    const recovered=await recover(contestant);
    assert.equal(recovered.qualification.results.length,1);
    assert.equal(recovered.qualification.score,winner==='duo'?1:5);
    scenarios++;
  }

  // A join through the rollback format still runs the saved legacy engine.
  const legacy=await createTournamentFixture({legacy:true,now:'2026-11-27T13:00:00Z'});
  try {
    const joined=await legacy.request('POST',{action:'join',requestKey:randomUUID()},owner);
    const filled=await legacy.request('POST',{action:'fill_opponents',roomId:joined.body.room.id,requestKey:randomUUID()},owner);
    assert.equal(filled.status,200);
    assert.equal(filled.body.room.qualification,null);
    assert.equal(filled.body.room.question.options.length,4);
    assert(filled.body.room.closesAt);
    scenarios++;
  } finally { await legacy.close(); }

  // The actual compatibility filter evaluates the replay's ruleset in the
  // same database. Untimed qualification results never fill a timed legacy seat.
  const {createKqSchoolTournamentPlan}=await authorModule('kanab-quest-school-tournament-server.ts');
  const oldPlan=createKqSchoolTournamentPlan('rollback-legacy-replay');
  const legacyUser=tournamentFixtureOwner(7), newUser=tournamentFixtureOwner(8);
  const legacyState=(await db.query('SELECT public.rpc_kq_school_tournament($1,$2,$3) AS snapshot',
    [legacyUser,{action:'join',requestKey:randomUUID()},oldPlan])).rows[0].snapshot;
  assert.equal(legacyState.room.availableReplays,0);
  assert.equal((await act(legacyUser,'fill_replays',{roomId:legacyState.room.id})).body.code,'school_tournament_replays_unavailable');
  const newState=await play(newUser,'join');
  assert.equal(newState.availableReplays,1);
  const filled=await play(newUser,'fill_opponents',{roomId:newState.id});
  assert.equal(filled.players.find(player=>player.isReplay)?.userId,owner);
  scenarios++;

  await fixture.setTime('2026-11-29T23:00:01Z');
  await Promise.all([db.query('SELECT public.rpc_kq_school_tournament_settle_weekly()'),
    db.query('SELECT public.rpc_kq_school_tournament_settle_weekly()')]);
  const [{titles}]=(await db.query('SELECT titles FROM kq_school_tournament_players WHERE user_id=$1',[owner])).rows;
  const [{winner_room_id}]=(await db.query("SELECT winner_room_id FROM kq_school_tournament_weekly_editions WHERE edition_date='2026-11-29'")).rows;
  assert.equal(titles,1);
  assert.equal(winner_room_id,weeklyRoom);
  scenarios++;

  console.log(`Quiz Show SQL: ${scenarios} parcours ${cluster?'PostgreSQL natif':'PGlite'} valides, dont 4 joueurs humains en égalité et retour au format précédent.`);
} finally {
  await fixture.close();
  await cluster?.close();
}
