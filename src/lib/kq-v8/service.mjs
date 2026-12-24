// Le transport vérifie la session et charge la collection. Le client ne fournit
// ni identité, ni résultats, ni horaire. La base arbitre les écritures concurrentes.
import * as A from './arbitre.mjs';
import {divisions} from './divisions.mjs';
import Cup from './championnat.mjs';
import K from './moteur.mjs';

function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

const fields = {
  board: ['action', 'day'],
  pulse: ['action', 'day'],
  start: ['action', 'day', 'deck', 'buddie', 'skill'],
  reroll: ['action', 'day', 'revision', 'dice', 'value'],
  step: ['action', 'day', 'revision', 'dice', 'id', 'boost', 'aim']
};

function validate(cmd) {
  if (!cmd || typeof cmd !== 'object' || Array.isArray(cmd) ||
      typeof cmd.action !== 'string' || !Object.hasOwn(fields, cmd.action) ||
      Object.keys(cmd).some(k => !fields[cmd.action].includes(k))) {
    fail(400, 'Commande de championnat invalide.');
  }
  if ((cmd.action === 'board' || cmd.action === 'pulse') && cmd.day == null) return;
  if (typeof cmd.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(cmd.day)) {
    fail(400, 'Indique la journée du championnat.');
  }
  if (cmd.action === 'step' || cmd.action === 'reroll') {
    if (!Number.isSafeInteger(cmd.revision) || cmd.revision < 0) fail(400, 'Version de partie invalide.');
  }
}

async function resting(db, owner, day, owned) {
  if (owned.length <= 1) return [];
  const count = Math.min(owned.length - 1, 2);
  const recent = await db.recent(owner, day);
  return [...new Set(recent.slice(0, count))].filter(id => owned.includes(id));
}

// La date de clôture est commune à la journée entière ; aucun changement
// de règle ne dépend de l'heure de déploiement ou de celle d'un départ.
// Publication du 22 décembre avant 21 h : première clôture le 23.
const SIGNATURE_FIRST_DAY = '2026-12-23';
function fixedBuddyPowersFor(day, firstDay = process.env.KQ_BUDDIE_SIGNATURE_FIRST_DAY ?? SIGNATURE_FIRST_DAY) {
  if (typeof firstDay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(firstDay)) return false;
  const stamp = Date.parse(firstDay + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === firstDay && day >= firstDay;
}

// Les dates portent le jour civil de clôture à Paris, y compris au changement d'heure.
function previousDays(liveDay) {
  const end = Date.parse(liveDay + 'T00:00:00Z');
  return Array.from({length: 7}, (_, i) =>
    new Date(end - (7-i)*86400000).toISOString().slice(0, 10));
}

// Les dépôts sont des projections de l'arbitre. Ne jamais renvoyer les colonnes
// privées de la tentative, même si le stockage les fournit en plus du dépôt.
function publication({id, name, edition, buddie, skill, deck, plays}) {
  return {id, name, edition, buddie, skill, deck, plays};
}

async function closedBoards(db, dates, until) {
  const grouped = typeof db.period === 'function' ? await db.period(dates[0], until) : null;
  return Promise.all(dates.map(async day => {
    const raw = grouped ? grouped[day] ?? [] : await db.entries(day);
    const entries = raw.map(publication);
    return {day, rows: A.table(entries), entries};
  }));
}

async function board(db, me, day, liveDay, owned, now) {
  const dates = previousDays(liveDay);
  const current = day === liveDay;
  if (!current && !dates.includes(day)) fail(404, 'Journée indisponible.');
  const saved = await db.get(me.owner, day);
  const complete = Boolean(saved?.state?.over && saved.entry);
  if (!current && !complete) fail(404, 'Tu n’as pas terminé de partie ce jour-là.');
  if (complete && saved.entry.id !== me.id) throw new Error('Dépôt incohérent.');

  // Aucun accès aux parcours de la journée en cours avant le dernier coup.
  // Chaque journée close compte dans la fenêtre, même sans confrontation.
  const [rest, closed, today] = await Promise.all([
    resting(db, me.owner, liveDay, owned),
    closedBoards(db, dates, liveDay),
    current && complete ? db.entries(day) : []
  ]);

  const history = [], encounters = [];
  const league = await divisions(db,liveDay,closed,A.table,A.week);
  const closedSinceSunday=(new Date(liveDay+'T00:00:00Z').getUTCDay()+6)%7;
  const qualifiers=new Map();
  for(const past of closed.slice(closed.length-closedSinceSunday)){
    if(past.rows.length>=4)for(const r of past.rows)qualifiers.set(r.id,(qualifiers.get(r.id)||0)+1);
  }
  league.progress=qualifiers.get(me.id)||0;
  league.qualified=[...qualifiers.values()].filter(n=>n>=3).length;
  for (const past of closed) {
    const row = past.rows.find(r => r.id === me.id);
    if (row) {
      history.unshift({day: past.day, rank: row.rank, pts: row.pts});
      const own = past.entries.find(e => e.id===me.id);
      for(const e of past.entries)if(e.id!==me.id){
        const m=A.match(own,e);
        encounters.push({day:past.day,id:e.id,winner:m.winner,points:m.points});
      }
    }
  }
  const weekly = A.week(closed.map(d => d.rows.filter(r => r.pts !== null)));
  let entries = [], rows = [], loic = null;
  if (complete) {
    const submitted = current ? today : closed.find(d => d.day === day).entries;
    entries = [publication(saved.entry), ...submitted.filter(e => e.id !== me.id).map(publication)];
    rows = A.table(entries);
    loic = publication(Cup.witness(saved.state));
  }
  return {
    now, day, liveDay, edition:Cup.formatFor(day), fixedBuddyPowers: fixedBuddyPowersFor(day), league, encounters, endsAt: A.cycle(Date.parse(day + 'T12:00:00Z')).endsAt,
    me: {id: me.id, name: me.name}, owned, rest,
    game: saved && !complete ? A.view(saved.state) : null,
    revision: saved?.revision ?? null, entries, rows, loic, weekly, history
  };
}

function checkedMove(fn) {
  try {
    return fn();
  } catch (error) {
    if (error.constructor !== Error) throw error;
    fail(400, error.message);
  }
}

async function run(db, me, cmd, now = Date.now()) {
  if (!me?.owner || !Number.isSafeInteger(me.id) || me.id <= 0 ||
      typeof me.name !== 'string' || !me.name.trim() || !Array.isArray(me.owned)) {
    fail(403, 'Connecte-toi avec ton compte de joueur.');
  }
  validate(cmd);
  const {day} = A.cycle(now);
  if (cmd.action === 'pulse') {
    const saved = await db.get(me.owner, day);
    const complete = saved?.state?.over && saved.entry?.id === me.id;
    return {day, now, total: complete ? await db.count(day) : null};
  }
  const owned = [...new Set(me.owned.filter(n => Number.isInteger(n) && n >= 1 && n <= 52))];
  if (cmd.action === 'board') return board(db, me, cmd.day ?? day, day, owned, now);
  if (cmd.day !== day) fail(409, 'La journée a changé. Actualise le championnat.');

  const previous = await db.get(me.owner, day);
  let state, expected;
  if (cmd.action === 'start') {
    if (previous) fail(409, 'Ta partie existe déjà. Actualise pour la retrouver.');
    if (!owned.includes(cmd.buddie)) fail(403, 'Choisis un Buddie de ta collection.');
    const rest = await resting(db, me.owner, day, owned);
    if (rest.includes(cmd.buddie)) fail(409, 'Ce Buddie se repose. Choisis-en un autre.');
    const signature = fixedBuddyPowersFor(day) ? K.signature(cmd.buddie) : null;
    if (signature !== null && cmd.skill !== signature) {
      fail(400, 'Ce Buddie a un pouvoir fixe. Actualise la préparation.');
    }
    const seed = await db.seed(day);
    state = checkedMove(() => A.init(seed, cmd.deck, cmd.buddie, signature ?? cmd.skill, Cup.formatFor(day)));
    expected = null;
  } else {
    if (!previous || previous.revision !== cmd.revision || previous.entry || previous.state.over) {
      fail(409, 'Ta partie a changé. Actualise pour retrouver le dernier coup validé.');
    }
    expected = previous.revision;
    const {dice, value, id, boost, aim} = cmd;
    state = checkedMove(() => cmd.action === 'reroll'
      ? A.relance(previous.state, dice, value)
      : A.step(previous.state, {dice, id, boost, aim}));
    if (state === previous.state) {
      // Même relance déjà reçue, jamais de nouvelle face ni de nouvelle révision.
      return {day, revision: expected, game: A.view(state), finished: false};
    }
  }

  const entry = state.over ? A.entry(state, me.id, me.name) : null;
  if (!await db.save(me.owner, day, expected, state, entry)) {
    fail(409, 'Partie modifiée ou journée terminée. Actualise le championnat.');
  }
  return {day, revision: expected === null ? 0 : expected + 1,
    game: state.over ? null : A.view(state), finished: state.over};
}

export {run, fixedBuddyPowersFor};
