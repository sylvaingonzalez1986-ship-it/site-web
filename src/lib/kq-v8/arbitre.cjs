'use strict';
// Le serveur choisit la graine et le joueur authentifié. Seul le serveur
// conserve la partie complète. Le navigateur propose des placements.
const K = require('./moteur.js');
const Cup = require('./championnat.js');
const paris = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', hourCycle: 'h23'
});

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function wall(ms) {
  const x = {};
  for (const p of paris.formatToParts(ms)) if (p.type !== 'literal') x[p.type] = Number(p.value);
  return x;
}

// Le cycle porte la date de sa clôture. Calculer le décalage à la clôture
// elle-même permet de traiter les journées de 23 h et de 25 h.
function cycle(now = Date.now()) {
  check(Number.isSafeInteger(now), 'Heure invalide');
  const {year, month, day, hour} = wall(now);
  const target = Date.UTC(year, month - 1, day + (hour >= 21 ? 1 : 0), 21);
  const shown = wall(target);
  const offset = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour) - target;
  return {day: new Date(target).toISOString().slice(0, 10), endsAt: target - offset};
}

function init(seed, deck, buddie, skill) {
  check(Number.isInteger(buddie) && buddie >= 1 && buddie <= 52, 'Buddie invalide');
  check(Number.isInteger(skill) && K.pool(buddie).includes(skill), 'Pouvoir indisponible');
  check(K.deckOK(deck), 'Deck incomplet ou carte hors étape');
  return Cup.start(seed, deck, buddie, skill);
}

function view(g) {
  const {at, buddies, skills, saved, spent, targets, decks, totals, tokens,
    log, over, winner, cup, rerollFace, rerollDice, rerollValue} = g;
  // Liste explicite pour ne pas exposer un futur champ réservé au serveur.
  return JSON.parse(JSON.stringify({
    at, buddies, skills, saved, spent, targets, decks, totals, tokens, log,
    over, winner, cup, rerollFace, rerollDice, rerollValue, rolls: g.rolls.slice(0, at + 1)
  }));
}

function relance(g, dice, value) {
  check(!g.over && g.skills[0] === 1 && !g.spent[0], 'Relance indisponible');
  check(Number.isInteger(value) && value >= 1 && value <= 6, 'Dé invalide');
  check(g.rerollValue === undefined || g.rerollValue === value, 'Relance déjà effectuée');
  const roll = K.lock(g, 0, dice, 0, value);
  if (g.rerollValue !== undefined) return g;
  return {...g, rerollDice: dice.slice(), rerollValue: value, rerollFace: roll.faces[dice.indexOf(value)]};
}

function step(g, action) {
  check(action && typeof action === 'object' && !Array.isArray(action) &&
    Object.keys(action).every(k => ['dice', 'id', 'boost', 'aim'].includes(k)), 'Action invalide');
  const {dice, id = 0, boost = -1, aim} = action;
  check(Number.isInteger(id) && Number.isInteger(boost), 'Choix de carte ou de pouvoir invalide');
  if (g.at === 2) check([0, 1, 2].includes(aim), 'Choisis la cible de ton attaque');
  if (g.skills[0] === 1) {
    check(boost === (g.rerollValue ?? -1), 'La relance doit être enregistrée et conservée');
  }
  // Cup.step fait recalculer au moteur les deux coups depuis les seuls choix
  // autorisés. Les bonus, les cibles, les faces et le score ne viennent pas du client.
  const next = Cup.step(g, {dice, id, boost, aim});
  delete next.rerollFace;
  delete next.rerollValue;
  delete next.rerollDice;
  return next;
}

function identity(id, name) {
  check(Number.isSafeInteger(id) && id > 0, 'Identifiant de joueur invalide');
  check(typeof name === 'string' && name.trim(), 'Pseudo requis');
}
function entry(g, numericId, name) {
  identity(numericId, name);
  const {edition, buddie, skill, deck, plays} = Cup.entry(g);
  return {id: numericId, name: name.trim(), edition, buddie, skill, deck, plays};
}

// Le dépôt est filtré par journée en base. Vérification additionnelle des
// tirages communs sans exposer la graine de cette journée dans les replays.
function series(a) {
  identity(a.id, a.name);
  check(a.edition === Cup.edition && a.seed === undefined &&
    Array.isArray(a.plays) && a.plays.length === 6 && [0,1,2].includes(a.plays[2]?.aim),
    'Parcours incompatible');
  return a.plays.map(o => o.dice.slice().sort().join('')).join('/');
}
function match(a, b) {
  check(series(a) === series(b), 'Tirages incompatibles');
  return Cup.match(a, b);
}

// V8 : une fois le parcours validé, seul l'axe visé par l'autre joueur
// détermine les totaux d'un camp. Mémoriser les trois cas possibles évite
// de reconstruire les six animations pour chacune des N × (N−1) / 2 paires.
function table(entries) {
  const players = new Map();
  let common;
  for (const e of entries) {
    const key = series(e);
    common ??= key;
    check(key === common, 'Tirages incompatibles');
    if (players.has(e.id)) {
      check(JSON.stringify(players.get(e.id)) === JSON.stringify(e), 'Deux parties pour le même joueur');
    } else players.set(e.id, e);
  }
  const all = [...players.values()];
  const rows = all.map(({id, name, buddie, skill}) => ({id, name, buddie, skill, w:0, d:0, l:0, pts:null}));
  const outcomes = all.map(() => []);
  for (let i=0; i<all.length; i++) {
    for (let j=i+1; j<all.length; j++) {
      const a = all[i], b = all[j], x = b.plays[2].aim, y = a.plays[2].aim;
      let winner;
      if (outcomes[i][x] && outcomes[j][y]) {
        winner = K.jury([outcomes[i][x], outcomes[j][y]]).winner;
      } else {
        const battle = Cup.match(a,b);
        outcomes[i][x] = battle.totals[0];
        outcomes[j][y] = battle.totals[1];
        winner = battle.winner;
      }
      rows[i][winner === 1 ? 'w' : winner === -1 ? 'l' : 'd']++;
      rows[j][winner === -1 ? 'w' : winner === 1 ? 'l' : 'd']++;
    }
  }
  if (all.length > 1) {
    for (const row of rows) row.pts = Math.round((2*row.w + row.d)*500/(all.length-1))/10;
  }
  rows.sort((a,b) => b.pts - a.pts || a.id - b.id);
  let rank = 0, last;
  for (const row of rows) {
    if (row.pts !== last) rank++;
    row.rank = row.pts === null ? null : rank;
    last = row.pts;
  }
  return rows;
}

// Un tableau par jour clos, du plus ancien au plus récent, y compris les
// journées sans adversaire. Les identifiants sont stables d'un jour à l'autre.
function week(days) {
  return Cup.week(days);
}

module.exports = {cycle, init, view, step, relance, entry, match, table, week};
