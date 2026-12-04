import { getKqBusinessClock } from "./kanab-quest-business";
import { getKqIncidentZoneImpact, inspectKqIncident, isKqIncidentState } from "./kanab-quest-incidents";
import type { KqGameState } from "./kanab-quest-game";
import type { KqCareSector } from "./kanab-quest-care-spatial";

type Observation = ReturnType<typeof inspectKqIncident> & { sector: KqCareSector | null; awaitingEffect?: boolean };
export type KqIncidentView = {
  day: number;
  catchup?: { days: number; newObservations: number };
  observations: Observation[];
  impact: ReturnType<typeof getKqIncidentZoneImpact>;
  pendingSectors: KqCareSector[];
  recent: { day: number; status: "pending" | "effective" | "unmatched" | "contained" }[];
};

export const kqDay = (origin: string, now: number) => getKqBusinessClock(origin, now).day;
export function getKqLivingIncidentZone(state: KqGameState) {
  return state.warehouse?.version === 2 ? state.warehouse.zones.find(zone => zone.id === state.warehouse?.zoneId) : undefined;
}

export function kqIncidentSector(state: KqGameState, incidentId: string): KqCareSector | null {
  const zone = getKqLivingIncidentZone(state);
  if (!zone) return null;
  let hash = 0;
  for (const char of incidentId) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return { zoneId: zone.id, x: hash % zone.width, y: Math.floor(hash / zone.width) % zone.height };
}

export function getKqRunIncidentImpact(state: KqGameState): KqIncidentView["impact"] | undefined {
  const zone = getKqLivingIncidentZone(state);
  return state.incidentSimulation && zone ? getKqIncidentZoneImpact(state.incidentSimulation, zone.id) : state.incidentView?.impact;
}

export function getKqPendingIncidentSectors(state: KqGameState): KqCareSector[] {
  return state.incidentSimulation?.interventions.flatMap(i => {
    const sector = i.effect === "pending" && kqIncidentSector(state, i.incidentId);
    return sector ? [sector] : [];
  }) ?? state.incidentView?.pendingSectors ?? [];
}

/** Never send canonical event causes, sources or matching tables in a run payload. */
export function publicKqIncidentRun(state: KqGameState): KqGameState {
  const simulation = state.incidentSimulation;
  if (!simulation) return state;
  const { incidentSimulation: _private, ...publicState } = state;
  void _private;
  const impact = getKqRunIncidentImpact(state);
  const recent = simulation.interventions.filter(i => !i.id.startsWith("inspect:")).slice(-4).reverse()
    .map(i => ({ day: i.day, status: i.effect }));
  return impact ? { ...publicState, incidentView: {
    day: simulation.day,
    ...(simulation.recapFrom !== undefined ? { catchup: {
      days: simulation.day - simulation.recapFrom,
      newObservations: simulation.incidents.filter(i => i.appearedDay > simulation.recapFrom!).length,
    } } : {}),
    observations: simulation.incidents.slice(-12).map(i => ({
      ...inspectKqIncident(i), sector: kqIncidentSector(state, i.id),
      ...(simulation.interventions.some(action => action.incidentId === i.id && action.effect === "pending") && { awaitingEffect: true }),
    })), impact, recent, pendingSectors: getKqPendingIncidentSectors(state),
  } } : publicState;
}

export const isKqIncidentSimulation = isKqIncidentState;
