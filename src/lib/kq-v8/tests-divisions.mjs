// Exécuter avec node tests-divisions.mjs. Toutes les lignes de scores sont fictives.
import assert from 'node:assert/strict';
import {divisions} from './divisions.mjs';
import * as A from './arbitre.mjs';

const date = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0,10);
const ids = Array.from({length:12}, (_,i) => i+1);
const rows = (players, ties = {}) => players.map((id,i) => {
  const pos = ties[id] ?? i, n = players.length - 1;
  return {id, w:n-pos, d:0, l:pos, pts:100*(n-pos)/n, balance:0, edition:9};
});
const week = (sunday, list, count = 7) => Array.from({length:7}, (_,i) =>
  ({day:date(sunday,i-6), rows:i<count ? list : []}));
const sunday = '2026-12-27', next = '2027-01-03';
const group = week(sunday, rows(ids));
const pass = entries => entries;
const current = (db, history, target = date(history[6].day, 1)) => divisions(db,target,history,pass,A.week);
function memory(record = {}) {
  const stored = new Map(), periods = [];
  return {
    stored,periods,
    async latestDivision(inclusive) {
      const day = [...stored.keys()].filter(d=>d<=inclusive).sort().pop();
      return day ? {day,roster:structuredClone(stored.get(day))} : null;
    },
    async storeDivision(day,roster) {
      if (!stored.has(day)) stored.set(day,structuredClone(roster));
      return structuredClone(stored.get(day));
    },
    async period(start,until) {
      periods.push([start,until]);
      return Object.fromEntries(Object.entries(record).filter(([d])=>start<=d&&d<until));
    }
  };
}
async function test() {
  const db = memory();
  assert.equal((await current({},group)).day,null);
  assert.equal((await current(db,week('2026-12-26',rows(ids)))).day,null);
  assert.equal(db.stored.size,0);

  const first = await current(db,group);
  assert.equal(first.day,sunday);
  assert.equal(first.eligible,12);
  assert.equal(first.open,false);
  assert.deepEqual(first.d1,ids.slice(0,6));
  assert.deepEqual(first.d2,ids.slice(6));
  assert.deepEqual(first.promoted,[]);
  assert.deepEqual(db.periods,[]);
  // Dès lundi, aucun résultat de la semaine entamée ne peut modifier les divisions.
  const snapshot = await current(db,week('2027-01-02',rows(ids.slice().reverse())));
  assert.deepEqual(snapshot,first);
  assert.equal(db.stored.size,1);

  const small = await current(memory(),week(sunday,rows(ids.slice(0,11))));
  assert(small.open && small.eligible===11);
  const two = week(sunday,rows(ids),2);
  two[2].rows=rows([1,2,3]); // Seulement deux adversaires ce jour.
  assert.equal((await current(memory(),two)).eligible,0);
  two[2].rows=rows([1,2,3,4]);
  assert.equal((await current(memory(),two)).eligible,4);
  assert.equal((await current(memory(),week(sunday,rows(ids),3))).open,false);

  const even = await current(memory(),week(sunday,rows(ids,{7:5})));
  assert(even.tied && even.open && even.eligible===12);
  assert.deepEqual(even.d1,[]);
  async function second(list) {
    const d = memory();
    await current(d,group);
    const result = await current(d,week(next,list));
    assert.deepEqual(d.stored.get(sunday).d1,first.d1);
    return result;
  }
  const unchanged = await second(rows(ids));
  assert.deepEqual(unchanged.promoted,[]);
  const order=[7,8,1,2,3,4,5,6,9,10,11,12];
  const moved = await second(rows(order));
  assert.deepEqual(moved.promoted,[7]);
  assert.deepEqual(moved.relegated,[6]);
  assert.deepEqual(moved.d1,[7,1,2,3,4,5]);
  assert.deepEqual(moved.d2,[8,6,9,10,11,12]);
  // Égalités en tête de D2, en fin de D1, puis entre les deux candidats.
  for(const list of [rows(order,{8:0}),rows(order,{6:6}),rows(ids,{7:5})]) {
    const hold = await second(list);
    assert(!hold.open && hold.tied);
    assert.deepEqual(hold.promoted,[]);
    assert.deepEqual(hold.relegated,[]);
    assert.deepEqual(hold.d1,first.d1);
  }
  const equalPoints = rows(ids,{7:5});
  equalPoints[6].balance=1;
  const decided = await second(equalPoints);
  assert.deepEqual(decided.promoted,[7]);
  assert.deepEqual(decided.relegated,[6]);
  const replacement = [1,2,3,4,5,7,8,9,10,11,12,13];
  const filled = await second(rows(replacement));
  assert.deepEqual(filled.promoted,[7]);
  assert.deepEqual(filled.relegated,[]);
  assert.deepEqual(filled.d1,[1,2,3,4,5,7]);
  const vacancy = await second(rows(replacement,{8:5}));
  assert(vacancy.tied && !vacancy.d1.includes(7) && !vacancy.d1.includes(8));
  assert.deepEqual(vacancy.promoted,[]);
  // Le serveur a manqué une clôture. Il doit appliquer la semaine précédente
  // avant la suivante et utiliser la ligne immuable en cas de course.
  const history=Object.fromEntries(group.map(d=>[d.day,d.rows]));
  const catchUp=memory(history);
  const secondWeek=week(next,rows(order));
  const results=await Promise.all([current(catchUp,secondWeek),current(catchUp,secondWeek)]);
  assert(results.every(x=>x.day===next));
  for (const x of results) assert.deepEqual(x,moved);
  assert.equal(catchUp.stored.size,2);
  assert(catchUp.periods.every(([a,b])=>a==='2026-12-21'&&b==='2026-12-28'));
  const gone=await current(catchUp,week('2027-01-10',[]));
  assert(gone.open && gone.eligible===0);
  assert.deepEqual(gone.d1,[]);
  // Lecture partielle si le premier écran s'ouvre en cours de semaine.
  const partial=memory(history);
  const known=Array.from({length:7},(_,i)=>({day:date(sunday,i-2),rows:i<3?rows(ids):rows(order)}));
  assert.deepEqual(await current(partial,known),first);
  assert.deepEqual(partial.periods,[['2026-12-21','2026-12-25']]);
  // Le calendrier suit les dates de clôture même sur des journées de 23 h ou 25 h.
  for (const end of ['2027-03-28','2027-10-31']) {
    const dst = memory();
    dst.stored.set(date(end,-7),db.stored.get(sunday));
    assert.equal((await current(dst,week(date(end,-1),rows(order)))).day,date(end,-7));
    assert.equal((await current(dst,week(end,rows(order)))).day,end);
    assert.deepEqual(dst.periods,[]);
  }
  console.log('OK · Ligue ouverte, seuils, dimanche, montée, trois égalités, absence, rattrapage et concurrence.');
}
test().catch(error=>{console.error(error);process.exitCode=1});
