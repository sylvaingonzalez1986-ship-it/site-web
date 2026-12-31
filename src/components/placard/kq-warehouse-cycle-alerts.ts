import { getKqCultureEventWindow } from "@/lib/kanab-quest-culture-cycle";
import type { KqWarehouseActiveRun } from "@/lib/supabase/kanab-quest-warehouse-backend";

export type CycleAlert = { zoneId: string; runId: string; eventId: string; stage: string; label: string; deadline?: number };
export function warehouseCycleAlerts(runs: readonly KqWarehouseActiveRun[], now: number, _storage?: Pick<Storage, "getItem" | "setItem">): CycleAlert[] {
  // Retain the old optional argument for embedded callers, but receipt reads
  // no longer control action alerts.
  void _storage;
  return runs.flatMap(run => {
    const cycle = run.cultureCycle;
    if (!run.zoneId || !cycle || run.cultureDead || cycle.harvestedAt || run.bedReleasedForDrying || run.stageIndex >= 5 || run.stageIndex < 0) return [];
    const event = cycle.events[run.stageIndex];
    if (!event) return [];
    const runId = run.leaderRunId ?? run.runId;
    const window = getKqCultureEventWindow(cycle, run.stageIndex);
    const available = event.status === "available" && Number.isFinite(now) && now >= window.opensAt && now < window.closesAt;
    const harvest = run.stageIndex === 4 && run.phase === "resolved" && (event.status === "resolved" || event.status === "expired");
    const label = run.phase === "prepare" && available ? "Étape à vérifier"
      : run.phase === "rolled" && available ? "Bilan à enregistrer"
      // A settled receipt never requires an acknowledgment. Harvest remains
      // the one explicit action even if the final milestone was missed.
      : harvest ? "Récolte à préparer" : null;
    return label ? [{ zoneId: run.zoneId, runId, eventId: event.id, stage: event.kind, label,
      ...(available && run.phase !== "resolved" ? { deadline: window.closesAt } : {}) }] : [];
  });
}
