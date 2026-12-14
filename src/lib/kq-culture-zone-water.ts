import type { KqWarehouseCareCommand, KqWarehouseCareSnapshot } from "./kanab-quest-warehouse-care";

export type CultureWaterResult = { tone: "error" | "success" | "check"; message: string };
export type CultureWaterTarget = { runId: string; zoneId: string; area?: number };
const pending = (status: string) => ["queued", "travel", "working"].includes(status);

export function readCultureZoneWater(snapshot: KqWarehouseCareSnapshot, target: CultureWaterTarget) {
  const { runId, zoneId, area } = target;
  const need = snapshot.needs.find(item => item.runId === runId && item.zoneId === zoneId);
  const cycle = snapshot.network.cycles.find(item => item.zoneId === zoneId && (item.status === "running" || item.status === "queued"));
  const mission = snapshot.missions.find(item => item.zoneId === zoneId && item.runId === runId && item.kind === "water" && pending(item.status));
  const link = snapshot.network.zones.find(item => item.zoneId === zoneId && item.status === "connected");
  const station = snapshot.network.stations.find(item => item.stationId === link?.stationId);
  const powerBlocked = link?.powerBlocked || station?.status === "unpowered";
  const pendingRoutine = need?.pending && !(powerBlocked && need.pending === "scheduled");
  const activeCycle = powerBlocked ? undefined : cycle;
  const alreadyPlanned = Boolean(activeCycle || mission || pendingRoutine);
  const plannedLabel = activeCycle?.status === "running" || mission?.status === "working" ? "Arrosage en cours."
    : mission?.status === "travel" ? "Ton personnage est en chemin."
      : activeCycle || mission ? "Arrosage prévu." : pendingRoutine ? "Soin déjà prévu pour cette zone." : null;
  const canWater = need?.status === "care" && !alreadyPlanned;
  const litres = typeof area === "number" && Number.isFinite(area) && area > 0 ? area : undefined;
  const central = canWater && !powerBlocked && station?.status === "ready" && station.recipe === "water"
    && litres !== undefined && litres <= station.remainingLitres ? { stationId: station.stationId, litres } : null;
  let alternative: string | null = null;
  if (canWater && link && !central) {
    alternative = !station ? "Centrale indisponible." : powerBlocked ? "Centrale hors tension pour ce bac." : station.status === "broken" ? "Centrale en panne."
      : station.status === "cleaning" ? "Cuve à rincer." : station.recipe === "nutrition" ? "La cuve contient un apport nutritif."
        : station.status === "empty" || !station.remainingLitres ? "Cuve vide."
          : !litres ? "Volume de la zone à vérifier." : "Pas assez d’eau dans la cuve.";
  }
  return { need, alreadyPlanned, plannedLabel, canWater, central, alternative, endsAt: activeCycle?.endsAt ?? mission?.endsAt };
}

export function isCultureZoneWaterCommand(command: KqWarehouseCareCommand, zoneId: string): command is Extract<KqWarehouseCareCommand, { action: "cycle" | "enqueue" }> {
  return (command.action === "cycle" || command.action === "enqueue" && command.kind === "water")
    && command.zoneIds.length === 1 && command.zoneIds[0] === zoneId;
}

export function readCultureWaterResult(snapshot: KqWarehouseCareSnapshot, before: KqWarehouseCareSnapshot, target: CultureWaterTarget, stationId?: string): CultureWaterResult {
  const { runId, zoneId } = target;
  if (stationId) {
    const knownHistory = new Set(before.network.history.map(item => item.id));
    const entry = snapshot.network.history.find(item => item.zoneId === zoneId && item.stationId === stationId
      && (item.kind === "blocked" || item.kind === "distributed") && !knownHistory.has(item.id));
    if (entry?.kind === "blocked") return { tone: "error", message: entry.reason ?? "La centrale n’a pas pu arroser cette zone." };
    if (entry?.kind === "distributed") return { tone: "success", message: "Arrosage effectué sur cette zone." };
    const knownCycles = new Set(before.network.cycles.map(item => item.id));
    const cycle = snapshot.network.cycles.find(item => item.zoneId === zoneId && item.stationId === stationId && !knownCycles.has(item.id));
    if (cycle?.status === "blocked") return { tone: "error", message: cycle.reason ?? "Arrosage bloqué pour cette zone." };
    if (cycle) return { tone: "success", message: cycle.status === "completed" ? "Arrosage effectué sur cette zone." : "Arrosage lancé sur cette zone." };
  } else {
    const knownMissions = new Set(before.missions.map(item => item.id));
    const mission = snapshot.missions.find(item => item.runId === runId && item.zoneId === zoneId && item.kind === "water" && !knownMissions.has(item.id));
    if (mission?.status === "blocked") return { tone: "error", message: mission.reason ?? "Arrosage bloqué pour cette zone." };
    if (mission && mission.status !== "cancelled") return { tone: "success", message: mission.status === "completed" ? "Arrosage effectué sur cette zone." : "Ton personnage a cette zone dans sa file d’arrosage." };
  }
  return { tone: "check", message: "Vérifie le suivi de cette zone avant de relancer." };
}
