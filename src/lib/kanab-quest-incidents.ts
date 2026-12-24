import {kqPbiDemand,kqPbiPerCharge} from "./kq-pbi-population";
import { isKqPbiPursuitDay, KQ_PBI_PURSUIT, KQ_PBI_CYCLE_V2, advanceKqPbiRation, canKqPbiRelay, KQ_PBI_RELAY_PRESSURE, endKqPbiAtHarvest, isKqPbiCohort, kqPbiReleaseReceipt, MAX_KQ_PBI_COHORTS, needsKqPbiRation, recordKqPbiCohort, type KqPbiCohort } from "./kq-pbi-cohort";
import { KQ_TERRALBA_EFFECTS } from "./kq-terralba-effects";
import { getKqLivingInterventionDelay } from "./kanab-quest-incident-delays";
import {isKqIncidentCalendarV2,type KqIncidentCalendarV2} from "./kq-incident-calendar-v2";
import type { KqCareSector } from "./kanab-quest-care-spatial";

/**
 * Fictional incident simulation. All values are points and days of the game.
 * Never use them as biological rates, application timings or predicted yields.
 * The caller resolves the authoritative game day, geometry, stock and dice.
 */
type Roll = "critical" | "success" | "fragile" | "failure";
type Route = "nearby" | "air" | "tools";
type Stats = { yieldLoss: number; qualityLoss: number; cbdLoss: number; terpeneLoss: number };
type Stage = "early" | "established" | "advanced" | "lasting" | "controlled";
type Trend = "new" | "worsening" | "stable" | "improving" | "controlled";
type Rule = { growth: number; routes: readonly Route[]; spreadAt: number; damage: Stats; symptoms: readonly [string, string, string] };
const none: readonly Route[] = [];
const damage = (yieldLoss: number, qualityLoss = 0, terpeneLoss = 0): Stats => ({ yieldLoss, qualityLoss, cbdLoss: 0, terpeneLoss });
const rules = {
  NITROGEN: { growth: 13, routes: none, spreadAt: 101, damage: damage(3), symptoms: ["Les feuilles du bas pâlissent.", "Le jaunissement est assez uniforme sur les feuilles anciennes.", "La pousse ralentit et les nouvelles feuilles restent plus vertes que celles du bas."] },
  PHOSPHORUS: { growth: 12, routes: none, spreadAt: 101, damage: damage(2), symptoms: ["Les nouvelles pousses avancent moins vite.", "De petites marques apparaissent sur du feuillage ancien.", "Les marques s’étendent sur les feuilles âgées, sans traces de passage d’insectes."] },
  POTASSIUM: { growth: 12, routes: none, spreadAt: 101, damage: damage(2, 1), symptoms: ["Quelques feuilles âgées se décolorent aux bords.", "Les marques progressent depuis le bord vers l’intérieur des feuilles.", "Les bordures atteintes sèchent avant le milieu des feuilles."] },
  MAGNESIUM: { growth: 12, routes: none, spreadAt: 101, damage: damage(2), symptoms: ["Des plages claires se dessinent sur les feuilles du bas.", "Les nervures restent vertes sur le feuillage ancien.", "Le réseau de nervures contraste de plus en plus avec les zones claires."] },
  CALCIUM: { growth: 11, routes: none, spreadAt: 101, damage: damage(2, 2), symptoms: ["Le feuillage qui vient de sortir se déforme.", "De petites parties des feuilles jeunes s’abîment.", "La pousse devient irrégulière sur les extrémités, pas seulement sur les feuilles du bas."] },
  IRON: { growth: 11, routes: none, spreadAt: 101, damage: damage(2), symptoms: ["Les dernières feuilles ouvertes éclaircissent.", "Les nervures restent plus vertes sur le feuillage jeune.", "Les jeunes feuilles pâlissent nettement tandis que les feuilles du bas restent plus vertes."] },
  APHIDS: { growth: 15, routes: ["nearby"], spreadAt: 60, damage: damage(3, 1), symptoms: ["De petits points se rassemblent sous certaines feuilles.", "Sous les feuilles, les insectes se tiennent en groupes avec des traces collantes.", "Les nouvelles feuilles les plus touchées se recroquevillent."] },
  MITES: { growth: 16, routes: ["nearby"], spreadAt: 65, damage: damage(4, 2), symptoms: ["Une feuille présente de très fines ponctuations claires.", "Sous les feuilles marquées, des points minuscules se déplacent.", "De fins fils se voient près des feuilles les plus touchées."] },
  THRIPS: { growth: 17, routes: ["nearby", "air"], spreadAt: 61, damage: damage(4, 2), symptoms: ["De petites traces claires accrochent la lumière.", "Des stries argentées sont ponctuées de petites taches sombres.", "Des insectes minces et mobiles se cachent près des replis."] },
  SCIARIDS: { growth: 9, routes: ["nearby"], spreadAt: 54, damage: damage(2), symptoms: ["De petits moucherons sombres restent près du substrat.", "À la surface du bac, de petites larves pâles à tête sombre sont visibles.", "La pousse ralentit et les jeunes racines portent des traces de dégâts."] },
  MILDEW: { growth: 15, routes: ["air"], spreadAt: 65, damage: damage(2, 3, 1), symptoms: ["Quelques marques claires apparaissent sur les feuilles.", "Les marques ont un aspect poudreux en surface.", "De nouvelles plaques poudreuses s’étendent sur des feuilles voisines."] },
  VIRUS: { growth: 10, routes: ["tools"], spreadAt: 64, damage: damage(4, 3), symptoms: ["Une pousse se développe de façon irrégulière.", "Plusieurs feuilles récentes sont déformées et la pousse garde du retard.", "Même après l’entretien, le motif irrégulier persiste sur les nouvelles feuilles."] },
  ROOTS: { growth: 13, routes: none, spreadAt: 101, damage: damage(3), symptoms: ["La pousse ralentit et la motte reste humide.", "Des feuilles s’affaissent alors que la motte est encore humide.", "Le jaunissement accompagne un ralentissement net de la pousse."] },
  SALTS: { growth: 12, routes: none, spreadAt: 101, damage: damage(3, 1), symptoms: ["Certaines pointes brunissent.", "Des dépôts clairs apparaissent en surface et les pointes sèchent.", "Le flétrissement persiste malgré un substrat encore humide."] },
  HEAT: { growth: 14, routes: none, spreadAt: 101, damage: damage(2, 1), symptoms: ["Les feuilles perdent de leur tenue par moments.", "Les parties les plus exposées s’affaissent d’abord.", "Certaines marques restent visibles même lorsque les feuilles retrouvent de la tenue."] },
} satisfies Record<string, Rule>;

export type KqIncidentCause = keyof typeof rules;
type Intervention = { id: string; incidentId: string; action: string; day: number; dueDay: number; order?: number; decisionStage?: number; roll?: Roll; effect: "pending" | "effective" | "unmatched" | "contained" | "cut_short" };
type UnfocusedIntervention = {
  id: string; target: KqCareSector; action: string; day: number; dueDay: number; order: number;
  effect: "pending" | "unmatched" | "cut_short";
};
export type KqIncident = {
  id: string; zoneId: string; cause: KqIncidentCause; appearedDay: number; lastDay: number; sourceId?: string;
  pestSpecies?: "myzus-persicae";
  pressure: number; trend: Trend; isolationUntil: number; protectUntil: number; inspectedDay?: number;
  permanent: Stats; recoverableStress: number;
};
export type KqIncidentExposureEdge = {
  from: string; to: string; route?: Route;
  targetProtection?: { pest: number; disease: number };
};
export type KqIncidentState = {
  version: 1; day: number; incidents: KqIncident[]; interventions: Intervention[]; unfocusedInterventions?: UnfocusedIntervention[]; lastGeneratedId: number; seedKey?: number; extendedSchedule?: true; soilSchedule?: true; nutritionNeedsEvidence?: true; recapFrom?: number;
  pbiCohorts?: KqPbiCohort[];
  /** A finite, shared pool per compatible outbreak. Pressure measures damage,
   * not a prey census. Only a different outbreak can open another pool. */
  preyV1?: {focusId:string; initial:number; remaining:number}[];
  basilArrival?: {day:number;at:string;blocked?:true};
  calendarV2?: KqIncidentCalendarV2;
};
export const KQ_INCIDENT_RULES = rules;
export const KQ_INCIDENT_BALANCE = {
  startPressure: 19, minDaysBeforeSpread: 4, spreadCadenceDays: 3, dayLossStartsAt: 3, pressureLossStartsAt: 48, advancedPressure: 69,
  earlyDays: 2, advancedDays: 5, maxPressure: 100, maxStress: 8, maxZoneLoss: 32,
  maxCatchupDays: 4096, maxInterventions: 4096, maxIncidents: 1024, recoveryPerDay: 3,
} as const;
const B = KQ_INCIDENT_BALANCE;
const zero: Stats = damage(0);
const own = (o: object, key: string) => Object.prototype.hasOwnProperty.call(o, key);
export const isKqIncidentCause = (cause: string): cause is KqIncidentCause => own(rules, cause);

type ActionEffect = { causes: readonly KqIncidentCause[]; strength: number; containDays?: number; saltedPenalty?: number };
const nutritional: readonly KqIncidentCause[] = ["NITROGEN", "PHOSPHORUS", "POTASSIUM"];
const actions: Record<string, ActionEffect> = {
  // Private prototype only: no retail entry, authenticated route or random arrival.
  "CARE-ESSAI-LARVES": { causes: ["SCIARIDS"], strength: 58 },
  "CARE-STRATIOLAELAPS": { causes: ["SCIARIDS"], strength: 58 },
  "CARE-IRON": { causes: ["IRON"], strength: 48 },
  "nutrition-supplement": { causes: ["CALCIUM", "MAGNESIUM"], strength: 49 },
  "CARE-VERMICOMPOST": { causes: nutritional, strength: 46 },
  ...Object.fromEntries(Object.entries(KQ_TERRALBA_EFFECTS).map(([code, value]) => [
    code, { causes: [value.target], strength: value.strength, saltedPenalty: value.saltedPenalty },
  ])),
  "CARE-TERRALBA-LC1": { causes: nutritional, strength: 46 },
  "CARE-ORGANIC-FEED": { causes: nutritional, strength: 49 },
  "CARE-PERLITE": { causes: ["ROOTS"], strength: 48 },
  "CARE-COMPOST-TEA": { causes: ["ROOTS"], strength: 39 },
  "CARE-SEAWEED": { causes: ["HEAT"], strength: 32 },
  "CARE-SHADE": { causes: ["HEAT"], strength: 51 },
  "CARE-APHIDIUS": { causes: ["APHIDS"], strength: 51, containDays: 2 },
  "CARE-PHYTOSEIULUS": { causes: ["MITES"], strength: 56, containDays: 3 },
  "CARE-SWIRSKII": { causes: ["THRIPS"], strength: 42, containDays: 2 },
  "CARE-ORIUS": { causes: ["THRIPS"], strength: 61, containDays: 3 },
  "CARE-CHRYSOPERLA": { causes: ["APHIDS", "THRIPS"], strength: 43, containDays: 2 },
  "CARE-COCCINELLA": { causes: ["APHIDS"], strength: 56, containDays: 2 },
  "CARE-BLUE-TRAPS": { causes: ["THRIPS"], strength: 0, containDays: 3 },
  "water": { causes: [], strength: 0 },
  "maintain": { causes: ["APHIDS", "MITES", "THRIPS", "MILDEW", "VIRUS"], strength: 0, containDays: 2 },
  "prune": { causes: [], strength: 0 },
  "defoliate": { causes: ["MILDEW"], strength: 43, containDays: 2 },
  "rinse": { causes: ["SALTS"], strength: 52 },
  "airflow": { causes: ["MILDEW"], strength: 48, containDays: 3 },
};
const dayIsValid = (day: number) => Number.isSafeInteger(day) && day >= 0;
const maxAge = (age: number) => Math.min(age, B.advancedDays);
const rollEffect: Record<Roll, number> = { critical: 110, success: 100, fragile: 92, failure: 80 };
const routeAllowed = (rule: Rule, route: Route | undefined) => rule.routes.includes(route ?? "nearby");
const hasId = (id: string) => id.length > 0 && id.length <= 160;

export function isKqIncidentTransmissible(cause: KqIncidentCause) { return rules[cause].routes.length !== 0; }
export function isKqIncidentPest(cause: KqIncidentCause) {
  return cause === "APHIDS" || cause === "THRIPS" || cause === "MITES" || cause === "SCIARIDS";
}

/** Fixed game draw. Refreshes/retries cannot reroll a blocked exposure. */
export function kqIncidentProtectionBlocks(percent: number, ...keys: (string | number)[]) {
  if (!(percent > 0)) return false;
  if (percent >= 100) return true;
  let hash = 2166136261;
  for (const char of JSON.stringify(keys)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  return ((hash ^ (hash >>> 13)) >>> 0) % 10_000 < percent * 100;
}

const objectRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
const validId = (value: unknown): value is string => typeof value === "string" && hasId(value);
const validSector = (sector: unknown): sector is KqCareSector => objectRecord(sector)
  && validId(sector.zoneId) && inRange(sector.x, 0, 39) && inRange(sector.y, 0, 39);
const countInterventions = (state: KqIncidentState) => state.interventions.length + (state.unfocusedInterventions?.length ?? 0);
const validTrend = (value: unknown) =>
  value === "new" || value === "worsening" || value === "stable" || value === "improving" || value === "controlled";

/** Checks persisted incident snapshots without transforming them. Source IDs
 * may belong to another run; intervention targets must exist in this save. */
export function isKqIncidentState(value: unknown): value is KqIncidentState {
  if (!objectRecord(value) || value.version !== 1 || !inRange(value.day, 0, Number.MAX_SAFE_INTEGER)
    || !inRange(value.lastGeneratedId, 0, Number.MAX_SAFE_INTEGER) || !Array.isArray(value.incidents)
    || (value.soilSchedule !== undefined && (value.soilSchedule !== true || value.extendedSchedule !== true))
    || (value.extendedSchedule !== undefined && value.extendedSchedule !== true)
    || (value.nutritionNeedsEvidence !== undefined && (value.nutritionNeedsEvidence !== true || value.soilSchedule !== true))
    || (value.basilArrival !== undefined && (!objectRecord(value.basilArrival) || value.soilSchedule !== true
      || !inRange(value.basilArrival.day, 1, Number.MAX_SAFE_INTEGER)
      || typeof value.basilArrival.at !== "string" || !Number.isFinite(Date.parse(value.basilArrival.at))
      || (value.basilArrival.blocked !== undefined && (value.basilArrival.blocked !== true
        || Number(value.basilArrival.day)>Number(value.day)))))
    || (value.seedKey !== undefined && !inRange(value.seedKey, 0, 0xffffffff))
    || (value.calendarV2 !== undefined && (value.soilSchedule !== true || value.nutritionNeedsEvidence !== true
      || !isKqIncidentCalendarV2(value.calendarV2,value.seedKey)
      || Number(value.day)<value.calendarV2.startDay
      || (value.calendarV2.arrivals.find(a=>a.cause==="APHIDS")?.day !== (objectRecord(value.basilArrival)?value.basilArrival.day:undefined))))
    || (value.recapFrom !== undefined && !inRange(value.recapFrom, 1, Number(value.day) - 2))
    || !Array.isArray(value.interventions) || value.incidents.length > B.maxIncidents
    || (value.unfocusedInterventions !== undefined && !Array.isArray(value.unfocusedInterventions))
    || value.interventions.length + (Array.isArray(value.unfocusedInterventions) ? value.unfocusedInterventions.length : 0) > B.maxInterventions) return false;
  const { day } = value;
  const known = new Map<string, number>();
  for (const i of value.incidents as unknown[]) {
    if (!objectRecord(i) || !validId(i.id) || known.has(i.id) || !validId(i.zoneId)
      || typeof i.cause !== "string" || !isKqIncidentCause(i.cause) || !inRange(i.appearedDay, 0, day)
      || (i.pestSpecies !== undefined && (i.cause !== "APHIDS" || i.pestSpecies !== "myzus-persicae"))
      || i.lastDay !== day || !inRange(i.pressure, 0, B.maxPressure) || !validTrend(i.trend)
      || !inRange(i.isolationUntil, -1, day + 4)
      || !inRange(i.protectUntil, -1, day + 3)
      || (i.inspectedDay !== undefined && !inRange(i.inspectedDay, i.appearedDay, day))
      || (i.sourceId !== undefined && (!validId(i.sourceId) || i.sourceId === i.id))
      || !objectRecord(i.permanent) || !inRange(i.recoverableStress, 0, B.maxStress)) return false;
    const { yieldLoss, qualityLoss, cbdLoss, terpeneLoss } = i.permanent;
    if (![yieldLoss, qualityLoss, cbdLoss, terpeneLoss].every(x => inRange(x, 0, B.maxZoneLoss))) return false;
    known.set(i.id, i.appearedDay);
  }
  if(value.preyV1!==undefined){
    const unique=new Set<string>();
    if(!Array.isArray(value.preyV1)||value.preyV1.length>known.size)return false;
    for(const pool of value.preyV1){
      if(!objectRecord(pool)||!validId(pool.focusId)||!known.has(pool.focusId)||unique.has(pool.focusId)||
        !inRange(pool.initial,1,40)||!inRange(pool.remaining,0,pool.initial))return false;
      unique.add(pool.focusId);
    }
  }
  const receipts = new Set<string>();
  for (const i of value.interventions as unknown[]) {
    if (!objectRecord(i) || !validId(i.id) || receipts.has(i.id) || !validId(i.incidentId)
      || typeof i.action !== "string" || (i.order !== undefined && !inRange(i.order, 0, B.maxInterventions - 1))
      || (i.decisionStage !== undefined && !inRange(i.decisionStage, 0, 4))
      || (i.roll !== undefined && (typeof i.roll !== "string" || !own(rollEffect, i.roll)))) return false;
    const appearedDay = known.get(i.incidentId);
    if (appearedDay === undefined || !inRange(i.day, appearedDay, day)) return false;
    const action = own(actions, i.action) ? actions[i.action] : undefined;
    if (!action && i.action !== "inspect" && i.action !== "isolate") return false;
    if (i.dueDay !== i.day + (getKqLivingInterventionDelay(i.action) ?? 0)) return false;
    if (i.effect === "pending") {
      if (!action || i.dueDay <= day) return false;
    } else if (i.effect === "cut_short") {
      if (!action || i.dueDay <= day) return false;
    } else if (i.dueDay > day || (i.effect !== "unmatched" && i.effect !== "effective" && i.effect !== "contained")) return false;
    receipts.add(i.id);
  }
  const unfocused = Array.isArray(value.unfocusedInterventions) ? value.unfocusedInterventions : [];
  for (const i of unfocused as unknown[]) {
    if (!objectRecord(i) || !validId(i.id) || receipts.has(i.id) || !validSector(i.target)
      || typeof i.action !== "string" || !own(actions, i.action) || !inRange(i.day, 0, day)
      || !inRange(i.order, 0, B.maxInterventions - 1)
      || i.dueDay !== i.day + (getKqLivingInterventionDelay(i.action) ?? 0)) return false;
    if (i.effect === "pending" || i.effect === "cut_short") {
      if (i.dueDay <= day) return false;
    } else if (i.effect !== "unmatched" || i.dueDay > day) return false;
    receipts.add(i.id);
  }
  if (value.pbiCohorts !== undefined) {
    if (!Array.isArray(value.pbiCohorts) || value.pbiCohorts.length > MAX_KQ_PBI_COHORTS) return false;
    const zoneByFocus = new Map((value.incidents as KqIncident[]).map(i => [i.id, i.zoneId]));
    const matching = new Set<string>();
    for (const i of [...value.interventions as Intervention[], ...unfocused as UnfocusedIntervention[]]) {
      const key = kqPbiReleaseReceipt(i.id);
      if (key) matching.add(JSON.stringify([key, "target" in i ? i.target.zoneId : zoneByFocus.get(i.incidentId), i.action, i.day]));
    }
    const seen = new Set<string>();
    for (const c of value.pbiCohorts) {
      if (!isKqPbiCohort(c,day)) return false;
      const key = JSON.stringify([c.receipt,c.zoneId]);
      if (seen.has(key) || !matching.has(JSON.stringify([c.receipt,c.zoneId,c.code,c.day]))) return false;
      seen.add(key);
    }
  }
  return true;
}

export function createKqIncidentState(day: number): KqIncidentState {
  if (!dayIsValid(day)) throw new Error("Jour de culture invalide.");
  return { version: 1, day, incidents: [], interventions: [], lastGeneratedId: 0 };
}
function newIncident(id: string, zoneId: string, cause: KqIncidentCause, day: number, sourceId?: string, pestSpecies?: KqIncident["pestSpecies"],initialPressure?:15|30): KqIncident {
  return { id, zoneId, cause, appearedDay: day, lastDay: day, ...(sourceId === undefined ? {} : { sourceId }), ...(pestSpecies?{pestSpecies}:{}), pressure: initialPressure??B.startPressure,
    trend: "new", isolationUntil: -1, protectUntil: -1, permanent: { ...zero }, recoverableStress: 0 };
}

export function seedKqIncident(state: KqIncidentState, input: { id: string; zoneId: string; cause: KqIncidentCause; day: number; pestSpecies?:KqIncident["pestSpecies"];initialPressure?:15|30 }): KqIncidentState {
  if (input.day !== state.day || !hasId(input.id) || !hasId(input.zoneId) || !isKqIncidentCause(input.cause)
    || (input.initialPressure!==undefined&&input.initialPressure!==15&&input.initialPressure!==30)
    || (input.pestSpecies && input.cause!=="APHIDS") || state.incidents.length >= B.maxIncidents
    || state.incidents.some(i => i.id === input.id || (i.zoneId === input.zoneId && i.cause === input.cause && i.pressure > 0))) return state;
  return { ...state, incidents: [...state.incidents, newIncident(input.id, input.zoneId, input.cause, state.day,undefined,input.pestSpecies,input.initialPressure)] };
}
export function queueKqIncidentIntervention(
  state: KqIncidentState,
  input: { id: string; incidentId: string; action: string; decisionStage?: number; roll?: Roll },
): KqIncidentState {
  const { action, incidentId, roll } = input;
  const incident = state.incidents.find(i => i.id === incidentId);
  if (!hasId(input.id) || !incident || (input.decisionStage !== undefined && !inRange(input.decisionStage, 0, 4))
    || countInterventions(state) >= B.maxInterventions
    || state.interventions.some(i => i.id === input.id) || state.unfocusedInterventions?.some(i => i.id === input.id) || (roll && !own(rollEffect, roll))) return state;
  const observation = action === "inspect";
  if (observation && incident.inspectedDay !== undefined) return state;
  if (!observation && !incident.pressure) return state;
  const isolation = action === "isolate";
  if (!observation && !isolation && !own(actions, action)) return state;
  if (isolation && incident.isolationUntil > state.day) return state;
  const effect = observation || isolation ? undefined : actions[action];
  if (effect && state.interventions.some(i => i.incidentId === incidentId && i.effect === "pending")) return state;
  const match = effect?.causes.includes(incident.cause);
  const updated = {
    ...incident,
    ...(observation ? { inspectedDay: state.day } : {}),
    isolationUntil: isolation ? state.day + 4 : incident.isolationUntil,
    protectUntil: match && effect?.containDays ? Math.max(incident.protectUntil, state.day + effect.containDays) : incident.protectUntil,
  };
  const entry: Intervention = { ...input, day: state.day, order: countInterventions(state), dueDay: state.day + (getKqLivingInterventionDelay(action) ?? 0),
    effect: observation ? "effective" : isolation ? "contained" : "pending" };
  const cohorts = recordKqPbiCohort(state.pbiCohorts,{...input,zoneId:incident.zoneId,day:state.day,enableRelay:true,enableFoodBudget:true});
  return { ...state, incidents: state.incidents.map(i => i.id === incidentId ? updated : i), interventions: [...state.interventions, entry],
    ...(cohorts ? {pbiCohorts:cohorts} : {}) };
}
/** No live focus existed under this valid target when the charge was used.
 * Keep a delayed no-match receipt, never attach it to a new arrival later. */
export function queueKqUnfocusedIntervention(
  state: KqIncidentState, input: { id: string; target: KqCareSector; action: string },
): KqIncidentState {
  const delay = getKqLivingInterventionDelay(input.action);
  if (!delay || !hasId(input.id) || !validSector(input.target) || countInterventions(state) >= B.maxInterventions
    || state.interventions.some(i => i.id === input.id) || state.unfocusedInterventions?.some(i => i.id === input.id)) return state;
  const cohorts = recordKqPbiCohort(state.pbiCohorts,{...input,zoneId:input.target.zoneId,day:state.day,enableFoodBudget:true});
  return { ...state, ...(cohorts ? {pbiCohorts:cohorts} : {}), unfocusedInterventions: [...(state.unfocusedInterventions ?? []), {
    ...input, day: state.day, dueDay: state.day + delay, order: countInterventions(state), effect: "pending",
  }] };
}

/** A tool works on its original operation, not on whichever roll happens next. */
export function bindKqIncidentDecisionRoll(state: KqIncidentState, stage: number, roll: Roll): KqIncidentState {
  const applies = (entry: Intervention) => entry.effect === "pending" && entry.roll === undefined && entry.decisionStage === stage;
  return state.interventions.some(applies)
    ? { ...state, interventions: state.interventions.map(entry => applies(entry) ? { ...entry, roll } : entry) }
    : state;
}

/** The live crop no longer exists. Keep receipts, but no post-cut treatment or recovery. */
export function closeKqIncidentsAtHarvest(state: KqIncidentState): KqIncidentState {
  if (!state.pbiCohorts?.some(c=>c.endedDay===undefined) && !state.interventions.some(i => i.effect === "pending") && !state.unfocusedInterventions?.some(i => i.effect === "pending")) return state;
  return { ...state,
    ...(state.pbiCohorts ? {pbiCohorts:state.pbiCohorts.map(c=>endKqPbiAtHarvest(c,state.day))} : {}),
    interventions: state.interventions.map(i => i.effect === "pending" ? { ...i, effect: "cut_short" } : i),
    ...(state.unfocusedInterventions ? { unfocusedInterventions: state.unfocusedInterventions
      .map(i => i.effect === "pending" ? { ...i, effect: "cut_short" as const } : i) } : {}),
  };
}

function getStage(incident: KqIncident): Stage {
  if (!incident.pressure) return "controlled";
  if (incident.permanent.yieldLoss + incident.permanent.qualityLoss > 0 && incident.pressure >= B.advancedPressure) return "lasting";
  const age = incident.lastDay - incident.appearedDay;
  if (age >= B.advancedDays || incident.pressure >= B.advancedPressure) return "advanced";
  return age >= B.earlyDays ? "established" : "early";
}

export function inspectKqIncident(incident: KqIncident) {
  const rule = rules[incident.cause];
  const controlled = incident.pressure === 0;
  const symptoms = controlled ? ["Aucun nouveau signe depuis le dernier contrôle."] : [
    rule.symptoms[0],
    ...(incident.inspectedDay !== undefined ? [rule.symptoms[1]] : []),
    ...(incident.lastDay - incident.appearedDay >= B.advancedDays ? [rule.symptoms[2]] : []),
  ];
  return {
    id: incident.id, zoneId: incident.zoneId, appearedDay: incident.appearedDay, observedDay: incident.inspectedDay,
    stage: getStage(incident), trend: incident.trend, symptoms, permanent: { ...incident.permanent },
    recoverableStress: incident.recoverableStress, isolationUntil: incident.isolationUntil >= incident.lastDay ? incident.isolationUntil : undefined,
  };
}

function addLoss(a: Stats, b: Stats): Stats {
  const bounded = (x: number) => Math.min(x, B.maxZoneLoss);
  return { yieldLoss: bounded(a.yieldLoss + b.yieldLoss), qualityLoss: bounded(a.qualityLoss + b.qualityLoss),
    cbdLoss: bounded(a.cbdLoss + b.cbdLoss), terpeneLoss: bounded(a.terpeneLoss + b.terpeneLoss) };
}
export function getKqIncidentZoneImpact(state: KqIncidentState, zoneId: string) {
  return state.incidents.filter(i => i.zoneId === zoneId).reduce((total, i) => ({
    ...addLoss(total, i.permanent), recoverableStress: Math.min(B.maxStress, total.recoverableStress + i.recoverableStress),
  }), { ...zero, recoverableStress: 0 });
}
function applyDailyUpdate(incident: KqIncident, day: number, interventions: Intervention[], result: Map<string, Intervention["effect"]>, relay: boolean, pursuit=false): KqIncident {
  const rule = rules[incident.cause];
  const age = day - incident.appearedDay;
  const before = incident.pressure;
  let reduction = 0;
  let addedPressure = 0;
  for (const i of interventions) {
    const action = actions[i.action];
    if (!action?.causes.includes(incident.cause)) {
      if (incident.cause === "SALTS") addedPressure += action?.saltedPenalty ?? 0;
      result.set(i.id, "unmatched");
      continue;
    }
    const ageAtApplication = maxAge(i.day - incident.appearedDay);
    const efficiency = 100 - 12 * ageAtApplication;
    reduction += Math.round(action.strength * efficiency * (i.roll ? rollEffect[i.roll] : 100) / 10000);
    result.set(i.id, action.strength ? "effective" : "contained");
  }
  const inControl = before === 0;
  const recoveringFromTreatment = before > 0 && reduction > 0;
  // No growth on the day a matching reduction lands. A surviving active case
  // can start gaining pressure again as the game clock advances.
  const directPressure = inControl ? 0 : Math.max(0, Math.min(B.maxPressure,
    before + (recoveringFromTreatment ? 0 : rule.growth) - reduction + addedPressure));
  // Relay slows a surviving, confirmed focus. It is not a second dose,
  // never clears a focus on its own and never adds to a dose on the same day.
  // Rationed adult pursuit uses yesterday's residual, never the projected
  // rebound. Recalculate this day from the original focus so loss is booked once.
  const pressure = pursuit ? Math.max(0,before-KQ_PBI_PURSUIT.reduction)
    : relay && !recoveringFromTreatment && directPressure>0
    ? Math.max(1,directPressure-KQ_PBI_RELAY_PRESSURE) : directPressure;
  const irreversible = age >= B.dayLossStartsAt && pressure >= B.pressureLossStartsAt;
  const permanent = irreversible ? addLoss(incident.permanent, rule.damage) : incident.permanent;
  const recoverableStress = Math.min(B.maxStress, Math.max(0, incident.recoverableStress
    + (pressure === 0 || pressure < before ? -B.recoveryPerDay : 1)));
  const trend: Trend = pressure === 0 ? "controlled" : pressure < before ? "improving"
    : pressure === before ? "stable" : "worsening";
  return { ...incident, lastDay: day, pressure, recoverableStress, permanent, trend };
}
const byStableId=(a:string,b:string)=>a<b?-1:a>b?1:0;
export function advanceKqIncidents(state: KqIncidentState, throughDay: number, exposureEdges: readonly KqIncidentExposureEdge[]): KqIncidentState {
  if (!dayIsValid(throughDay) || throughDay <= state.day) return state;
  // Reject malformed jumps rather than spending CPU or silently skipping days.
  if (throughDay - state.day > B.maxCatchupDays) throw new Error("Rattrapage de culture hors limites.");
  const edges = [...exposureEdges].filter(e => hasId(e.from) && hasId(e.to) && e.from !== e.to)
    .sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1
      : (a.route ?? "") < (b.route ?? "") ? -1 : (a.route ?? "") > (b.route ?? "") ? 1 : 0);
  let { incidents, interventions, lastGeneratedId, pbiCohorts } = state;
  const prey=new Map(state.preyV1?.map(pool=>[pool.focusId,{...pool}]));
  for (let day = state.day + 1; day <= throughDay; day += 1) {
    const due = new Map<string, Intervention[]>();
    for (const i of interventions) {
      if (i.effect !== "pending" || i.dueDay > day) continue;
      const list = due.get(i.incidentId) ?? [];
      list.push(i);
      due.set(i.incidentId, list);
    }
    const result = new Map<string, Intervention["effect"]>();
    const mature = new Map(pbiCohorts?.filter(c=>c.foodBudgetVersion!==1&&canKqPbiRelay(c,day))
      .map(c=>[JSON.stringify([c.receipt,c.zoneId,c.code]),c]));
    const relayByFocus = new Map<string,KqPbiCohort>();
    const focusById = new Map(incidents.map(i=>[i.id,i]));
    const usedCohorts = new Set<KqPbiCohort>();
    if(mature.size)for(const i of interventions){
      if(i.effect!=="effective"||relayByFocus.has(i.incidentId))continue;
      const focus=focusById.get(i.incidentId);
      const receipt=kqPbiReleaseReceipt(i.id);
      if(!receipt||!focus?.pressure||!actions[i.action]?.causes.includes(focus.cause))continue;
      // Give priority to today's paid matching dose and cap the relay both
      // per focus and per original cohort, even for sector-wide receipts.
      if(due.get(i.incidentId)?.some(j=>actions[j.action]?.strength&&actions[j.action].causes.includes(focus.cause)))continue;
      const cohort=mature.get(JSON.stringify([receipt,focus.zoneId,i.action]));
      if(cohort&&!usedCohorts.has(cohort)){
        relayByFocus.set(i.incidentId,cohort);
        usedCohorts.add(cohort);
      }
    }
    let continued = incidents.map(i => applyDailyUpdate(i, day, due.get(i.id) ?? [], result,relayByFocus.has(i.id)));
    if (result.size) interventions = interventions.map(i => result.has(i.id) ? { ...i, effect: result.get(i.id)! } : i);
    if(pbiCohorts?.some(c=>c.endedDay===undefined)){
      // Only a settled matching receipt is evidence. For the new rules, a
      // fully cleared focus cannot feed a release even on settlement day.
      const currentFoci=new Map(continued.map(i=>[i.id,i]));
      const byReceipt=new Map(pbiCohorts.filter(c=>c.endedDay===undefined)
        .map(c=>[JSON.stringify([c.receipt,c.zoneId,c.code]),c]));
      const legacyFood=new Set<KqPbiCohort>();
      const candidates=new Map<string,Set<KqPbiCohort>>();
      for(const i of interventions){
        if(i.effect!=="effective"&&i.effect!=="contained")continue;
        const key=kqPbiReleaseReceipt(i.id),focus=currentFoci.get(i.incidentId);
        if(!key||!focus||!actions[i.action]?.causes.includes(focus.cause))continue;
        const cohort=byReceipt.get(JSON.stringify([key,focus.zoneId,i.action]));
        if(!cohort)continue;
        if(cohort.foodBudgetVersion!==1){
          if(focus.pressure>0||result.has(i.id))legacyFood.add(cohort);
          continue;
        }
        if(!focus.pressure||!needsKqPbiRation(cohort,day))continue;
        const group=candidates.get(focus.id)??new Set();
        group.add(cohort);candidates.set(focus.id,group);
      }
      const rationed=new Map<KqPbiCohort,number>(),limited=new Set<KqPbiCohort>();
      const newRelay=new Set<string>();
      const pursued=new Set<string>(),hunters=new Set<KqPbiCohort>();
      for(const [focusId,group] of [...candidates].sort(([a],[b])=>byStableId(a,b))){
        const focus=currentFoci.get(focusId)!;
        const contenders=[...group].sort((a,b)=>a.day-b.day||byStableId(a.receipt,b.receipt));
        // A rotating first slot prevents any one receipt monopolising scarce prey.
        const first=(day-focus.appearedDay)%contenders.length;
        // Open once at first effective feeding, including saves predating this
        // ledger. Daily availability still limits encounters within that stock.
        const initial=Math.min(40,focus.pressure);
        const pool=prey.get(focusId)??{focusId,initial,remaining:initial};
        prey.set(focusId,pool);
        let servings=Math.min(pool.remaining,focus.pressure>60?2:1),relayed=relayByFocus.has(focusId);
        for(let slot=0;slot<contenders.length;slot++){
          const cohort=contenders[(first+slot)%contenders.length];
          // One share per distinct focus, bounded by the paid area.
          const portions=rationed.get(cohort)??0;
          if(portions>=(cohort.population?.coverage??1)||
             portions*kqPbiPerCharge(cohort.code)>=kqPbiDemand(cohort,KQ_PBI_CYCLE_V2[cohort.code].young))continue;
          if(servings===0){limited.add(cohort);continue;}
          servings--; pool.remaining--; rationed.set(cohort,portions+1);
          if(relayed||usedCohorts.has(cohort)||hunters.has(cohort)||
             due.get(focusId)?.some(j=>actions[j.action]?.strength&&actions[j.action].causes.includes(focus.cause)))continue;
          const previous=focusById.get(focusId)!;
          if(cohort.pursuitVersion===1&&cohort.relayEnabled&&cohort.energy>0&&cohort.population?.parents&&
             previous.pressure>0&&previous.pressure<=KQ_PBI_PURSUIT.maxPressure&&isKqPbiPursuitDay(cohort.code,cohort.day,day)){
            pursued.add(focusId);hunters.add(cohort);relayed=true;
            // Capturing the last prey spends its share without funding another
            // brood. Other foci can still feed this cohort within its coverage.
            if(previous.pressure<=KQ_PBI_PURSUIT.reduction){
              if(portions)rationed.set(cohort,portions);
              else rationed.delete(cohort);
              break;
            }
          }else if(canKqPbiRelay(cohort,day)){
            newRelay.add(focusId);usedCohorts.add(cohort);relayed=true;
          }
        }
      }
      if(newRelay.size||pursued.size)continued=continued.map(i=>newRelay.has(i.id)||pursued.has(i.id)
        ?applyDailyUpdate(focusById.get(i.id)!,day,due.get(i.id)??[],result,newRelay.has(i.id),pursued.has(i.id)):i);
      pbiCohorts=pbiCohorts.map(c=>advanceKqPbiRation(hunters.has(c)?{...c,lastPursuitDay:day}:
        usedCohorts.has(c)?{...c,lastRelayDay:day}:c,day,
        c.foodBudgetVersion===1?rationed.has(c):legacyFood.has(c),
        limited.has(c)&&!rationed.has(c)||rationed.has(c)&&!!c.population&&
        (rationed.get(c)??0)*kqPbiPerCharge(c.code)<kqPbiDemand(c,KQ_PBI_CYCLE_V2[c.code].young),
        rationed.get(c)??Number(legacyFood.has(c))));
    }
    const spread: KqIncident[] = [];
    const key = (zoneId: string, cause: KqIncidentCause) => JSON.stringify([zoneId, cause]);
    // Never seed twice from duplicated graph edges or multiple sources in the same day.
    const active = new Set(continued.filter(i => i.pressure > 0).map(i => key(i.zoneId, i.cause)));
    const usedIds = new Set(continued.map(i => i.id));
    const isolatedZones = new Set(continued.filter(i => i.isolationUntil >= day).map(i => i.zoneId));
    // Pressure crosses a threshold and later opportunities follow a fixed cadence.
    // Missing a window does not backfill it: containment can buy time.
    const previousPressures = new Map(incidents.map(i => [i.id, i.pressure]));
    for (const source of continued) {
      const rule = rules[source.cause];
      if (!rule.routes.length || day - source.appearedDay < B.minDaysBeforeSpread
        || source.pressure < rule.spreadAt || isolatedZones.has(source.zoneId) || source.protectUntil >= day
        || ((day - source.appearedDay - B.minDaysBeforeSpread) % B.spreadCadenceDays !== 0
          && (previousPressures.get(source.id) ?? 0) >= rule.spreadAt)) continue;
      for (const edge of edges) {
        const exposure = key(edge.to, source.cause);
        if (continued.length + spread.length >= B.maxIncidents) break;
        if (edge.from !== source.zoneId || !routeAllowed(rule, edge.route) || active.has(exposure) || isolatedZones.has(edge.to)) continue;
        const protection = edge.targetProtection?.[isKqIncidentPest(source.cause) ? "pest" : "disease"] ?? 0;
        // The same spread attempt can have both contact and air edges. Use one
        // draw per source/destination/moment, not a second chance per edge.
        if (kqIncidentProtectionBlocks(protection, "spread", source.id, edge.to, day)) continue;
        let id: string;
        do { id = "linked-" + (++lastGeneratedId); } while (usedIds.has(id));
        usedIds.add(id);
        spread.push(newIncident(id, edge.to, source.cause, day, source.id,source.pestSpecies));
        active.add(exposure);
      }
    }
    incidents = [...continued, ...spread];

  }
  return { ...state, day: throughDay, incidents, interventions, lastGeneratedId,
    ...(prey.size?{preyV1:[...prey.values()].sort((a,b)=>byStableId(a.focusId,b.focusId))}:{}),
    ...(pbiCohorts ? {pbiCohorts} : {}),
    // These have no canonical focus and no biological effect, even if a
    // different case appears on the same square before the deadline.
    ...(state.unfocusedInterventions ? { unfocusedInterventions: state.unfocusedInterventions.map(i =>
      i.effect === "pending" && i.dueDay <= throughDay ? { ...i, effect: "unmatched" as const } : i) } : {}),
  };
}
