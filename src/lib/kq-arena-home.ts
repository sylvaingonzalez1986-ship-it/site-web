import { parseArenaClosedBoard, type ArenaClosedBoard, type ArenaClosedResult, type ArenaDaily } from "./kq-arena-daily";

/** All displayed values are published by the authenticated board. Never
 * recalculate a rank or use the pulse's deposit count as a score. */
export type ArenaHomeRank =
  | { kind: "ranked"; rank: number; count: number; points: number }
  | { kind: "unranked"; count: number }
  | { kind: "protected"; days: string[] }
  | { kind: "unavailable" };
export type ArenaHomeBoard = { closed: ArenaClosedBoard; weekly: ArenaHomeRank; today: ArenaHomeRank; play: "new" | "ready" | "resume" | "deposited" | "unknown"; completedSteps?: number };
type LedgerRead = (key: string) => unknown;
const positive = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const points = (v: unknown, limit: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= limit;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Same keyspace as the championship. False is the default: only an explicit
 * preference or reservation creates suspense. Read errors fail closed. */
function locked(day: string, ids: number[] | null, read: LedgerRead): boolean {
  if (ids?.length === 0) return false;
  try {
    const get = (key: string) => read("soir122." + day + "." + key);
    if (get("all") === true) return false;
    const hold = get("hold"), old = read("soiree121"), pref = read("suspense");
    const reserved = hold === true || (hold == null && Array.isArray(old) && old.includes(day));
    const protect = reserved || pref === true || (pref !== undefined && typeof pref !== "boolean") || (hold != null && typeof hold !== "boolean") || (hold == null && old !== undefined && (!Array.isArray(old)||old.some(value=>typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))));
    return protect && (ids === null || ids.some(id => get("seen." + id) !== true));
  } catch { return true; }
}
function historicalIds(history: Record<string, unknown>, encounters: unknown, me: number): number[] | null {
  if (!Array.isArray(encounters)) return history.pts === null ? [] : null;
  const ids: number[] = [];
  for (const encounter of encounters) {
    if (!obj(encounter) || encounter.day !== history.day) continue;
    if (!positive(encounter.id) || encounter.id === me || ids.includes(encounter.id)) return null;
    ids.push(encounter.id);
  }
  if(history.pts === null) return ids.length === 0 ? [] : null;
  if (!ids.length || !positive(history.rank) || history.rank > ids.length + 1) return null;
  if (history.total !== undefined && (!positive(history.total) || history.total !== ids.length + 1)) return null;
  return ids;
}
function currentIds(entries: unknown, me: number): number[] | null {
  if(!Array.isArray(entries) || !entries.length || !obj(entries[0]) || entries[0].id !== me) return null;
  const ids: number[] = [];
  for (const row of entries.slice(1)) {
    if(!obj(row)||!positive(row.id)||row.id===me||ids.includes(row.id))return null;
    ids.push(row.id);
  }
  return ids;
}
function rank(rows: unknown, me: number, limit: number): ArenaHomeRank {
  if(!Array.isArray(rows))return {kind:"unavailable"};
  const seen=new Set<number>();let count=0;let own:{rank:number;points:number}|null=null;
  for(const row of rows) {
    if(!obj(row)||!positive(row.id)||seen.has(row.id))return {kind:"unavailable"};
    seen.add(row.id);
    if(row.rank===null&&row.pts===null)continue;
    if(!positive(row.rank)||!points(row.pts,limit))return {kind:"unavailable"};
    count++;
    if(row.id===me)own={rank:row.rank,points:row.pts};
  }
  if(own&&own.rank>count||rows.some(row=>positive(row.rank)&&row.rank>count))return {kind:"unavailable"};
  return own?{kind:"ranked",...own,count}:{kind:"unranked",count};
}
export function browserArenaLedger(id:number):LedgerRead {
  return key=>{const value=window.localStorage.getItem("kq.v9."+id+"."+key);return value===null?undefined:JSON.parse(value);};
}
export function projectArenaHome(raw:unknown, daily:Extract<ArenaDaily,{day:string}>, readLedger:(id:number)=>LedgerRead):ArenaHomeBoard|null {
  const validated=parseArenaClosedBoard(raw,daily.day,daily.now);
  if(!validated||!obj(raw)||!obj(raw.me)||!positive(raw.me.id)||!Array.isArray(raw.history))return null;
  const me=raw.me.id, read=readLedger(me);
  const hidden=raw.history.filter(h=>obj(h)&&h.pts!==null&&locked(String(h.day),historicalIds(h,raw.encounters,me),read)).map(h=>String(h.day)).sort().reverse();
  const redact=(r:ArenaClosedResult|null):ArenaClosedResult|null=>r&&hidden.includes(r.day)?{day:r.day,rank:null,points:null,protected:true}:r;
  const closed={...validated,latest:redact(validated.latest),latestDay:redact(validated.latestDay)};
  const weekly=hidden.length?{kind:"protected" as const,days:hidden}:rank(raw.weekly,me,500);
  let today:ArenaHomeRank={kind:"unavailable"};
  let play:ArenaHomeBoard["play"]="unknown",completedSteps:number|undefined;
  if(daily.kind==="deposited") {
    const ids=currentIds(raw.entries,me);
    if(raw.game===null&&ids!==null)play="deposited";
    // No opponent means no provisional score, not #1.
    const expected=ids===null?null:new Set([me,...ids]);
    today=play!=="deposited"||!expected||!Array.isArray(raw.rows)||raw.rows.length!==expected.size||raw.rows.some(row=>!obj(row)||!expected.has(row.id as number)||(expected.size===1?row.rank!==null||row.pts!==null:!positive(row.rank)||!points(row.pts,100)))?{kind:"unavailable"}:locked(daily.day,ids,read)?{kind:"protected",days:[daily.day]}:rank(raw.rows,me,100);
  } else if(!Array.isArray(raw.entries)||raw.entries.length!==0||!Array.isArray(raw.rows)||raw.rows.length!==0) {
    // A concurrent deposit between pulse and board must not offer a fresh start.
    play="unknown";
  } else if(raw.game===null) {
    play=weekly.kind==="unranked"&&validated.days===0?"new":"ready";
  } else if(obj(raw.game)&&raw.game.over===false&&typeof raw.game.at==="number"&&Number.isSafeInteger(raw.game.at)&&raw.game.at>=0&&raw.game.at<6&&typeof raw.revision==="number"&&Number.isSafeInteger(raw.revision)&&raw.revision>=0) {
    play="resume";completedSteps=raw.game.at;
  }
  return {closed,weekly,today,play,...(completedSteps!==undefined?{completedSteps}:{})};
}
