import { KQ_STAGES, type KqGameState } from "@/lib/kanab-quest-game";
import { usesKqFarmObservation } from "@/lib/kq-farm-stage-assessment";

/** Read only the entries present in the saved game. A resolved milestone may
 * have no observation (older save or insufficient data); never derive a past
 * reading from the current status. An expired milestone has no retroactive
 * observation even when a legacy history entry exists. */
export function farmBilanHistory(state: Pick<KqGameState, "cultureCycle" | "history">) {
  return (state.cultureCycle?.events ?? []).flatMap((event, index) => {
    if (event.status !== "resolved" && event.status !== "expired") return [];
    const matching = state.history.filter(entry => entry.stage === KQ_STAGES[index]);
    const observation = event.status === "resolved" && matching.length === 1 ? matching[0].observation : undefined;
    return [{ eventId: event.id, stage: event.kind, status: event.status, settledAt: event.settledAt, observation }];
  });
}

/** Recovery after an ambiguous resolve response. The caller also checks the
 * selected run ID and never sends another mutation from this readback. */
export function hasRecoveredFarmBilan(previous: KqGameState, next: KqGameState): boolean {
  if (!usesKqFarmObservation(previous) || !usesKqFarmObservation(next) || previous.phase !== "rolled" ||
    previous.warehouse?.zoneId !== next.warehouse?.zoneId || previous.seed !== next.seed || previous.startedAt !== next.startedAt ||
    next.stageIndex < previous.stageIndex || next.stageIndex === previous.stageIndex && next.phase !== "resolved") return false;
  const event = previous.cultureCycle?.events[previous.stageIndex];
  const confirmed = next.cultureCycle?.events[previous.stageIndex];
  return !!event && event.status === "available" && !!confirmed && confirmed.id === event.id && confirmed.status === "resolved" &&
    farmBilanHistory(next).some(row => row.eventId === event.id && !!row.observation);
}
