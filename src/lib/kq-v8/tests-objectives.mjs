import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as A from './arbitre.mjs';
import Cup from './championnat.mjs';
import K from './moteur.mjs';
import {readArenaObjectives} from './objectives.mjs';
import {createArenaObjectiveSource} from './objectives-depot.mjs';

const owner='a',playerId=1;
const now=Date.parse('2026-12-29T12:00:00Z');
const liveDay='2026-12-29';

function make(day,buddie,id,variant,skill=K.signature(buddie),seed=431) {
  let g=A.init(seed,K.models[variant%K.models.length][1],buddie,skill,Cup.formatFor(day));
  while(!g.over) {
    const moves=K.options(g,0),powered=moves.filter(o=>o.boost!==-1),pool=powered.length?powered:moves;
    const {dice,id,boost}=pool[(variant*7+g.at*11)%pool.length];
    if(skill===1 && boost!==-1)g=A.relance(g,dice,boost);
    g=A.step(g,{dice,id,boost,aim:variant%3});
  }
  // SQL persistée en édition 8 ; l'édition réelle est reconstruite par date.
  return {...A.entry(g,id,'Joueur '+id),edition:8};
}
const row=(day,ownerId,entry)=>({owner_id:ownerId,day,entry,submitted_at:day+'T12:00:00Z'});
const complete=(day,buddie=1,id=playerId,variant=1,skill=K.signature(buddie))=>row(day,id===playerId?owner:'b'+id,make(day,buddie,id,variant,skill));
const normalized=(row)=>({...row.entry,edition:Cup.formatFor(row.day)});
function source(rows,opts={}) {
  const calls=[];
  return {calls,
    own(o,d){calls.push(['own',o,d]);return rows.filter(r=>r.owner_id===o&&r.day<=d);},
    closed(dates,max){calls.push(['closed',dates,max]);if(opts.rejectDay&&dates.includes(opts.rejectDay))throw Error('lecture incomplète'); const out=rows.filter(r=>dates.includes(r.day));if(out.length>max)throw Error('budget dépassé');return out;}
  };
}
const read=(rows,opts)=>readArenaObjectives(source(rows,opts),owner,playerId,now);
function winnerAndLoser(day,buddie) {
  // Chercher seulement parmi les véritables dépôts produits par le moteur.
  for(let i=1;i<12;i++){
    const mine=complete(day,buddie,playerId,i);
    for(let j=12;j<25;j++){
      const other=complete(day,1,2,j);
      if(A.match(normalized(mine),normalized(other)).winner===1)return [mine,other];
    }
  }
  throw Error('Aucun témoin gagnant');
}

test('aucune participation = progression exacte vide, sans lecture des autres joueurs',async()=>{
  const s=source([complete(liveDay,1,2)]);
  assert.deepEqual(await readArenaObjectives(s,owner,playerId,now),{days:0,buddies:0,wins:0,powers:0,podium:false});
  assert.deepEqual(s.calls,[['own',owner,liveDay]]);
});

test('la journée en cours est un dépôt, aucun résultat humain consulté avant clôture',async()=>{
  const s=source([complete(liveDay),complete(liveDay,2,2)]);
  assert.deepEqual(await readArenaObjectives(s,owner,playerId,now),{days:1,buddies:1,wins:0,powers:0,podium:false});
  assert.deepEqual(s.calls,[['own',owner,liveDay]]);
});

test('le vrai arbitre distingue victoire, nul et journée sans adversaire',async()=>{
  const [mine,other]=winnerAndLoser('2026-12-25',1);
  const tie=complete('2026-12-26',2);
  const equal=row(tie.day,'b2',{...tie.entry,id:2,name:'Autre'});
  const solo=complete('2026-12-27',3);
  assert.equal(A.match(normalized(tie),normalized(equal)).winner,0);
  assert.deepEqual(await read([mine,other,tie,equal,solo]),{days:3,buddies:3,wins:1,powers:1,podium:false});
});

test('plusieurs adversaires battus la même journée ne gonflent pas le nombre de journées gagnées',async()=>{
  const [mine,other]=winnerAndLoser('2026-12-24',1);
  const extra=row(mine.day,'b3',{...other.entry,id:3,name:'Troisième'});
  assert.equal(A.match(normalized(mine),normalized(extra)).winner,1);
  const p=await read([mine,other,extra]);
  assert.equal(p.wins,1);assert.equal(p.days,1);assert.equal(p.powers,1);
});

test('une victoire ancienne ne valide pas les pouvoirs fixes de la nouvelle édition',async()=>{
  const pre=winnerAndLoser('2026-12-22',1);
  const after=winnerAndLoser('2026-12-25',2);
  assert.equal((await read([...pre,...after])).wins,2);
  assert.equal((await read([...pre,...after])).powers,1);
});

test('les seuils de diversité et journées reposent sur des dépôts distincts et les trois signatures gagnantes',async()=>{
  const rows=[];
  for(let i=0;i<10;i++){
    const day='2026-12-'+String(i+19).padStart(2,'0');
    rows.push(...winnerAndLoser(day,1+(i%5)));
  }
  const p=await read(rows);
  assert.equal(p.days,10);assert.equal(p.buddies,5);assert.equal(p.wins,10);
  assert.equal(p.powers,new Set([1,2,3,4,5].map(K.signature)).size);
  assert.equal(p.podium,false);
});

test('un témoin Loïc, une entrée contradictoire ou un dépôt absent du relevé ne sont jamais des preuves',async()=>{
  const mine=complete('2026-12-25');
  const loic=row(mine.day,'fake',{...mine.entry,id:-1,name:'Loïc'});
  await assert.rejects(read([mine,loic]));
  await assert.rejects(read([mine,mine]));
  await assert.rejects(readArenaObjectives({own:()=>[mine],closed:()=>[]},owner,playerId,now));
  await assert.rejects(readArenaObjectives({own:()=>[{...mine,owner_id:'b2'}],closed:()=>[]},owner,playerId,now));
  await assert.rejects(readArenaObjectives({own:()=>[{...mine,entry:{...mine.entry,id:2}}],closed:()=>[]},owner,playerId,now));
});

function weekRows() {
  const rows=[];
  // Sur 3 jours, quatre joueurs à égalité : le véritable classement
  // les départage ex aequo 1 ; chacun a bien trois journées admissibles.
  for(const day of ['2026-12-23','2026-12-24','2026-12-25']){
    const mine=complete(day);
    rows.push(mine,...[2,3,4].map(id=>row(day,'b'+id,{...mine.entry,id,name:'Joueur '+id})));
  }
  return rows;
}
test('podium calculé avec le vrai classement de la semaine civile close et trois journées qualifiantes',async()=>{
  const rows=weekRows();
  const actual=A.week(['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27']
    .map(day=>A.table(rows.filter(r=>r.day===day).map(normalized)).filter(r=>r.pts!==null)));
  assert.equal(actual.length,4);assert.equal(actual.find(r=>r.id===playerId).rank,1);
  assert.equal((await read(rows)).podium,true);
  assert.equal((await read(rows.filter(r=>r.day!=='2026-12-25'))).podium,false);
  assert.equal((await read(rows.filter(r=>r.entry.id!==4))).podium,false);
  assert.equal((await readArenaObjectives(source(rows),owner,playerId,Date.parse('2026-12-27T18:00Z'))).podium,false);
});

test('si la semaine ne peut pas être intégralement lue, le podium est inconnu, les autres compteurs restent exacts',async()=>{
  const actual=await read(weekRows(),{rejectDay:'2026-12-21'});
  assert.deepEqual(actual,{days:3,buddies:1,wins:0,powers:0,podium:null});
});

function mockClient(rows, options={}) {
  const requests=[];
  return {requests,from(table){
    assert.equal(table,'kq_v8_attempts');
    const req={filters:[],orders:[]};requests.push(req);
    return {
      select(columns,opts){assert.equal(columns,'owner_id,day,entry,submitted_at');assert.equal(opts.count,'exact');return this;},
      not(...args){req.filters.push(args);return this;},
      eq(...args){req.filters.push(args);return this;},
      lte(...args){req.filters.push(args);return this;},
      in(...args){req.filters.push(args);return this;},
      order(k){req.orders.push(k);return this;},
      range(a,b){req.range=[a,b];if(options.badCount)return Promise.resolve({data:rows.slice(a,b+1),count:null});
        return Promise.resolve({data:options.shortPage?[]:rows.slice(a,b+1),count:rows.length,error:null});}
    };
  }};
}

test('source serveur pagine exactement, filtre propriétaire, sans état privé ni mutation',async()=>{
  const rows=Array.from({length:201},(_,i)=>({id:i}));
  const c=mockClient(rows);
  assert.deepEqual(await createArenaObjectiveSource(c).own(owner,liveDay),rows);
  assert.equal(c.requests.length,2);
  assert.deepEqual(c.requests[0],{filters:[['submitted_at','is',null],['owner_id',owner],['day',liveDay]],orders:['day','owner_id'],range:[0,199]});
  assert.deepEqual(c.requests[1].range,[200,399]);
});

test('source serveur borne les lectures, refuse tout compte inconnu, page tronquée et budget dépassé',async()=>{
  const rows=Array.from({length:2},(_,i)=>({id:i}));
  await assert.rejects(createArenaObjectiveSource(mockClient(rows,{badCount:true})).own(owner,liveDay));
  await assert.rejects(createArenaObjectiveSource(mockClient(rows,{shortPage:true})).own(owner,liveDay));
  await assert.rejects(createArenaObjectiveSource(mockClient(rows)).closed(['2026-12-22'],1));
  const c=mockClient([]);assert.deepEqual(await createArenaObjectiveSource(c).closed(['2026-12-22'],0),[]);
  assert.deepEqual(c.requests[0].range,[0,0]);
});
