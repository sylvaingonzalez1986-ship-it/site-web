import { getKqCultureEventWindow } from "@/lib/kanab-quest-culture-cycle";
import type { KqWarehouseActiveRun } from "@/lib/supabase/kanab-quest-warehouse-backend";
import { hasReadKqDiceResult } from "./kq-dice-result-read";

export type CycleAlert = { zoneId: string; runId: string; eventId: string; stage: string; label: string; deadline?: number };
export function warehouseCycleAlerts(runs: readonly KqWarehouseActiveRun[], now: number, storage?: Pick<Storage, "getItem" | "setItem">): CycleAlert[] {
  return runs.flatMap(run => {
    const cycle = run.cultureCycle;
    if (!run.zoneId || !cycle || run.cultureDead || cycle.harvestedAt || run.bedReleasedForDrying || run.stageIndex >= 5 || run.stageIndex < 0) return [];
    const event = cycle.events[run.stageIndex];
    if (!event) return [];
    const runId = run.leaderRunId ?? run.runId;
    const read = storage && hasReadKqDiceResult(storage, runId + ":" + event.id);
    const window = getKqCultureEventWindow(cycle, run.stageIndex);
    const available = event.status === "available" && Number.isFinite(now) && now >= window.opensAt && now < window.closesAt;
    const harvest = run.stageIndex === 4 && run.phase === "resolved" && (event.status === "resolved" || event.status === "expired");
    const label = run.phase === "prepare" && available ? "Bilan à faire"
      : run.phase === "rolled" && available ? "Bilan à enregistrer"
      : run.phase === "resolved" && event.status === "resolved" && !read ? "Cycle à valider"
      : harvest ? "Récolte à préparer" : null;
    return label ? [{ zoneId: run.zoneId, runId, eventId: event.id, stage: event.kind, label,
      ...(available && run.phase !== "resolved" ? { deadline: window.closesAt } : {}) }] : [];
  });
}
