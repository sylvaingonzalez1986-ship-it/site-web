import type { KqRemoteActiveRun } from "./kanab-quest-api";

export type KqVillageCultureActivity =
  | { kind: "inspect" | "ready"; runId: string }
  | { kind: "waiting"; runId: string; until: string; waitingFor: "dice" | "drying" };

type VillageRun = Pick<KqRemoteActiveRun, "runId" | "state">;

/** Derive navigation from the owner's settled run snapshot; never copy incident details into the village payload. */
export function getKqVillageCultureActivity(runs: readonly VillageRun[], serverNow?: string): KqVillageCultureActivity | null {
  const now = Date.parse(serverNow ?? "");
  if (!Number.isFinite(now)) return null;
  let ready: KqVillageCultureActivity | null = null;
  let waiting: Extract<KqVillageCultureActivity, { kind: "waiting" }> | null = null;
  let inspection: { runId: string; priority: number } | null = null;
  for (const { runId, state } of runs) {
    if (state.cultureDead || state.phase === "complete") continue;
    const view = state.incidentView;
    if (view && state.stageIndex < 5) {
      for (const observation of view.observations) {
        if (observation.stage === "controlled") continue;
        if (observation.awaitingEffect && observation.observedDay !== undefined) continue;
        const rank = observation.stage === "lasting" ? 3 : observation.stage === "advanced" ? 2 : 1;
        if (!inspection || rank > inspection.priority) inspection = { runId, priority: rank };
      }
    }
    const cycle = state.cultureCycle;
    const event = cycle?.events.find(item => item.status === "available" || item.status === "upcoming");
    const drying = state.stageIndex === 5 && state.phase === "prepare" && Date.parse(cycle?.dryingReadyAt ?? "") > now;
    const next = drying ? cycle?.dryingReadyAt : state.phase === "prepare" && state.stageIndex < 5 && event?.status === "upcoming" ? event.opensAt : undefined;
    if (next && Date.parse(next) > now) {
      if (!waiting || Date.parse(next) < Date.parse(waiting.until)) waiting = { kind: "waiting", runId, until: next, waitingFor: drying ? "drying" : "dice" };
    } else {
      ready ??= { kind: "ready", runId };
    }
  }
  return inspection ? { kind: "inspect", runId: inspection.runId } : ready ?? waiting;
}

export function parseKqVillageCultureActivity(value: unknown): KqVillageCultureActivity | null {
  if (!value || typeof value !== "object") return null;
  const { kind, runId, until, waitingFor } = value as Record<string, unknown>;
  if (typeof runId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(runId)) return null;
  if (kind === "inspect" || kind === "ready") return { kind, runId };
  if (kind === "waiting" && typeof until === "string" && Number.isFinite(Date.parse(until)) && (waitingFor === "dice" || waitingFor === "drying")) {
    return { kind, runId, until, waitingFor };
  }
  return null;
}
