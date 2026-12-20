// Le libellé d'une journée est la date de sa clôture à Paris. Les calculs UTC
// servent uniquement à l'arithmétique de ces dates civiles, sans décalage d'été.
const DAY = 86400000;
const FIRST = Date.UTC(2026, 11, 27);
const iso = t => new Date(t).toISOString().slice(0, 10);
const stamp = date => Date.parse(date + 'T00:00:00Z');
const openLeague = (eligible = 0, tied = false) => ({
  open:true, eligible, d1:[], d2:[], promoted:[], relegated:[], tied
});

// Les divisions n'interviennent ni dans les duels ni dans le calcul des points.
// Les ex æquo restent ensemble au seuil initial et ne sont jamais triés par ID
// pour une montée ou une descente. L'ordre vient du classement exact de week().
function rosterFor(days, previous, week) {
  const attendance = new Map();
  for (const rows of days) {
    for (const r of rows) {
      if (r.w + r.d + r.l >= 3) attendance.set(r.id, (attendance.get(r.id) || 0) + 1);
    }
  }
  const eligible = [...attendance.values()].filter(n => n >= 3).length;
  if (eligible < 12) return openLeague(eligible);
  const players = week(days.map(rows => rows.filter(r => r.pts != null)))
    .filter(r => (attendance.get(r.id) || 0) >= 3);
  const top = new Set(previous?.d1 || []);
  const held = players.filter(r => top.has(r.id));
  const other = players.filter(r => !top.has(r.id));
  const size = Math.floor(eligible / 2);
  const result = {...openLeague(eligible), open:false};
  const first = new Set(held.map(r => r.id));
  if (!held.length || !other.length) {
    // Constitution ou réouverture après une semaine sous le seuil.
    if (players[size - 1].rank === players[size].rank) return openLeague(eligible, true);
    first.clear();
    for (const r of players.slice(0, size)) first.add(r.id);
  } else if (held.length < size) {
    // Les joueurs inactifs sortent du tableau sans défaite. Une promotion
    // pour place vacante remplace l'échange ordinaire de cette semaine.
    let seats = size - held.length;
    const boundary = other[seats].rank;
    while (seats && other[seats - 1].rank === boundary) {
      result.tied = true;
      seats--;
    }
    for (const r of other.slice(0, seats)) {
      first.add(r.id);
      result.promoted.push(r.id);
    }
  } else {
    // Une réduction d'effectif n'impose pas de rétrogradation supplémentaire.
    const bottom = held[held.length - 1], challenger = other[0];
    result.tied = bottom.rank === challenger.rank ||
      held[held.length - 2]?.rank === bottom.rank || other[1]?.rank === challenger.rank;
    if (!result.tied && challenger.rank < bottom.rank) {
      first.delete(bottom.id);
      first.add(challenger.id);
      result.promoted.push(challenger.id);
      result.relegated.push(bottom.id);
    }
  }
  for (const {id} of players) (first.has(id) ? result.d1 : result.d2).push(id);
  return result;
}

async function divisions(db, liveDay, closed, table, week) {
  const today = stamp(liveDay);
  // Un dimanche encore en cours compte pour la semaine suivante seulement
  // après 21 h, au moment où le serveur bascule sur le libellé du lundi.
  const sunday = today - (new Date(today).getUTCDay() || 7) * DAY;
  if (!db.latestDivision || sunday < FIRST) return {day:null, ...openLeague()};
  const last = await db.latestDivision(iso(sunday));
  let roster = last?.roster;
  const cached = new Map(closed.map(({day,rows}) => [day,rows]));
  // Rattraper aussi les semaines sans ouverture du tableau le dimanche soir.
  for (let end = last ? stamp(last.day) + 7 * DAY : FIRST; end <= sunday; end += 7 * DAY) {
    const dates = Array.from({length:7}, (_,i) => iso(end - (6-i)*DAY));
    const missing = dates.filter(day => !cached.has(day));
    const raw = missing.length ? await db.period(missing[0], iso(stamp(missing[missing.length-1]) + DAY)) : {};
    const days = dates.map(day => cached.get(day) ?? table(raw[day] || []));
    const next = rosterFor(days, roster, week);
    // En cas d'ouvertures concurrentes, seule la ligne effectivement insérée
    // sert à présenter cette semaine et à calculer la suivante.
    roster = await db.storeDivision(iso(end), next);
  }
  return {day:iso(sunday), ...roster};
}

export {divisions};
