import { hasKqTankRinseBlock } from "./kq-warehouse-care-presentation";
import type { KqWarehouseCareKind, KqWarehouseCareNeed, KqWarehouseIrrigationNetwork } from "./kanab-quest-warehouse-care";

type Network = KqWarehouseIrrigationNetwork;
type NextPass = {
  zoneId: string;
  phase: "running" | "queued" | "scheduled" | "blocked";
  at: string | null;
  kind?: KqWarehouseCareKind;
  reason: string | null;
  litres: number | null;
};

/** Read-only estimate for one station. One next pass per target, no projection
 * of repeated programmes or uncommitted choices. The server still checks the
 * crop and recipe at delivery. An older response can lack the water estimate. */
export function getKqIrrigationNextPasses(network: Network, station: Network["stations"][number], needs: readonly KqWarehouseCareNeed[]) {
  const links = network.zones.filter(link => link.stationId === station.stationId);
  const linksByZone = new Map(links.map(link => [link.zoneId, link]));
  const areaFor = (id: string) => {
    const area = needs.find(need => need.zoneId === id)?.activeAreaM2;
    return linksByZone.get(id)?.status === "connected" && typeof area === "number" && Number.isSafeInteger(area) && area > 0
      && area <= station.capacityLitres ? area : null;
  };
  const rows = new Map<string, NextPass>();
  for (const cycle of [...network.cycles].sort((a,b) => Number(b.status === "running") - Number(a.status === "running") || a.startsAt.localeCompare(b.startsAt))) {
    if (cycle.stationId !== station.stationId || (cycle.status !== "running" && cycle.status !== "queued") || rows.has(cycle.zoneId)) continue;
    const power = linksByZone.get(cycle.zoneId)?.powerBlocked ? "Centrale hors tension pour ce bac" : null;
    rows.set(cycle.zoneId, { zoneId:cycle.zoneId, phase:cycle.reason || power ? "blocked" : cycle.status,
      at:cycle.status === "running" ? cycle.endsAt : cycle.startsAt, kind:cycle.kind, reason:cycle.reason ?? power, litres:areaFor(cycle.zoneId) });
  }
  for (const link of links) {
    if (!link.programEnabled || rows.has(link.zoneId)) continue;
    rows.set(link.zoneId, { zoneId:link.zoneId, phase:link.reason ? "blocked" : "scheduled",
      at:link.nextAt, kind:link.programKind ?? undefined, reason:link.status === "connected" && hasKqTankRinseBlock(link.reason, station) ? "Cuve à rincer avant remplissage" : link.reason, litres:areaFor(link.zoneId) });
  }
  const rank = { running:0, queued:1, scheduled:2, blocked:3 } as const;
  const passes = [...rows.values()].sort((a,b) => rank[a.phase]-rank[b.phase] ||
    (a.at ?? "\uffff").localeCompare(b.at ?? "\uffff") || a.zoneId.localeCompare(b.zoneId));
  const pending = passes.filter(pass => pass.phase !== "blocked");
  // Mixed or unknown recipes are not interchangeable. Paused rows must never
  // be presented as demand on the tank. The current content isn't a reservation.
  const comparable = station.status === "ready" && station.recipe !== null &&
    pending.length > 0 && pending.every(pass => pass.kind === station.recipe && pass.litres !== null);
  const wantedLitres = comparable ? pending.reduce((total,row) => total + (row.litres ?? 0),0) : null;
  return { passes, connected: links.filter(link => link.status === "connected").length, wantedLitres,
    missingLitres: wantedLitres === null ? null : Math.max(0,wantedLitres-station.remainingLitres) };
}


/** A rinse cancels unfinished station cycles and pauses automatic schedules.
 * Already blocked or completed passages are not new consequences. */
export function getKqIrrigationRinseImpact(network: Network, stationId: string) {
  type Phase = "running" | "queued" | "scheduled";
  const priority: Record<Phase, number> = { running: 0, queued: 1, scheduled: 2 };
  const phases = new Map<string, Phase>();
  const add = (zoneId: string, phase: Phase) => {
    const current = phases.get(zoneId);
    if (!current || priority[phase] < priority[current]) phases.set(zoneId, phase);
  };
  for (const cycle of network.cycles) {
    if (cycle.stationId === stationId && (cycle.status === "running" || cycle.status === "queued")) {
      add(cycle.zoneId, cycle.status);
    }
  }
  for (const link of network.zones) {
    if (link.stationId === stationId && link.status === "connected" && link.programEnabled && link.nextAt && !link.reason) {
      add(link.zoneId, "scheduled");
    }
  }
  return [...phases].map(([zoneId, phase]) => ({ zoneId, phase }))
    .sort((a, b) => priority[a.phase] - priority[b.phase] || a.zoneId.localeCompare(b.zoneId));
}
