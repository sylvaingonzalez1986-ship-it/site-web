// A browser-only tutorial receipt. It is not a ranked result or an entitlement.
export const LOIC_TABLE_V9_URL = "/kanab-quest/arene-v9/index.html?vue=loic";
export const LOIC_TABLE_RETURN_URL = "/arene/placard?view=competition&guide=loic-dice";
export const LOIC_TABLE_SESSION = "kq:loic:dice:table-v9:1";
export const loicDiceProofKey = owner => "kq:loic:dice:proof:v1:" + encodeURIComponent(owner);

const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const isMove = m => m && Array.isArray(m.dice) && m.dice.length === 4 &&
  new Set(m.dice).size === 4 && m.dice.includes(0) && m.dice.every(n=>integer(n,0,6)) &&
  integer(m.id,0,42) && integer(m.boost,-1,42) && (m.aim===undefined||integer(m.aim,0,2));

export function readLoicTable(storage) {
  try {
    const run = JSON.parse(storage.getItem(LOIC_TABLE_SESSION) ?? "null");
    return run && run.version === 1 && typeof run.owner === "string" && run.owner.length <= 160 &&
      typeof run.id === "string" && /^[a-z0-9-]{8,64}$/i.test(run.id) &&
      integer(run.seed,0,0xffffffff) && Array.isArray(run.moves) &&
      run.moves.length <= 6 && run.moves.every(isMove) ? run : null;
  } catch { return null; }
}

export function startLoicTable(storage, owner, id, seed) {
  const prior = readLoicTable(storage);
  if (prior && prior.owner === owner && prior.moves.length < 6) return prior;
  const run = { version:1, owner, id, seed, moves:[] };
  storage.setItem(LOIC_TABLE_SESSION, JSON.stringify(run));
  return run;
}

export function saveLoicTable(storage, run, moves) {
  const prior = readLoicTable(storage);
  if (!prior || prior.id !== run.id || prior.owner !== run.owner ||
    moves.length !== prior.moves.length + 1 || moves.length > 6 ||
    !moves.every(isMove) || !prior.moves.every((m,i)=>JSON.stringify(m)===JSON.stringify(moves[i]))) return false;
  storage.setItem(LOIC_TABLE_SESSION, JSON.stringify({...prior, moves}));
  return true;
}

export function recordLoicTableProof(session, local, owner) {
  if (!owner) return false;
  const run = readLoicTable(session);
  if (!run || run.owner !== owner || run.moves.length !== 6) return false;
  const key = loicDiceProofKey(owner);
  if (!local.getItem(key)) local.setItem(key, "loic-v9:" + run.id);
  return true;
}
