import { advanceKqIncidents, createKqIncidentState, seedKqIncident,
  type KqIncidentCause, type KqIncidentExposureEdge, type KqIncidentState } from "./kanab-quest-incidents";
import { getKqLivingIncidentZone } from "./kanab-quest-incident-run";
import { doesKqWarehouseAirCrossWall } from "./kanab-quest-warehouse-air";
import type { KqGameState } from "./kanab-quest-game";

const candidates: readonly KqIncidentCause[] = ["MITES", "THRIPS", "APHIDS", "NITROGEN", "MAGNESIUM", "IRON", "MILDEW", "CALCIUM"];

export type KqLiveIncidentRun = { id: string; updatedAt: string; plantedDay: number; state: KqGameState; simulation: KqIncidentState };
type SceneZone = NonNullable<ReturnType<typeof getKqLivingIncidentZone>>;
export function kqIncidentNear(a: SceneZone, b: SceneZone) {
  const dx = Math.max(a.x - b.x - b.width + 1, b.x - a.x - a.width + 1, 0);
  const dy = Math.max(a.y - b.y - b.height + 1, b.y - a.y - a.height + 1, 0);
  return dx + dy <= 2;
}

export function kqSettledIncidentRuns(runs: readonly KqLiveIncidentRun[], day: number) {
  const ready = runs.filter(r => r.plantedDay <= day);
  if (!ready.length) return [];
  const cursor = Math.min(...ready.map(r => r.simulation.day));
  if (cursor >= day) return [];
  let combined = createKqIncidentState(cursor);
  combined.lastGeneratedId = Math.max(...ready.map(r => r.simulation.lastGeneratedId));
  const injected = new Set<string>();
  const inject = (at: number) => {
    for (const r of ready) {
      if (injected.has(r.id) || r.simulation.day > at) continue;
      injected.add(r.id);
      combined = { ...combined, incidents: [...combined.incidents, ...r.simulation.incidents],
        interventions: [...combined.interventions, ...r.simulation.interventions] };
    }
  };
  inject(cursor);
  for (let next = cursor + 1; next <= day; next++) {
    // At most the installed plan's active beds owned by this player. No links
    // are inferred across different accounts, shared water or historic saves.
    const zones = ready.filter(r => injected.has(r.id) && r.plantedDay < next).flatMap(r => {
      const zone = getKqLivingIncidentZone(r.state);
      return zone ? [{ zone, partitions: r.state.warehouse?.sourceState.partitions ?? [] }] : [];
    });
    const center = (z: SceneZone) => ({ x: z.x + Math.floor(z.width / 2), y: z.y + Math.floor(z.height / 2) });
    const edges: KqIncidentExposureEdge[] = zones.flatMap(a => zones
      .filter(b => a.zone.id !== b.zone.id && kqIncidentNear(a.zone, b.zone)
        && ![...a.partitions, ...b.partitions].some(wall => doesKqWarehouseAirCrossWall(center(a.zone), center(b.zone), wall)))
      .flatMap(b => ([{ from: a.zone.id, to: b.zone.id, route: "nearby" as const },
        { from: a.zone.id, to: b.zone.id, route: "air" as const }])));
    combined = advanceKqIncidents(combined, next, edges);
    inject(next);
    for (const r of ready) {
      const zone = getKqLivingIncidentZone(r.state);
      const age = next - r.plantedDay;
      const draw = r.simulation.seedKey;
      if (!zone || draw === undefined || age !== 2 + draw % 4 || draw % 5 === 0) continue;
      if (combined.incidents.some(i => i.zoneId === zone.id && i.pressure > 0)) continue;
      const cause = candidates[Math.floor(draw / 7) % candidates.length];
      const id = r.id + "-" + next;
      combined = seedKqIncident(combined, { id, zoneId: zone.id, cause, day: next });
    }
  }
  return ready.map(r => {
    const zone = getKqLivingIncidentZone(r.state)?.id;
    const incidents = combined.incidents.filter(i => i.zoneId === zone);
    const ids = new Set(incidents.map(i => i.id));
    return { id: r.id, updatedAt: r.updatedAt, simulation: { ...combined, ...(r.simulation.seedKey !== undefined ? { seedKey: r.simulation.seedKey } : {}),
      ...(day - r.simulation.day > 1 ? { recapFrom: r.simulation.day } : {}), incidents,
      interventions: combined.interventions.filter(i => ids.has(i.incidentId)) } };
  });
}
