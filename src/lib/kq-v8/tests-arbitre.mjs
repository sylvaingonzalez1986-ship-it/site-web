// Exécuter avec node tests-arbitre.mjs. Données locales, aucun compte ni réseau.
import assert from 'node:assert/strict';
import * as A from './arbitre.mjs';
import K from './moteur.mjs';
import Cup from './championnat.mjs';
const copy = v => JSON.parse(JSON.stringify(v));
const deck = K.models[0][1];

function dates() {
  const close = [
    ['2026-03-28',20], ['2026-03-29',19], ['2026-03-30',19],
    ['2026-10-24',19], ['2026-10-25',20], ['2026-10-26',20],
    ['2026-12-31',20], ['2027-01-01',20],
  ];
  for (const [day,hour] of close) {
    const endsAt = Date.parse(day+'T'+hour+':00:00Z');
    assert.deepEqual(A.cycle(endsAt-1),{day,endsAt});
    assert.equal(A.cycle(endsAt).day,new Date(endsAt+86400000).toISOString().slice(0,10));
  }
  for (const [date,hours] of [['2026-03-28T20:00Z',23],['2026-10-24T19:00Z',25],['2026-12-31T20:00Z',24]]) {
    const t = Date.parse(date);
    assert.equal(A.cycle(t).endsAt-t,hours*3600000);
  }
  assert.throws(()=>A.cycle(NaN));
}
function placings() {
  const g = A.init(129,deck,3,1), dice=[...g.rolls[0],0], choice=dice[1];
  assert.throws(()=>A.init(-1,deck,3,1));
  assert.throws(()=>A.init(129,deck,0,1));
  assert.throws(()=>A.init(129,deck,3,7));
  assert.throws(()=>A.init(129,deck.slice(1),3,1));
  assert.throws(()=>A.entry(g,1,'partiel'));
  assert.throws(()=>A.step(g,{dice:[1,1,1,0]}));
  assert.throws(()=>A.step(g,{dice,id:34}));
  assert.throws(()=>A.step(g,{dice,boost:choice}));
  for (const bad of [{dice,bonus:[50,50,50,50]},{dice,id:'0'},{dice,boost:null},{dice,score:1},{dice,seed:42}]) {
    assert.throws(()=>A.step(g,bad));
  }
  assert.throws(()=>A.relance(g,dice,0));
  assert.throws(()=>A.relance(g,dice,7));
  assert.throws(()=>A.relance(g,[...dice,choice],choice));
  assert.throws(()=>A.relance(A.init(129,deck,3,2),dice,choice));
  const pending = A.relance(g,dice,choice);
  assert(!('rerollFace' in g));
  assert.deepEqual(A.relance(pending,dice,choice),pending);
  assert([4,5,6].includes(pending.rerollFace));
  assert.deepEqual(A.view(pending).rerollDice,dice);
  assert.equal(A.view(pending).rerollValue,choice);
  assert.equal(A.view(pending).rerollFace,K.lock(g,0,dice,0,choice).faces[1]);
  assert.throws(()=>A.step(pending,{dice,boost:-1}));
  assert.throws(()=>A.step(pending,{dice,boost:dice[0]}));
  assert.throws(()=>A.relance(pending,dice,dice[0]));
  const moved = [dice[0],0,dice[2],choice], next = A.step(copy(pending),{dice:moved,boost:choice});
  assert.equal(next.log[0].a.faces[3],pending.rerollFace);
  for (const key of ['rerollDice','rerollValue','rerollFace']) assert(!(key in next));
  assert.throws(()=>A.relance(next,[...next.rolls[1],0],next.rolls[1][0]));
  const before = copy(next), view = A.view(next);
  view.rolls[0][0]=42; view.log[0].a.total[0]=42;
  assert.deepEqual(next,before);
  const c = A.step(next,{dice:[...next.rolls[1],0]});
  for (const aim of [undefined,3,-1,'0']) assert.throws(()=>A.step(c,{dice:[...c.rolls[2],0],aim}));
  const damaged = A.step(c,{dice:[...c.rolls[2],0],aim:2});
  assert.equal(damaged.log[2].a.aim,2);
  assert.throws(()=>A.step(damaged,{dice:[...damaged.rolls[3],0],boost:damaged.rolls[3][0]}));
}
function player(seed,id,variant=id) {
  const skill=1+variant%7, model=K.models[variant%K.models.length][1];
  let g = A.init(seed,model,1,skill);
  const key = A.view(g);
  assert.equal(key.rolls.length,1);
  while (!g.over) {
    const state=A.view(g);
    assert(!('model' in state) && !('seed' in state));
    assert.deepEqual(state.rolls,g.rolls.slice(0,g.at+1));
    const moves=K.options(g,0),powered=moves.filter(o=>o.boost!==-1), pool=powered.length?powered:moves;
    const {dice,id,boost}=pool[(variant*7+g.at*11)%pool.length];
    if (skill===1 && boost!==-1) g=A.relance(g,dice,boost);
    const action={dice,id,boost,aim:variant%3};
    const expected=Cup.step(g,action);
    g=A.step(copy(g),action);
    assert.deepEqual(g.log,expected.log);
  }
  assert.throws(()=>A.step(g,{dice:[]}));
  assert.throws(()=>A.entry(g,0,'témoin'));
  assert.throws(()=>A.entry(g,-1,'témoin'));
  assert.throws(()=>A.entry(g,id,''));
  const e=A.entry(g,id,'Joueur '+id);
  assert(!('seed' in e) && !('model' in e));
  assert.deepEqual(e.plays,g.log.map(m=>m.a));
  return e;
}
// Énumérer tous les replays et attribuer les scores sans cache de totaux.
function counts(entries) {
  const rec=entries.map(e=>({id:e.id,w:0,l:0,d:0,balance:0}));
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
    const a=entries[i], b=entries[j], m=Cup.match(a,b);
    assert.deepEqual(A.match(a,b),m);
    assert.equal(A.match(b,a).winner+m.winner,0);
    rec[i].balance+=m.points[0]-m.points[1];
    rec[j].balance+=m.points[1]-m.points[0];
    rec[i][['l','d','w'][m.winner+1]]++;
    rec[j][['w','d','l'][m.winner+1]]++;
  }
  for(const row of rec){
    row.pts=Math.round(1000*(row.w+.5*row.d)/(entries.length-1))/10;
  }
  const cmp=(a,b)=>b.pts-a.pts||b.balance-a.balance;
  for(const row of rec)row.rank=1+new Set(rec.filter(other=>cmp(other,row)<0).map(r=>[r.pts,r.balance].join('/'))).size;
  return rec.sort((a,b)=>cmp(a,b)||a.id-b.id);
}
function multiplayer() {
  const entries = Array.from({length:42},(_,i)=>player(431,1001+37*i));
  const [a,b]=entries, changed=player(432,501);
  assert.deepEqual(A.table([]),[]);
  assert.deepEqual(A.table([a]).map(r=>[r.rank,r.pts,r.w,r.l,r.d]),[[null,null,0,0,0]]);
  assert.deepEqual(A.table([a,copy(a)]),A.table([a]));
  assert.throws(()=>A.table([a,{...b,id:a.id}]));
  assert.throws(()=>A.table([a,changed]));
  assert.throws(()=>A.match(a,a));
  assert.throws(()=>A.match(a,changed));
  assert.throws(()=>A.table([a,{...b,id:0}]));
  assert.throws(()=>A.table([a,{...b,edition:7}]));
  assert.throws(()=>A.table([a,{...b,seed:431}]));
  const before=copy(entries), rank=A.table(entries);
  assert.deepEqual(rank,A.table([...entries].reverse()));
  assert.deepEqual(rank.map(({id,w,l,d,pts,rank,balance})=>({id,w,l,d,pts,rank,balance})),counts(entries));
  assert.deepEqual(entries,before);
  const tie=A.table([a,{...a,id:1,name:'Autre'}]);
  assert.deepEqual(tie.map(r=>[r.rank,r.pts,r.d]),[[1,50,1],[1,50,1]]);
  // 500 identifiants de test, 124 750 confrontations distinctes.
  const big=Array.from({length:500},(_,j)=>({...entries[j%42],id:j+1,name:'Essai '+j}));
  const bigRanks=A.table(big);
  assert.equal(bigRanks.length,500);
  assert(bigRanks.every(r=>r.w+r.d+r.l===499));
  assert.equal(bigRanks.reduce((s,r)=>s+r.w-r.l,0),0);
  const w=A.week([[{...a,pts:100}],[],[{...a,pts:85}],[],[{...a,pts:30}],[],[{...a,pts:null}],[]]);
  assert.deepEqual(w[0].best,[85,30]);
  assert.equal(w[0].pts,115);
  assert.equal(A.week([A.table([a])])[0].rank,null);
}
function newJury() {
  const match=[[22,6,19,17],[6,23,21,14]];
  assert.equal(K.jury(match,8).winner,0);
  assert.equal(K.jury(match).winner,1);
  assert.equal(K.jury(match).tieIndex,1);
  assert.equal(K.jury([[22,6,19,12],match[1]]).winner,-1);
  assert.equal(K.jury([[16,19,20,15],[19,15,16,20]]).winner,0);
  assert.equal(K.jury([[16,21,0,22],[18,0,25,16]]).tieIndex,2);
  assert.equal(K.jury([[1,2,4,3],[2,1,3,5]]).tieIndex,3);
  assert.equal(K.jury([[21,20,19,1],[20,19,18,40]]).winner,1);
  const a=player(903,121),b=player(903,126);
  assert.throws(()=>A.match(a,{...b,edition:8}));
  const row=(id,w,l,balance)=>({id,w,l,d:0,edition:9,balance,pts:Math.round(1000*w/(w+l))/10});
  const first=Array.from({length:5},(_,i)=>[i<3?row(1,2,1,0):row(1,1,1,0),i<3?row(2,1,0,0):row(2,0,1,0)]);
  assert.deepEqual(A.week(first).map(r=>[r.rank,r.pts]),[[1,300],[1,300]]);
  first[0][0].balance=1;
  assert.deepEqual(A.week(first).map(r=>r.rank),[1,2]);
  assert.equal(A.week(first)[0].average,0.07);
  const picked=A.week([...first,[row(1,1,1,2)]]);
  assert.equal(picked[0].average,0.27);
}
newJury();
dates();
placings();
multiplayer();
console.log('OK · Paris à 21 h, changements d’heure, dés cachés, relance définitive, 7 pouvoirs, 861 comparaisons de replays et classement à 500 joueurs.');
