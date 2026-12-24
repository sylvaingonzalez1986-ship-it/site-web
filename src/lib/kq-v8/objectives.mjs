// Nouveau bilan de progression, en lecture seule. La source est le dépôt
// authentifié de parties terminées, jamais le navigateur ni le témoin Loïc.
import * as A from './arbitre.mjs';
import Cup from './championnat.mjs';
import K from './moteur.mjs';
import {fixedBuddyPowersFor} from './service.mjs';

const DAY_MS=86400000;
export const ARENA_OBJECTIVE_LIMITS=Object.freeze({
  ownerDays:730, peerRows:10000, datesPerRequest:28, page:200, podiumPlayersPerDay:128
});

function check(ok,message='Historique du championnat incomplet') {
  if(!ok)throw new Error(message);
}
function date(value) {
  return typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value+'T00:00:00Z')) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
function plus(day,n) {
  return new Date(Date.parse(day+'T00:00:00Z')+n*DAY_MS).toISOString().slice(0,10);
}
function monday(day) {
  const offset=(new Date(day+'T00:00:00Z').getUTCDay()+6)%7;
  return plus(day,-offset);
}
function normalize(row) {
  check(row && typeof row.owner_id==='string' && row.owner_id.length>0 && date(row.day));
  const e=row.entry;
  // La contrainte et le trigger de kq_v8_attempts rendent l'entrée écrite
  // atomique avec la fin des six étapes. Ne pas lire les états privés.
  check(typeof row.submitted_at==='string' && Number.isFinite(Date.parse(row.submitted_at)));
  check(e && Number.isSafeInteger(e.id) && e.id>0 && typeof e.name==='string' && e.name.trim() &&
    [8,9].includes(e.edition) && Number.isInteger(e.buddie) && e.buddie>=1 && e.buddie<=52 &&
    Number.isInteger(e.skill) && K.pool(e.buddie).includes(e.skill) && K.deckOK(e.deck) &&
    Array.isArray(e.plays) && e.plays.length===6 && [0,1,2].includes(e.plays[2]?.aim) &&
    e.seed===undefined);
  return {...row,entry:{id:e.id,name:e.name,edition:Cup.formatFor(row.day),buddie:e.buddie,skill:e.skill,deck:e.deck,plays:e.plays}};
}

function group(raw,days) {
  const groups=new Map(days.map(d=>[d,[]]));
  const owners=new Map(days.map(d=>[d,new Set()]));
  const ids=new Map(days.map(d=>[d,new Set()]));
  check(Array.isArray(raw));
  for (const row of raw.map(normalize)) {
    check(groups.has(row.day));
    check(!owners.get(row.day).has(row.owner_id) && !ids.get(row.day).has(row.entry.id));
    owners.get(row.day).add(row.owner_id);
    ids.get(row.day).add(row.entry.id);
    groups.get(row.day).push(row);
  }
  return groups;
}

// Les comptes de participation sont distincts par date de clôture Paris.
// Les victoires sont des journées closes avec au moins une confrontation
// humaine gagnée, et non le nombre de confrontations issues du même dépôt.
export async function readArenaObjectives(source,owner,playerId,now=Date.now()) {
  check(typeof owner==='string' && owner.length>0 && Number.isSafeInteger(playerId) && playerId>0);
  const liveDay=A.cycle(now).day;
  const raw=await source.own(owner,liveDay);
  check(Array.isArray(raw) && raw.length<=ARENA_OBJECTIVE_LIMITS.ownerDays);
  const own=new Map();
  for (const row of raw.map(normalize)) {
    check(row.owner_id===owner && row.entry.id===playerId && row.day<=liveDay && !own.has(row.day));
    own.set(row.day,row.entry);
  }
  const closed=[...own.keys()].filter(d=>d<liveDay).sort();
  const closedRows=closed.length ? await source.closed(closed,ARENA_OBJECTIVE_LIMITS.peerRows) : [];
  check(Array.isArray(closedRows) && closedRows.length<=ARENA_OBJECTIVE_LIMITS.peerRows);
  const groups=group(closedRows,closed);
  let wins=0;
  const powers=new Set();
  for (const day of closed) {
    const rows=groups.get(day);
    const mine=rows.find(row=>row.owner_id===owner);
    check(mine && JSON.stringify(mine.entry)===JSON.stringify(own.get(day)));
    let won=false;
    for(const row of rows) {
      if(row.owner_id===owner)continue;
      if(A.match(mine.entry,row.entry).winner===1)won=true;
    }
    if(won) {
      wins++;
      // Le pouvoir réellement enregistré doit aussi être la signature
      // en vigueur après la date de bascule (pas de crédit côté client).
      if(fixedBuddyPowersFor(day) && mine.entry.skill===K.signature(mine.entry.buddie))powers.add(mine.entry.skill);
    }
  }

  // Les podiums sont évalués sur les semaines civiles lundi-dimanche
  // intégralement closes avec exactement l'arbitre de classement V9.
  // Les journées admissibles suivent le seuil de 4 inscrits du championnat.
  const weeks=new Map();
  for(const day of closed) {
    if(groups.get(day).length<4)continue;
    const week=monday(day);
    weeks.set(week,(weeks.get(week)??0)+1);
  }
  let podium=false, uncertain=false, remaining=ARENA_OBJECTIVE_LIMITS.peerRows-closedRows.length;
  for(const [week,qualified] of weeks) {
    if(qualified<3 || plus(week,6)>=liveDay)continue;
    const dates=Array.from({length:7},(_,i)=>plus(week,i));
    const missing=dates.filter(day=>!groups.has(day));
    try {
      if(missing.length) {
        const rows=await source.closed(missing,remaining);
        check(Array.isArray(rows) && rows.length<=remaining);
        remaining-=rows.length;
        for(const [day,values] of group(rows,missing))groups.set(day,values);
        // Une tentative de l'utilisateur absente du relevé propriétaire
        // signifie que les deux instantanés ne concordent pas.
        for(const day of missing)check(!groups.get(day).some(row=>row.owner_id===owner || row.entry.id===playerId));
      }
      const entries=dates.map(day=>groups.get(day));
      if(entries.some(rows=>rows.length>ARENA_OBJECTIVE_LIMITS.podiumPlayersPerDay)) {
        uncertain=true;
        continue;
      }
      const rankings=A.week(entries.map(rows=>A.table(rows.map(row=>row.entry)).filter(r=>r.pts!==null)));
      const ranked=rankings.filter(row=>Number.isInteger(row.rank));
      const mine=ranked.find(r=>r.id===playerId);
      if(ranked.length>=4 && mine && mine.rank>=1 && mine.rank<=3) {
        podium=true;
        break;
      }
    } catch {
      // Un relevé hebdomadaire indisponible ne doit jamais être présenté
      // comme une défaite. Les autres preuves journalières restent valides.
      uncertain=true;
    }
  }
  return {days:own.size,buddies:new Set([...own.values()].map(e=>e.buddie)).size,wins,powers:powers.size,
    podium:podium?true:uncertain?null:false};
}
