/** Read-only projection of the player's authenticated pulse, not a game state. */
export type ArenaDaily = { kind: "loading" | "unavailable" } | { kind: "open" | "deposited"; day: string; now: number; endsAt: number };
const paris = new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"});
function parts(now:number) { return Object.fromEntries(paris.formatToParts(now).filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value)])); }
export function arenaDailyCycle(now:number) {
  const {year,month,day,hour}=parts(now);
  const target=Date.UTC(year,month-1,day+(hour>=21?1:0),21);
  const shown=parts(target);
  return {day:new Date(target).toISOString().slice(0,10),endsAt:target-(Date.UTC(shown.year,shown.month-1,shown.day,shown.hour)-target)};
}
export function parseArenaDaily(raw:unknown):ArenaDaily {
  if(!raw||typeof raw!=="object")return {kind:"unavailable"};
  const {day,now,total}=raw as {day?:unknown;now?:unknown;total?:unknown};
  if(typeof now!=="number"||!Number.isSafeInteger(now)||Math.abs(now)>8.64e15||typeof day!=="string")return {kind:"unavailable"};
  try {
    const cycle=arenaDailyCycle(now);
    if(day!==cycle.day)return {kind:"unavailable"};
    // null means no *completed deposit*, not absence of a started game.
    if(total!==null && (typeof total!=="number"||!Number.isSafeInteger(total)||total<0))return {kind:"unavailable"};
    return {kind:total===null?"open":"deposited",day,now,endsAt:cycle.endsAt};
  } catch {return {kind:"unavailable"};}
}
export function previousArenaDay(day:string) {return new Date(Date.parse(day+"T00:00:00Z")-86400000).toISOString().slice(0,10);}
/** The board is owner-scoped and explicitly includes this player's closed deposits. */
export function parseArenaHistory(raw:unknown,liveDay:string):{days:number;last:string|null}|null {
  if(!raw||typeof raw!=="object")return null;
  const board=raw as {day?:unknown;liveDay?:unknown;me?:{id?:unknown};history?:unknown};
  if(board.day!==liveDay||board.liveDay!==liveDay||!Number.isSafeInteger(board.me?.id)||!Array.isArray(board.history))return null;
  const allowed=new Set<string>();let day=liveDay;for(let i=0;i<7;i++){day=previousArenaDay(day);allowed.add(day);}
  const days=new Set<string>();
  for(const entry of board.history){if(!entry||typeof entry.day!=="string"||!allowed.has(entry.day))return null;days.add(entry.day);}
  return {days:days.size,last:[...days].sort().at(-1)??null};
}
export function arenaDailyLabel(state:ArenaDaily) {return state.kind==="open"?"Partie ouverte":state.kind==="deposited"?"Partie déposée":state.kind==="loading"?"Lecture…":"État indisponible";}
