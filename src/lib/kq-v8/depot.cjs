'use strict';
// Cet adaptateur reste côté serveur. Les identifiants proviennent de la
// session vérifiée, et les entrées sont toujours calculées par l'arbitre.
const {randomBytes} = require('node:crypto');
const PAGE = 200;

function dataOf(result) {
  if (result.error) throw new Error('Stockage du championnat indisponible.', {cause: result.error});
  return result.data;
}

function createStore(client) {
  const days = () => client.from('kq_v8_days');
  const attempts = () => client.from('kq_v8_attempts');
  const submitted = () => attempts().select('day,entry', {count:'exact'}).not('submitted_at','is',null);

  async function seed(day) {
    const read = () => days().select('seed').eq('day',day).maybeSingle();
    const row = dataOf(await read());
    if (row) return Number(row.seed);
    // Deux premières inscriptions simultanées convergent sur la même ligne.
    const result = await days().insert({day,seed:randomBytes(4).readUInt32BE()}).select('seed').single();
    const chosen = result.error?.code === '23505' ? dataOf(await read()) : dataOf(result);
    if (!chosen) throw new Error('Tirage du jour indisponible.');
    return Number(chosen.seed);
  }

  async function get(owner, day) {
    return dataOf(await attempts().select('state,revision,entry')
      .eq('owner_id',owner).eq('day',day).maybeSingle());
  }

  async function save(owner, day, expectedRevision, state, entry) {
    const write = expectedRevision === null
      ? attempts().insert({owner_id:owner, day, revision:0, buddie:state.buddies[0], state})
      : attempts().update({revision:expectedRevision+1, state, entry})
          .eq('owner_id',owner).eq('day',day).eq('revision',expectedRevision).is('submitted_at',null);
    const result = await write.select('revision').maybeSingle();
    if (['23505','P8001','P8002'].includes(result.error?.code)) return false;
    return dataOf(result) !== null;
  }

  async function recent(owner, beforeDay) {
    const rows = dataOf(await attempts().select('buddie')
      .eq('owner_id',owner).lt('day',beforeDay).not('submitted_at','is',null)
      .order('day',{ascending:false}).limit(2));
    return rows.map(row => row.buddie);
  }

  async function count(day) {
    const result = await attempts().select('day',{head:true,count:'exact'})
      .eq('day',day).not('submitted_at','is',null);
    dataOf(result);
    if (!Number.isSafeInteger(result.count)) throw new Error('Nombre de parties indisponible.');
    return result.count;
  }

  // Tri total, même si deux joueurs valident à la même microseconde.
  // Limiter la lecture à la taille constatée sur la première page.
  async function collect(build) {
    const grouped = {};
    let offset = 0, end = Infinity;
    do {
      const result = await build().order('day').order('submitted_at').order('owner_id')
        .range(offset, Math.min(end, offset+PAGE)-1);
      const rows = dataOf(result);
      if (!Number.isSafeInteger(result.count)) throw new Error('Classement incomplet.');
      end = Math.min(end, result.count);
      if (!rows.length && offset < end) throw new Error('Page de classement indisponible.');
      for (const {day,entry} of rows) (grouped[day] ??= []).push(entry);
      offset += rows.length;
    } while (offset < end);
    return grouped;
  }

  async function entries(day) {
    const grouped = await collect(() => submitted().eq('day',day));
    return grouped[day] || [];
  }

  function period(fromDay, untilExclusiveDay) {
    return collect(() => submitted().gte('day',fromDay).lt('day',untilExclusiveDay));
  }

  return {seed,get,save,recent,entries,count,period};
}

module.exports = {createStore};
