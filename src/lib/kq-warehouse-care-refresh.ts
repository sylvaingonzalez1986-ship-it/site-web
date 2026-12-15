import type { KqWarehouseCareSnapshot } from "./kanab-quest-warehouse-care";

const fallbackMs = 60_000;
// Allow the server time to finish a due event, without a rapid retry loop.
const pendingMs = 5_000;

export function getKqCareRefreshInterval(state: KqWarehouseCareSnapshot) {
  const now = Date.parse(state.serverNow);
  if (!Number.isFinite(now)) return fallbackMs;
  let delay = fallbackMs;
  function observe(date: string | null, unresolved = false) {
    if (!date) return;
    const remaining = Date.parse(date) - now;
    if (!Number.isFinite(remaining)) return;
    if (remaining > 0) delay = Math.min(delay, Math.max(1000, remaining + 100));
    else if (unresolved) delay = Math.min(delay, pendingMs);
  }

  for (const mission of state.missions) {
    if (mission.status === "queued") { observe(mission.plannedAt ?? null); observe(mission.startsAt); observe(mission.worksAt); observe(mission.endsAt, true); }
    else if (mission.status === "travel") { observe(mission.worksAt, true); observe(mission.endsAt, true); }
    else if (mission.status === "working") observe(mission.endsAt, true);
  }
  for (const cycle of state.network.cycles) {
    if (cycle.status === "queued") observe(cycle.startsAt, true);
    if (cycle.status === "running" || cycle.status === "queued") observe(cycle.endsAt, true);
  }
  for (const station of state.network.stations) observe(station.nextAt);
  // A station summary can omit the time of a specific connected bed.
  // Read only unresolved scheduled programs, never an old suspended date.
  for (const program of state.programs) {
    if (program.status !== "scheduled") continue;
    const link = state.network.zones.find(zone => zone.zoneId === program.zoneId && zone.stationId === program.stationId);
    if (link?.programEnabled && link.status === "connected") observe(link.nextAt, true);
  }
  return delay;
}
