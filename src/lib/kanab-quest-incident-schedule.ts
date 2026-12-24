import { advanceKqIncidents, createKqIncidentState, isKqIncidentPest, isKqIncidentTransmissible, kqIncidentProtectionBlocks, seedKqIncident,
  type KqIncidentCause, type KqIncidentExposureEdge, type KqIncidentState } from "./kanab-quest-incidents";
import { getKqLivingIncidentZone } from "./kanab-quest-incident-run";
import { doesKqWarehouseAirCrossWall } from "./kanab-quest-warehouse-air";
import { getKqWarehousePreparationEffects } from "./kanab-quest-warehouse-preparations";
import type { KqGameState } from "./kanab-quest-game";

// Keep the original eight slots stable. Only newly seeded runs opt into the
// wider deck; no existing save changes its privately scheduled cause.
const legacyCandidates: readonly KqIncidentCause[] = ["MITES", "THRIPS", "APHIDS", "NITROGEN", "MAGNESIUM", "IRON", "MILDEW", "CALCIUM"];
export const KQ_LIVE_INCIDENT_CAUSES: readonly KqIncidentCause[] = [
  ...legacyCandidates, "PHOSPHORUS", "POTASSIUM", "ROOTS", "HEAT",
];
// SALTS and VIRUS remain historic/pure fixtures until dialled rinse and
// shared-tool traffic are explicit actions in the living simulation.

const soilCandidates: readonly KqIncidentCause[] = [...KQ_LIVE_INCIDENT_CAUSES, "SCIARIDS"];
// Keep slots in place: an unmeasured deficiency becomes a quiet day, not
// a replacement pest. A release reading is not a root-availability balance.
const nutrientDeficiencies: ReadonlySet<KqIncidentCause> = new Set([
  "NITROGEN", "MAGNESIUM", "IRON", "CALCIUM", "PHOSPHORUS", "POTASSIUM",
]);

// A single deterministic draw shared by the private start plan and catch-up.
// Drawing a family here never assigns a species to an existing save.
export function kqIncidentArrival(simulation: KqIncidentState, plantedDay: number) {
  const draw = simulation.seedKey;
  if (draw === undefined || draw % 5 === 0) return;
  const candidates = simulation.soilSchedule ? soilCandidates
    : simulation.extendedSchedule ? KQ_LIVE_INCIDENT_CAUSES : legacyCandidates;
  const cause = candidates[Math.floor(draw / 7) % candidates.length];
  if (simulation.nutritionNeedsEvidence && nutrientDeficiencies.has(cause)) return;
  return { draw, cause, day: plantedDay + 2 + draw % 4 };
}

/** A V2 calendar is frozen at sowing. Legacy saved runs keep precisely their one original draw. */
export function kqIncidentArrivals(simulation:KqIncidentState,plantedDay:number):{day:number;cause:KqIncidentCause;draw:number;initialPressure?:15|30}[]{
 if(simulation.calendarV2)return simulation.calendarV2.arrivals;
 const legacy=kqIncidentArrival(simulation,plantedDay);return legacy?[legacy]:[];
}

// Coefficient de gameplay, pas une efficacité issue d’un essai agronomique.
export const KQ_BASIL_ARRIVAL_PERCENT = 15;
export type KqLiveIncidentRun = { id: string; updatedAt: string; plantedDay: number; floweringDay?:number; state: KqGameState; simulation: KqIncidentState; basilEvidence?: {day:number;eligible:boolean} };
type SceneZone = NonNullable<ReturnType<typeof getKqLivingIncidentZone>>;
export function kqIncidentNear(a: SceneZone, b: SceneZone) {
  const dx = Math.max(a.x - b.x - b.width + 1, b.x - a.x - a.width + 1, 0);
  const dy = Math.max(a.y - b.y - b.height + 1, b.y - a.y - a.height + 1, 0);
  return dx + dy <= 2;
}

export function kqSettledIncidentRuns(runs: readonly KqLiveIncidentRun[], day: number) {
  // A stale clock cannot describe a complete graph. Never advance the older
  // beds alone or rewind the newer ones, even after an out-of-order restore.
  if (!Number.isSafeInteger(day) || runs.some(r => r.plantedDay > day || r.simulation.day > day)) return [];
  const ready = runs;
  // Supabase row order is not authority for which source wins a shared target.
  // Sort processing only: callers still get the same order as their snapshot.
  const ordered = [...ready].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (!ready.length) return [];
  const cursor = Math.min(...ready.map(r => r.simulation.day));
  if (cursor >= day) return [];
  let combined = createKqIncidentState(cursor);
  combined.lastGeneratedId = Math.max(...ready.map(r => r.simulation.lastGeneratedId));
  const injected = new Set<string>();
  const companionBlocked = new Set<string>();
  const schedules=new Map(ordered.map(r=>[r.id,kqIncidentArrivals(r.simulation,r.plantedDay)]));
  const inject = (at: number) => {
    for (const r of ordered) {
      if (injected.has(r.id) || r.simulation.day > at) continue;
      injected.add(r.id);
      combined = { ...combined, incidents: [...combined.incidents, ...r.simulation.incidents],
        interventions: [...combined.interventions, ...r.simulation.interventions],
        ...(r.simulation.preyV1 ? {preyV1:[...(combined.preyV1??[]),...r.simulation.preyV1]} : {}),
        ...(r.simulation.pbiCohorts ? {pbiCohorts:[...(combined.pbiCohorts??[]),...r.simulation.pbiCohorts]} : {}),
        ...(r.simulation.unfocusedInterventions ? { unfocusedInterventions: [
          ...(combined.unfocusedInterventions ?? []), ...r.simulation.unfocusedInterventions,
        ] } : {}),
      };
    }
  };
  inject(cursor);
  for (let next = cursor + 1; next <= day; next++) {
    // At most the installed plan's active beds owned by this player. No links
    // are inferred across different accounts, shared water or historic saves.
    const zones = ordered.filter(r => injected.has(r.id) && r.plantedDay < next).flatMap(r => {
      const zone = getKqLivingIncidentZone(r.state);
      return zone ? [{ zone, partitions: r.state.warehouse?.sourceState.partitions ?? [],
        protection: r.simulation.extendedSchedule ? {
          pest: getKqWarehousePreparationEffects(zone.width * zone.height, r.state.warehousePreparations?.[zone.id]).preventionPercent,
          disease: getKqWarehousePreparationEffects(zone.width * zone.height, r.state.warehousePreparations?.[zone.id], false).preventionPercent,
        } : undefined,
      }] : [];
    });
    const center = (z: SceneZone) => ({ x: z.x + Math.floor(z.width / 2), y: z.y + Math.floor(z.height / 2) });
    const edges: KqIncidentExposureEdge[] = zones.flatMap(a => zones
      .filter(b => a.zone.id !== b.zone.id && kqIncidentNear(a.zone, b.zone)
        && ![...a.partitions, ...b.partitions].some(wall => doesKqWarehouseAirCrossWall(center(a.zone), center(b.zone), wall)))
      .flatMap(b => ([{ from: a.zone.id, to: b.zone.id, route: "nearby" as const, targetProtection: b.protection },
        { from: a.zone.id, to: b.zone.id, route: "air" as const, targetProtection: b.protection }])));
    combined = advanceKqIncidents(combined, next, edges);
    inject(next);
    for (const r of ordered) {
      // A snapshot already includes all scheduled draws through its own day.
      // Even if no pressure remains, never regenerate an old or blocked arrival.
      if (next <= r.simulation.day) continue;
      const zone = getKqLivingIncidentZone(r.state);
      const arrival = schedules.get(r.id)?.find(a=>a.day===next);
      if (!zone || !arrival || next !== arrival.day) continue;
      const active=combined.incidents.filter(i=>i.zoneId===zone.id&&i.pressure>0);
      // A V2 second arrival must not disappear merely because the player
      // allowed the first to worsen. Limit simultaneous scheduled pressure,
      // and never duplicate an already active condition of the same family.
      if (r.simulation.calendarV2 ? active.length>=2||active.some(i=>i.cause===arrival.cause):active.length>0) continue;
      const { draw, cause } = arrival;
      const id = r.id + "-" + next;
      if (r.simulation.extendedSchedule && isKqIncidentTransmissible(cause)) {
        const { preventionPercent } = getKqWarehousePreparationEffects(zone.width * zone.height,
          r.state.warehousePreparations?.[zone.id], isKqIncidentPest(cause));
        if (kqIncidentProtectionBlocks(preventionPercent, "arrival", draw, r.id, next)) continue;
      }
      const typed= cause==="APHIDS"&&r.simulation.basilArrival?.day===next;
      if(typed&&r.basilEvidence?.day===next&&r.basilEvidence.eligible
        &&kqIncidentProtectionBlocks(KQ_BASIL_ARRIVAL_PERCENT,"companion-arrival-v1",draw,r.id,next)){
        companionBlocked.add(r.id);
        continue;
      }
      combined = seedKqIncident(combined, { id, zoneId: zone.id, cause, day: next,
        ...(typed?{pestSpecies:"myzus-persicae" as const}:{}),
        ...(arrival.initialPressure!==undefined?{initialPressure:arrival.initialPressure}: {}) });
    }
  }
  const { unfocusedInterventions, pbiCohorts, preyV1, ...settled } = combined;
  return ready.map(r => {
    const zone = getKqLivingIncidentZone(r.state)?.id;
    const incidents = combined.incidents.filter(i => i.zoneId === zone);
    const ids = new Set(incidents.map(i => i.id));
    const pools=preyV1?.filter(pool=>ids.has(pool.focusId))??[];
    // A living Orius group can move to flowers after a full day of bloom.
    const cohorts = pbiCohorts?.filter(c=>c.zoneId===zone).map(c=>{
      const p=c.population;
      if(c.code!=="CARE-ORIUS"||!p||p.site!=="leaf"||c.endedDay!==undefined||
        r.floweringDay===undefined||day<=r.floweringDay||day<=r.simulation.day)return c;
      return {...c,population:{...p,site:"flower" as const}};
    })??[];
    const sectorReceipts = unfocusedInterventions?.filter(i => i.target.zoneId === zone) ?? [];
    return { id: r.id, updatedAt: r.updatedAt, simulation: { ...settled,
      ...(pools.length ? {preyV1:pools} : {}),
      ...(cohorts.length ? {pbiCohorts:cohorts} : {}),
      ...(sectorReceipts.length ? { unfocusedInterventions: sectorReceipts } : {}),
      ...(r.simulation.basilArrival ? {basilArrival:{...r.simulation.basilArrival,
        ...(companionBlocked.has(r.id)?{blocked:true as const}:{})}} : {}),
      ...(r.simulation.seedKey !== undefined ? { seedKey: r.simulation.seedKey } : {}),
      ...(r.simulation.calendarV2 ? {calendarV2:r.simulation.calendarV2} : {}),
      ...(r.simulation.soilSchedule ? { soilSchedule: true as const } : {}),
      ...(r.simulation.nutritionNeedsEvidence ? { nutritionNeedsEvidence: true as const } : {}),
      ...(r.simulation.extendedSchedule ? { extendedSchedule: true as const } : {}),
      ...(day - r.simulation.day > 1 ? { recapFrom: r.simulation.day } : {}), incidents,
      interventions: combined.interventions.filter(i => ids.has(i.incidentId)) } };
  });
}
