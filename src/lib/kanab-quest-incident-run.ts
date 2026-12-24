import {isKqBedPbiCode,kqPbiReleaseReceipt} from "./kq-pbi-cohort";
import {getKqCareSectors} from "./kanab-quest-care-spatial";
import { getKqBusinessClock } from "./kanab-quest-business";
import { closeKqIncidentsAtHarvest, getKqIncidentZoneImpact, inspectKqIncident, isKqIncidentState, type KqIncidentState } from "./kanab-quest-incidents";
import type { KqGameState } from "./kanab-quest-game";
import type { KqCareSector } from "./kanab-quest-care-spatial";

type Observation = ReturnType<typeof inspectKqIncident> & { sector: KqCareSector | null; awaitingEffect?: boolean; effectDueDay?: number; afterRelease?: "watch" | "rising"; intensity?: "limited"|"marked"|"strong" };
export type KqIncidentView = {
  day: number;
  catchup?: { days: number; newObservations: number };
  observations: Observation[];
  impact: ReturnType<typeof getKqIncidentZoneImpact>;
  pendingSectors: KqCareSector[];
  recent: { day: number; dueDay?: number; sector?: KqCareSector | null; status: KqIncidentState["interventions"][number]["effect"] }[];
};

export const kqDay = (origin: string, now: number, cutoverMs?: number) => getKqBusinessClock(origin, now, cutoverMs).day;
export { getKqLivingInterventionDelay } from "./kanab-quest-incident-delays";
export function getKqLivingIncidentZone(state: KqGameState) {
  return state.warehouse?.version === 2 ? state.warehouse.zones.find(zone => zone.id === state.warehouse?.zoneId) : undefined;
}

type IncidentBed = { id: string; width: number; height: number };
function incidentSector(zone: IncidentBed, incidentId: string): KqCareSector {
  let hash = 0;
  for (const char of incidentId) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return { zoneId: zone.id, x: hash % zone.width, y: Math.floor(hash / zone.width) % zone.height };
}

export function kqIncidentSector(state: KqGameState, incidentId: string): KqCareSector | null {
  const zone = getKqLivingIncidentZone(state);
  return zone ? incidentSector(zone, incidentId) : null;
}

export type KqRoomIncidentTreatment = {
  code: string;
  status: "pending" | "effective" | "unmatched" | "contained";
  daysToReview?: number;
};

/** Plan readout only: visible care, never an incident's cause or internal event. */
export function getKqRoomIncidentTreatment(raw: unknown, zone: IncidentBed): KqRoomIncidentTreatment | undefined {
  if (!isKqIncidentState(raw)) return;
  const ids = new Set(raw.incidents.filter(incident => incident.zoneId === zone.id).map(incident => incident.id));
  const rows = [
    ...raw.interventions.flatMap((item, index) => ids.has(item.incidentId) ? [{ ...item, order: item.order ?? index }] : []),
    ...(raw.unfocusedInterventions ?? []).filter(item => item.target.zoneId === zone.id),
  ].filter(item => item.action.startsWith("CARE-") && item.effect !== "cut_short");
  const pending = rows.filter(item => item.effect === "pending").sort((a, b) => a.dueDay - b.dueDay || b.order - a.order)[0];
  const newest = rows.sort((a, b) => b.day - a.day || b.order - a.order)[0];
  if (pending) return { code: pending.action, status: "pending", daysToReview: Math.max(0, pending.dueDay - raw.day) };
  // Leave the outcome briefly on the plan; the full history stays in the bac.
  if (newest && raw.day <= newest.dueDay + 1
    && (newest.effect === "effective" || newest.effect === "unmatched" || newest.effect === "contained")) {
    return { code: newest.action, status: newest.effect };
  }
}

export function getKqRunIncidentImpact(state: KqGameState): KqIncidentView["impact"] | undefined {
  const zone = getKqLivingIncidentZone(state);
  return state.incidentSimulation && zone ? getKqIncidentZoneImpact(state.incidentSimulation, zone.id) : state.incidentView?.impact;
}

export function getKqPendingIncidentSectors(state: KqGameState): KqCareSector[] {
  const simulation = state.incidentSimulation;
  if (!simulation) return state.incidentView?.pendingSectors ?? [];
  const zone=getKqLivingIncidentZone(state);
  if(zone&&simulation.pbiCohorts?.some(c=>c.zoneId===zone.id&&(c.population?.coverage??0)>1&&
    [...simulation.interventions,...simulation.unfocusedInterventions??[]].some(i=>i.effect==="pending"&&kqPbiReleaseReceipt(i.id)===c.receipt))){
    return getKqCareSectors(state).filter(s=>s.zoneId===zone.id);
  }
  return [
    ...simulation.interventions.flatMap(i => {
      const sector = i.effect === "pending" && kqIncidentSector(state, i.incidentId);
      return sector ? [sector] : [];
    }),
    ...(simulation.unfocusedInterventions ?? []).flatMap(i => i.effect === "pending" ? [i.target] : []),
  ];
}

/** Never send canonical event causes, sources or matching tables in a run payload. */
export function publicKqIncidentRun(state: KqGameState): KqGameState {
  if (!state.incidentSimulation) return state;
  // Old completed lots may still have pre-cutover pending actions. Preserve
  // their saved harvest and mark those actions interrupted in the projection.
  const simulation = state.stageIndex >= 5 || state.phase === "complete"
    ? closeKqIncidentsAtHarvest(state.incidentSimulation) : state.incidentSimulation;
  const { incidentSimulation: _private, ...publicState } = state;
  void _private;
  const impact = getKqRunIncidentImpact(state);
  const recent = [
    ...simulation.interventions.filter(i => !i.id.startsWith("inspect:"))
      .map((i, index) => ({ day: i.day, dueDay: i.dueDay, order: i.order ?? index, sector: kqIncidentSector(state, i.incidentId), status: i.effect })),
    ...(simulation.unfocusedInterventions ?? [])
      .map(i => ({ day: i.day, dueDay: i.dueDay, order: i.order, sector: i.target, status: i.effect })),
  ].sort((a,b) => b.day - a.day || b.order - a.order).slice(0,4)
    .map(({ day, dueDay, sector, status }) => ({ day, dueDay, sector, status }));
  return impact ? { ...publicState, incidentView: {
    day: simulation.day,
    ...(simulation.recapFrom !== undefined ? { catchup: {
      days: simulation.day - simulation.recapFrom,
      newObservations: simulation.incidents.filter(i => i.appearedDay > simulation.recapFrom!).length,
    } } : {}),
    observations: simulation.incidents.slice(-12).map(i => {
      const pending = simulation.interventions.find(action => action.incidentId === i.id && action.effect === "pending");
      // Relate the warning to the same treated focus. A recent action on a
      // neighbour, an order, or a zero-pressure focus must not trigger it.
      const watch = !pending && state.stageIndex < 5 && state.phase !== "complete" && !state.cultureDead
        && i.pressure > 0 && simulation.interventions.some(action => action.incidentId === i.id
          && action.effect === "effective" && action.dueDay <= simulation.day && isKqBedPbiCode(action.action));
      const afterRelease = i.trend === "worsening" ? "rising" as const : "watch" as const;
      const intensity=i.pressure<=22?"limited" as const:i.pressure<48?"marked" as const:"strong" as const;
      return { ...inspectKqIncident(i), sector: kqIncidentSector(state, i.id),
        ...(simulation.calendarV2&&i.pressure>0?{intensity}:{}),
        ...(watch ? { afterRelease } : {}),
        ...(pending ? { awaitingEffect: true, effectDueDay: pending.dueDay } : {}) };
    }), impact, recent, pendingSectors: getKqPendingIncidentSectors({ ...state, incidentSimulation: simulation }),
  } } : publicState;
}

export const isKqIncidentSimulation = isKqIncidentState;
