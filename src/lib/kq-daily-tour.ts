import type { KqRemoteActiveRun, KqStorageSnapshot } from "./kanab-quest-api";
import { previousArenaDay, type ArenaClosedResult, type ArenaDaily } from "./kq-arena-daily";
import { getKqCultureEventWindow } from "./kanab-quest-culture-cycle";

export type DailyCulture = { runId: string; zoneId?: string; zoneName?: string; eventId: string; kind: "bilan" | "enregistrer" | "recolte"; deadline?: number };
export type DailyTourAction =
  | { kind: "culture"; key: string; culture: DailyCulture; cultures: DailyCulture[]; count: number; keys: string[] }
  | { kind: "lot"; key: string; flowerId?: string; count: number; exposed: boolean; matured: boolean; keys: string[] }
  | { kind: "arena"; key: string; day: string; currentOpen: boolean; result?: ArenaClosedResult };

const parisDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
export function dailyTourDate(serverNow: number) {
  return Number.isFinite(serverNow) && Math.abs(serverNow) <= 8.64e15 ? parisDay.format(serverNow) : null;
}

/** One action per leader, derived from the same authoritative event window as the warehouse.
 * A completed pre-harvest dice result is a receipt, not unfinished work. */
export function getDailyCulture(runs: readonly Pick<KqRemoteActiveRun, "runId" | "zoneId" | "state">[], serverNow?: string): DailyCulture[] | null {
  const now = Date.parse(serverNow ?? "");
  if (!Number.isFinite(now)) return null;
  const actions = new Map<string, DailyCulture>();
  for (const { runId, zoneId, state } of runs) {
    const cycle = state.cultureCycle;
    if (!cycle || state.cultureDead || state.bedReleasedForDrying || cycle.harvestedAt || state.stageIndex < 0 || state.stageIndex >= 5) continue;
    const event = cycle.events[state.stageIndex];
    if (!event) continue;
    const actionId = state.campaign?.leaderRunId ?? runId;
    const targetZone = state.campaign?.members.find(member => member.runId === actionId)?.zoneId ?? zoneId ?? undefined;
    const zoneName = state.warehouse?.zones.find(zone => zone.id === targetZone)?.name;
    if (actions.has(actionId)) continue;
    const { opensAt, closesAt } = getKqCultureEventWindow(cycle, state.stageIndex);
    const available = event.status === "available" && now >= opensAt && now < closesAt;
    const harvest = state.stageIndex === 4 && state.phase === "resolved" && (event.status === "resolved" || event.status === "expired");
    const kind = state.phase === "prepare" && available ? "bilan" : state.phase === "rolled" && available ? "enregistrer" : harvest ? "recolte" : null;
    if (kind) actions.set(actionId, { runId: actionId, zoneId: targetZone, zoneName, eventId: event.id, kind, ...(available ? { deadline: closesAt } : {}) });
  }
  return [...actions.values()].sort((a,b) => (a.deadline ?? Infinity) - (b.deadline ?? Infinity) || a.runId.localeCompare(b.runId));
}
export function parseDailyCulture(value: unknown): DailyCulture[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  for (const row of value) {
    if (!row || typeof row.runId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row.runId) || seen.has(row.runId)
      || typeof row.eventId !== "string" || !row.eventId || row.eventId.length > 128 || !["bilan","enregistrer","recolte"].includes(row.kind)
      || (row.zoneId !== undefined && (typeof row.zoneId !== "string" || !row.zoneId || row.zoneId.length > 80))
      || (row.zoneName !== undefined && typeof row.zoneName !== "string")
      || (row.kind !== "recolte" && (!Number.isSafeInteger(row.deadline) || row.deadline <= 0))
      || (row.kind === "recolte" && row.deadline !== undefined)) return null;
    seen.add(row.runId);
  }
  return value;
}

/** Checking an event and saving its review are distinct player actions.
 * An old seen receipt must never hide a newly required validation. */
export function dailyCultureActionKey(culture: DailyCulture): string {
  return `${culture.runId}:${culture.eventId}:${culture.kind}`;
}

export function dailyCultureCopy(culture: DailyCulture, lang: "fr" | "en") {
  const en = lang === "en";
  const format = new Intl.DateTimeFormat(en ? "en-GB" : "fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return {
    title: culture.kind === "recolte" ? en ? "Harvest to prepare" : "Récolte à préparer"
      : culture.kind === "enregistrer" ? en ? "Review must be saved" : "Bilan à enregistrer"
      : en ? "Step to check" : "Étape de culture à vérifier",
    button: culture.kind === "recolte" ? en ? "Open harvest" : "Ouvrir la récolte"
      : culture.kind === "enregistrer" ? en ? "Open to save" : "Ouvrir pour enregistrer"
      : en ? "Open step" : "Ouvrir l’étape",
    zone: culture.zoneName ?? (en ? "Crop in progress" : "Culture en cours"),
    deadline: culture.deadline === undefined ? null : (en ? "Before " : "Avant ") + format.format(culture.deadline) + " (Paris)",
  };
}

/** Three categories only; missing inputs cannot become zero or a fictitious pending action. */
export function dailyTourActions(cultures: DailyCulture[] | null, storage: KqStorageSnapshot | null, readyLotCount: number | null, arena: ArenaDaily | undefined, closure: ArenaClosedResult | null = null): DailyTourAction[] {
  const result: DailyTourAction[] = [];
  if (cultures?.length) {
    const culture = cultures[0];
    result.push({ kind: "culture", key: "culture", keys: cultures.map(c => dailyCultureActionKey(c)), culture, cultures, count: cultures.length });
  }
  const exposed = storage?.lots.filter(l => (l.projection.capacity?.overflowUnits ?? 0) > 0) ?? [];
  const matured = storage?.lots.filter(l => l.flowerStatus === "available" && !l.individualJury && l.projection.stage === "ready" && l.projection.capacity?.totalUnits !== 0) ?? [];
  if (exposed.length) result.unshift({ kind: "lot", key: "exposed", keys: exposed.map(l => "exposed:" + l.flowerId), count: exposed.length, flowerId: exposed.length === 1 ? exposed[0].flowerId : undefined, exposed: true, matured: false });
  else if (readyLotCount !== null && readyLotCount > 0) result.push({ kind: "lot", key: "ready", keys: ["ready:" + readyLotCount], count: readyLotCount, exposed: false, matured: false });
  else if (matured.length) result.push({ kind: "lot", key: "matured", keys: matured.map(l => "matured:" + l.flowerId), count: matured.length, flowerId: matured.length === 1 ? matured[0].flowerId : undefined, exposed: false, matured: true });
  if (arena?.kind === "open" || arena?.kind === "deposited") {
    const confirmed = closure?.day === previousArenaDay(arena.day) ? closure : undefined;
    if (arena.kind === "open" || confirmed) result.push({ kind: "arena", key: "arena:" + arena.day, day: arena.day, currentOpen: arena.kind === "open", ...(confirmed ? {result:confirmed} : {}) });
  }
  return result;
}

export type DailyTourSeen = { day: string; keys: string[]; results?: string[] };
export function parseDailyTourSeen(raw: string | null): DailyTourSeen | null {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value.day) || !Array.isArray(value.keys) || !value.keys.every((key: unknown) => typeof key === "string")) return null;
    return { day:value.day, keys:value.keys, results:Array.isArray(value.results)?value.results.filter((day:unknown)=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)).slice(-7):[] };
  } catch { return null; }
}
/** Result receipt is tracked separately from the civil day and never replays
 * at midnight. Only a genuinely new ranked result or critical existing action
 * may open the Tour again on a quiet visit. A lone deposit is not a result. */
export function shouldOpenDailyTour(day: string | null, actions: DailyTourAction[], seen: DailyTourSeen | null, reminders = true) {
  if (!reminders || !day || !actions.length) return false;
  const newResult = actions.some(action => action.kind==="arena" && (action.result?.rank!=null || action.result?.rank===null&&action.result.protected===true) && !seen?.results?.includes(action.result.day));
  if(newResult)return true;
  if (!seen || day !== seen.day) return actions.some(action=>action.kind!=="arena"||action.currentOpen);
  return actions.some(action => {
    if (action.kind === "culture") return action.cultures.some(culture =>
      !seen.keys.includes(dailyCultureActionKey(culture))
      // Legacy receipts did not include the phase. Preserve the old check
      // receipt, but allow a single reminder for a still-unsaved review.
      && !(culture.kind === "bilan" && seen.keys.includes(culture.runId + ":" + culture.eventId)));
    return action.kind === "lot" && action.exposed && action.keys.some(key => !seen.keys.includes(key));
  });
}
export function markDailyTourSeen(day: string, actions: DailyTourAction[], previous: DailyTourSeen | null): DailyTourSeen {
  return { day, keys: [...new Set([...(previous?.day === day ? previous.keys : []), ...actions.flatMap(action => action.kind === "arena" ? [action.key] : action.keys)])],
    results:[...new Set([...(previous?.results??[]), ...actions.flatMap(action=>action.kind==="arena"&&(action.result?.rank!=null||action.result?.protected===true)?[action.result.day]:[])])].sort().slice(-7) };
}
export function parseDailyReminderPreference(value:string|null,fallback=true):boolean {
  // Default preserves existing Tour behaviour. Opt-out is local and never
  // removes passive shortcuts, alerts, or actual game actions.
  return value===null?fallback:value!=="off";
}

export function parseDailyResultReceipts(raw:string|null):string[]{
  try{const rows=JSON.parse(raw??"[]");return Array.isArray(rows)?rows.filter((day:unknown)=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)).slice(-7):[];}catch{return [];}
}
/** The championship belongs to the account, not to the garden save. Preserve
 * already shown result receipts across resets, and merge memory after a
 * rejected storage write instead of resurrecting a dismissed pop-up. */
export function mergeDailyTourSeen(day:string,stored:DailyTourSeen|null,memory:DailyTourSeen|null,ownerReceipts:string[]):DailyTourSeen|null{
  const current=[stored,memory].filter((value):value is DailyTourSeen=>value!==null&&value.day===day);
  const results=[...new Set([...(stored?.results??[]),...(memory?.results??[]),...ownerReceipts])].sort().slice(-7);
  if(!current.length&&!results.length)return stored??memory;
  return {day:current.length?day:stored?.day??memory?.day??"",keys:[...new Set(current.flatMap(value=>value.keys))],results};
}
