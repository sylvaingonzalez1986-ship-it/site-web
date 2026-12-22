// Exécuter avec node tests-service.mjs. Aucune connexion et aucune donnée réelle.
import assert from 'node:assert/strict';
import {run} from './service.mjs';
import K from './moteur.mjs';
import * as A from './arbitre.mjs';

const noon = d => Date.parse(d + 'T12:00:00Z');
const alice = {id: 101, owner: 'prive-A', name: 'Joueuse A', owned: [1,1,2,3,4]};
const bob   = {id: 278, owner: 'prive-B', name: 'Joueur B', owned: [1,2]};
const charlie = {id: 312, owner: 'prive-C', name: 'Joueur C', owned: [1,1]};
const deck = K.models[0][1].slice();

function memory() {
  const keys = new Map(), seeds = new Map(), reads = [];
  let refuseWrite = false;
  const key = (owner, day) => day+':'+owner;
  return {
    reads, keys,
    interrupt: () => { refuseWrite = true; },
    async seed(day) {
      if (!seeds.has(day)) seeds.set(day, (0x1234feed + seeds.size) >>> 0);
      return seeds.get(day);
    },
    async get(owner, day) {
      return structuredClone(keys.get(key(owner, day)) ?? null);
    },
    async recent(owner, before) {
      return [...keys.values()].filter(r => r.owner === owner && r.day < before && r.entry)
        .sort((a,b) => b.day.localeCompare(a.day)).slice(0,2).map(r => r.entry.buddie);
    },
    async save(owner, day, expected, state, entry) {
      if (refuseWrite) {refuseWrite = false; return false;}
      const k = key(owner, day), old = keys.get(k);
      if ((old?.revision ?? null) !== expected || old?.entry) return false;
      const revision = old ? old.revision + 1 : 0;
      keys.set(k, structuredClone({day, owner, revision, state, entry}));
      return true;
    },
    async entries(day) {
      reads.push(day);
      return [...keys.values()].filter(r => r.day === day && r.entry)
        .map(r => structuredClone({...r.entry, owner: r.owner, seed: r.state.seed}));
    }
  };
}

function checkPublic(value) {
  const json = JSON.stringify(value);
  assert(!/prive-|"(owner|seed|model|state|email)":/.test(json), 'Champ interne transmis');
  if (value.game) assert.equal(value.game.rolls.length, value.game.at + 1);
}

const rejected = (promise, status) => assert.rejects(promise, e => e.status === status && !!e.message);
const start = (day,buddie=1,skill=K.pool(buddie)[0]) => ({action:'start',day,buddie,skill,deck});
const see = (db,who,day,when=noon(day)) => run(db,who,{action:'board',day},when);
function move(x,who) {
  const dice = [...x.game.rolls[x.game.at],0];
  const n = (who.id + x.game.at) % 4;
  return {day:x.day, action:'step', revision:x.revision,
    dice:dice.slice(n).concat(dice.slice(0,n)), id:0, boost:x.game.rerollValue ?? -1, aim:who.id%3};
}
async function finish(db,who,x) {
  for (let k=0;!x.finished;k++) {
    assert(k<6);
    checkPublic(x);
    x = await run(db,who,move(x,who),noon(x.day));
  }
  assert.equal(x.game,null);
  checkPublic(x);
  return x;
}

async function duel() {
  const db = memory(), d='2026-12-20', t=noon(d);
  for (const me of [null, {...alice, id: -1}, {...bob, owner: ''}]) {
    await rejected(run(db, me, {action:'board'}, t),403);
  }
  let x = await see(db, alice, d);
  assert.equal(x.day,d);
  assert.equal(x.liveDay,d);
  assert.equal(x.endsAt, Date.parse('2026-12-20T20:00:00Z'));
  assert.equal(x.game,null);
  assert.equal(x.revision,null);
  assert.deepEqual(x.owned,[1,2,3,4]);
  assert.deepEqual(x.entries,[]);
  assert.deepEqual(x.rows,[]);
  assert.deepEqual(x.weekly,[]);
  assert.deepEqual(x.history,[]);
  assert(!db.reads.includes(d));
  await rejected(run(db,alice,{...start(d), owner:bob.owner},t),400);
  await rejected(run(db,alice,{...start(d), seed:5},t),400);
  await rejected(run(db,alice,start(d,7),t),403);
  await rejected(run(db,alice,start(d,3,7),t),400);
  await rejected(run(db,alice,{...start(d),deck:[34]},t),400);
  await rejected(run(db,alice,{action:'board',day:'2026-12-21'},t),404);
  await rejected(run(db,alice,{action:'board',day:'2026-12-19'},t),404);
  assert.equal(db.keys.size,0);

  const racing = await Promise.allSettled([run(db,alice,start(d,1,1),t),run(db,alice,start(d,2),t)]);
  assert.equal(racing.filter(p => p.status==='rejected' && p.reason.status===409).length,1);
  assert.equal(db.keys.size,1);
  x = racing.find(p=>p.status==='fulfilled').value;
  assert.equal(x.game.skills[0],1);
  assert.equal(x.revision,0);
  checkPublic(x);
  await rejected(run(db,alice,start(d),t),409);
  await rejected(run(db,bob,move(x,bob),t),409);
  const dice = [...x.game.rolls[0],0], roll = {action:'reroll',day:d,revision:0,dice,value:dice[0]};
  await rejected(run(db,alice,{...roll,value:9},t),400);
  x = await run(db,alice,roll,t);
  assert(x.game.rerollFace >= 4 && x.game.rerollFace <= 6);
  assert.equal(x.revision,1);
  const resumed = await see(db,alice,d);
  assert.deepEqual(resumed.game,x.game);
  await rejected(run(db,alice,roll,t),409);
  assert.deepEqual(await run(db,alice,{...roll,revision:1},t),x);
  await rejected(run(db,alice,{...roll,revision:1,value:dice[1]},t),400);
  await rejected(run(db,alice,{...move(x,alice),boost:-1},t),400);
  await rejected(run(db,alice,{...move(x,alice),total:[50,50,50,50]},t),400);
  await rejected(run(db,alice,{...move(x,alice),dice:[6,6,6,0]},t),400);
  await rejected(run(db,alice,{...move(x,alice),revision:0},t),409);
  db.interrupt();
  await rejected(run(db,alice,move(x,alice),t),409);
  assert.deepEqual((await see(db,alice,d)).game,x.game);
  const twoTabs = await Promise.allSettled([run(db,alice,move(x,alice),t),run(db,alice,move(x,alice),t)]);
  assert.equal(twoTabs.filter(p=>p.status==='rejected' && p.reason.status===409).length,1);
  x = twoTabs.find(p=>p.status==='fulfilled').value;
  assert.equal(x.revision,2);
  assert.equal(x.game.at,1);
  const sealed = await finish(db,alice,x);
  await rejected(run(db,alice,{...move(x,alice),revision:sealed.revision},t),409);
  const alone = await see(db,alice,d);
  checkPublic(alone);
  assert.equal(alone.entries.length,1);
  assert.equal(alone.rows[0].rank,null);
  assert.equal(alone.rows[0].pts,null);
  assert.equal(alone.rows[0].l,0);
  assert.equal(alone.loic.name,'Loïc');

  db.reads.length=0;
  let y = await run(db,bob,start(d,2),t);
  assert.deepEqual(y.game.rolls[0],dice.slice(0,3));
  const privateView = await see(db,bob,d);
  checkPublic(privateView);
  assert(!JSON.stringify(privateView).includes(alice.name));
  assert.deepEqual(privateView.entries,[]);
  assert.deepEqual(privateView.rows,[]);
  assert.equal(privateView.loic,null);
  assert(!db.reads.includes(d));
  await finish(db,bob,y);
  const [a,b] = await Promise.all([see(db,alice,d),see(db,bob,d)]);
  checkPublic(a);
  checkPublic(b);
  assert.deepEqual(a.entries,[...b.entries].reverse());
  assert.deepEqual(a.rows,b.rows);
  assert.deepEqual(a.entries.map(e => e.id),[alice.id,bob.id]);
  assert.equal(a.rows.reduce((n,r)=>n+r.pts,0),100);
  const match = A.match(...a.entries);
  assert.equal(a.rows.find(r=>r.id===alice.id).w,Number(match.winner===1));
  assert.deepEqual(a,await see(db,alice,d));
  const third = await run(db,charlie,start(d,1),t);
  await finish(db,charlie,third);
  const trio = await see(db,bob,d);
  assert.equal(trio.entries.length,3);
  assert(trio.rows.every(r => r.w+r.l+r.d===2));
  assert.deepEqual(A.match(...(await see(db,alice,d)).entries.slice(0,2)),match);
  const after = Date.parse('2026-12-20T20:00:00Z');
  await rejected(run(db,alice,start(d),after),409);
  const next = await run(db,alice,{action:'board'},after);
  assert.equal(next.day,'2026-12-21');
  assert.equal(next.history[0].day,d);
  assert.deepEqual(next.rest,[1]);
  assert.deepEqual((await run(db,charlie,{action:'board'},after)).rest,[]);
  assert.deepEqual((await run(db,bob,{action:'board'},after)).rest,[2]);
  assert.equal(next.weekly.length,3);
  assert.deepEqual(next.entries,[]);
  await rejected(run(db,alice,start(next.day,1),after),409);
  assert.deepEqual((await see(db,alice,d,after)).entries.length,3);
}

async function datesAndRotation() {
  const db = memory();
  const dates = Array.from({length:10},(_,i)=>'2026-03-'+String(21+i));
  const closed = [];
  for (let i=0;i<9;i++) {
    const d = dates[i], t = noon(d);
    const before = await see(db,alice,d);
    assert.deepEqual(before.rest, i<2 ? (i?[1]:[]) : [1+(i-1)%3,1+(i-2)%3]);
    if (i===6) await rejected(run(db,alice,start(d,2),t),409);
    // Bob ne finit pas le cinquième jour. Son dernier Buddie joué reste donc
    // celui du quatrième jour.
    for (const [who,b] of [[alice,1+i%3],[bob,1+(i>4?i-1:i)%2],[charlie,1]]) {
      const first = await run(db,who,start(d,b),t);
      if (i===4 && who!==alice) continue;
      await finish(db,who,first);
    }
    const board = await see(db,alice,d);
    if (i===4) assert.equal(board.rows[0].rank,null);
    closed.push(board.rows.filter(r=>r.pts!==null));
  }
  const b = await see(db,alice,dates[9]);
  assert.deepEqual(b.weekly,A.week(closed.slice(2)));
  assert.equal(b.history.length,7);
  assert.equal(b.weekly.find(r=>r.id===alice.id).best.length,5);
  assert.deepEqual(b.history.map(x=>x.day),dates.slice(2,9).reverse());
  assert.equal(b.history.find(x=>x.day===dates[4]).pts,null);
  await rejected(see(db,alice,dates[1],noon(dates[9])),404);
  await rejected(see(db,bob,dates[4],noon(dates[9])),404);
  await rejected(run(db,bob,{action:'step',day:dates[4],revision:0},noon(dates[9])),409);
  assert.equal((await see(db,alice,'2026-03-29',noon(dates[9]))).endsAt, Date.parse('2026-03-29T19:00:00Z'));
  assert.equal((await see(db,alice,'2026-03-28',noon(dates[9]))).endsAt, Date.parse('2026-03-28T20:00:00Z'));
  const gone = await see(db,alice,'2026-04-15');
  assert.deepEqual(gone.weekly,[]);
  assert.deepEqual(gone.history,[]);
}

async function pulseAndPeriod() {
  const db = memory();
  const d='2026-09-10', t=noon(d), yesterday='2026-09-09';
  const account = {...alice, owned: []};
  let periods=0, counts=0;
  db.count = async day => {
    assert.equal(day, d);
    counts++;
    return [...db.keys.values()].filter(r=>r.day===day && r.entry).length;
  };
  await finish(db,account,await run(db,alice,start(yesterday),noon(yesterday)));
  await finish(db,bob,await run(db,bob,start(yesterday),noon(yesterday)));
  await finish(db,bob,await run(db,bob,start(d,2),t));
  const pulse = {action:'pulse',day:d};
  assert.deepEqual(await run(db,account,pulse,t),{day:d, now:t, total:null});
  const inProgress = await run(db,alice,start(d,2),t);
  assert.deepEqual(await run(db,account,pulse,t),{day:d, now:t, total:null});
  assert.equal(counts,0);
  await finish(db,account,inProgress);
  assert.deepEqual(await run(db,account,pulse,t),{day:d, now:t, total:2});
  assert.deepEqual(db.reads,[]);
  assert.equal(counts,1);
  const tomorrow = noon('2026-09-11');
  assert.deepEqual(await run(db,account,pulse,tomorrow),{day:'2026-09-11',now:tomorrow,total:null});
  assert.equal(counts,1);
  const before = await see(db,alice,d);
  assert.equal(db.reads.length,8);
  const grouped = {[yesterday]: await db.entries(yesterday)};
  db.period = async (from,until) => {
    periods++;
    assert.equal(from,'2026-09-03');
    assert.equal(until,d);
    return grouped;
  };
  db.reads.length=0;
  assert.deepEqual(await see(db,alice,d),before);
  assert.deepEqual(db.reads,[d]);
  assert.equal(periods,1);
  db.reads.length=0;
  const archive = await see(db,alice,yesterday,t);
  assert.deepEqual(archive.weekly,before.weekly);
  assert.equal(archive.entries.length,2);
  assert.equal(periods,2);
  assert.deepEqual(db.reads,[]);
  checkPublic(archive);
}

async function signatureCutover() {
  const effects = new Map(), common = new Set();
  for (let id=1; id<=52; id++) {
    const power = K.signature(id);
    assert.equal(power,K.pool(id)[0]);
    assert(K.skill[power], K.profile(id).name);
    effects.set(power, (effects.get(power) ?? 0)+1);
    if (K.profile(id).rarity === 'common') common.add(power);
  }
  assert.equal(effects.size,7);
  assert.equal(common.size,7);
  assert.deepEqual([4,6,9].map(K.signature),[6,3,7]);
  assert.equal(K.signature(0),0);

  const variable = 'KQ_BUDDIE_SIGNATURE_FIRST_DAY';
  const restore = process.env[variable];
  const db = memory(), old = '2026-12-22', next = '2026-12-23';
  const tick = Date.parse(old + 'T20:00:00Z'); // 21 h à Paris en décembre.
  try {
    delete process.env[variable];
    assert.equal((await see(db, alice, old, tick-1)).fixedBuddyPowers, false);
    assert.equal((await see(db, alice, next, tick)).fixedBuddyPowers, true);
    process.env[variable] = '2026-02-31'; // Invalide même si Date.parse normalise.
    assert.equal((await see(db, alice, old)).fixedBuddyPowers, false);
    process.env[variable] = next;
    assert.equal((await see(db, alice, old)).fixedBuddyPowers,false);
    const legacy = await run(db,alice,start(old,1,1),noon(old));
    assert.equal(legacy.game.skills[0],1); // Pouvoir historique différent de la signature.
    const reloaded = await see(db,alice,old);
    assert.equal(reloaded.game.skills[0],1);
    await finish(db,alice,legacy);
    await finish(db,bob,await run(db,bob,start(old,2),noon(old)));
    const before = await see(db,alice,old,tick-1);
    assert.equal(before.fixedBuddyPowers,false);
    assert.equal(before.rows.length,2);

    const closed = await see(db,alice,old,tick);
    assert.deepEqual(closed.rows,before.rows);
    assert.deepEqual(closed.entries,before.entries);
    assert.equal(closed.fixedBuddyPowers,false);
    assert.equal((await see(db,alice,next,tick)).fixedBuddyPowers,true);
    await rejected(run(db,alice,start(next,1,1),tick),409); // Buddie au repos.
    await rejected(run(db,charlie,start(next,1,1),tick),400); // Autorisé anciennement; refusé après la bascule.
    assert.equal(await db.get(charlie.owner,next),null);
    const started = await run(db,charlie,start(next),tick);
    assert.equal(started.game.skills[0],K.signature(1));
    assert.equal((await see(db,charlie,next,tick)).game.skills[0],K.signature(1));
    await finish(db,charlie,started);
  } finally {
    if (restore === undefined) delete process.env[variable];
    else process.env[variable] = restore;
  }
}

(async () => {
  await duel();
  await datesAndRotation();
  await pulseAndPeriod();
  await signatureCutover();
  console.log('OK · Contrat de service, sessions séparées, confidentialité, reprise, relance, conflits concurrents, duels et archives.');
  console.log('OK · 9 journées, collections de 1 à 4 Buddies, clôture de Paris, semaine et jour sans adversaire.');
  console.log('OK · Actualisation légère, historique groupé, validation sans relecture de collection.');
  console.log('OK · Les 52 signatures, clôture de Paris et conservation des parties et classements historiques.');
})().catch(err=>{console.error(err); process.exitCode=1;});
