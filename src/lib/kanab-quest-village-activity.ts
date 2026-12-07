import type { KqRemoteActiveRun } from "./kanab-quest-api";

export type KqVillageCultureActivity =
  | { kind: "inspect"; runId: string }
  | { kind: "ready"; runId: string; confirmedDice?: true }
  | { kind: "checking"; runId: string; until: string; waitingFor: "dice" }
  | { kind: "waiting"; runId: string; until: string; waitingFor: "dice" | "drying" };

type VillageRun = Pick<KqRemoteActiveRun, "runId" | "state">;

/** Derive navigation from the owner's settled run snapshot; never copy incident details into the village payload. */
export function getKqVillageCultureActivity(runs: readonly VillageRun[], serverNow?: string): KqVillageCultureActivity | null {
  const now = Date.parse(serverNow ?? "");
  if (!Number.isFinite(now)) return null;
  let ready: KqVillageCultureActivity | null = null;
  let waiting: Extract<KqVillageCultureActivity, { kind: "waiting" }> | null = null;
  let checking: Extract<KqVillageCultureActivity, { kind: "checking" }> | null = null;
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
    const drying = state.stageIndex === 5 && state.phase === "prepare" && !!cycle?.dryingReadyAt;
    const next = drying ? cycle?.dryingReadyAt : state.phase === "prepare" && state.stageIndex < 5 && event?.status === "upcoming" ? event.opensAt : undefined;
    const opens = Date.parse(next ?? "");
    if (next && Number.isFinite(opens)) {
      const waitingFor = drying ? "drying" : "dice";
      if (opens > now) {
        if (!waiting || opens < Date.parse(waiting.until)) waiting = { kind: "waiting", runId, until: next, waitingFor };
      } else if (drying) {
        // The game allows the next step once the server's real drying clock has elapsed.
        ready ??= { kind: "ready", runId };
      } else {
        checking ??= { kind: "checking", runId, until: next, waitingFor: "dice" };
      }
    } else {
      const confirmedDice = state.phase === "prepare" && cycle?.events[state.stageIndex]?.status === "available";
      const available = { kind: "ready" as const, runId, ...(confirmedDice ? { confirmedDice: true as const } : {}) };
      if (!ready || confirmedDice && ready.kind === "ready" && !ready.confirmedDice) ready = available;
    }
  }
  return inspection ? { kind: "inspect", runId: inspection.runId } : ready ?? checking ?? waiting;
}

export function parseKqVillageCultureActivity(value: unknown): KqVillageCultureActivity | null {
  if (!value || typeof value !== "object") return null;
  const { kind, runId, until, waitingFor, confirmedDice } = value as Record<string, unknown>;
  if (typeof runId !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(runId)) return null;
  if (kind === "inspect") return { kind, runId };
  if (kind === "ready") return { kind, runId, ...(confirmedDice === true ? { confirmedDice } : {}) };
  if (kind === "checking" && waitingFor === "dice" && typeof until === "string" && Number.isFinite(Date.parse(until))) {
    return { kind, runId, until, waitingFor };
  }
  if (kind === "waiting" && typeof until === "string" && Number.isFinite(Date.parse(until)) && (waitingFor === "dice" || waitingFor === "drying")) {
    return { kind, runId, until, waitingFor };
  }
  return null;
}
