import "server-only";
import { queueKqIncidentIntervention, queueKqUnfocusedIntervention } from "@/lib/kanab-quest-incidents";
import { kqSettledIncidentRuns, type KqLiveIncidentRun } from "@/lib/kanab-quest-incident-schedule";
import { kqDay, kqIncidentSector, publicKqIncidentRun } from "@/lib/kanab-quest-incident-run";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import type { KqGameState } from "@/lib/kanab-quest-game";
import type { KqCareSector } from "@/lib/kanab-quest-care-spatial";
import { createSupabaseServiceClient } from "./admin";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
type Clock = { serverNow: string; businessStartedAt: string | null };

export async function readKqIncidentClockCutover() {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_incident_clock_cutover");
  // A rolling deployment or legacy fixture can still read untreated saves.
  if (result.error) {
    if (result.error.code === "PGRST202" || result.error.code === "42883") return undefined;
    throw new Error("[supabase:kq-incidents] Horloge du suivi indisponible.");
  }
  const instant = Date.parse(typeof result.data === "string" ? result.data : "");
  return Number.isFinite(instant) ? instant : undefined;
}

export async function settleKqIncidents(userId: string, clock: Clock) {
  if (!clock.businessStartedAt) return;
  const supabase = createSupabaseServiceClient();
  let cutoverMs: number | undefined;
  for (let attempt = 0; attempt < 4; attempt++) {
    const result = await supabase.from("kq_runs").select("id,state,updated_at,started_at").eq("user_id", userId)
      .eq("status", "active").is("campaign_id", null).eq("state->>incidentVersion", "1").limit(53);
    if (result.error) throw new Error("[supabase:kq-incidents] Suivi indisponible.");
    if (!result.data?.length) return;
    if (attempt === 0) cutoverMs = await readKqIncidentClockCutover();
    const day = kqDay(clock.businessStartedAt, Date.parse(clock.serverNow), cutoverMs);
    const runs: KqLiveIncidentRun[] = (result.data ?? []).flatMap(row => {
      const state = parseKqGameSave(encodeKqSave(row.state));
      if (!state || !state.incidentSimulation) throw new Error("[supabase:kq-incidents] Suivi invalide.");
      if (state.phase === "complete" || state.stageIndex >= 5) return [];
      return [{ id: row.id, state, updatedAt: row.updated_at, simulation: state.incidentSimulation,
        plantedDay: kqDay(clock.businessStartedAt!, Date.parse(state.cultureCycle?.plantedAt ?? row.started_at), cutoverMs) }];
    });
    const batch = kqSettledIncidentRuns(runs, day);
    if (!batch.length) return;
    const saved = await supabase.rpc("rpc_kq_settle_incidents", { p_user_id: userId, p_runs: batch });
    if (saved.error) throw new Error("[supabase:kq-incidents] Suivi indisponible.");
    if (saved.data === true) return;
  }
  throw new Error("Les cultures viennent d’évoluer. Actualise leur suivi.");
}

export function kqQueueRunCare(state: KqGameState, action: string, key: string, target?: KqCareSector, decisionStage = state.stageIndex + Number(state.phase === "resolved")) {
  let simulation = state.incidentSimulation;
  if (!simulation) return;
  let focused = false;
  for (const incident of simulation.incidents) {
    const sector = kqIncidentSector(state, incident.id);
    if (target && (!sector || sector.zoneId !== target.zoneId || sector.x !== target.x || sector.y !== target.y)) continue;
    if (incident.pressure > 0) focused = true;
    simulation = queueKqIncidentIntervention(simulation, { id: key + ":" + incident.id, incidentId: incident.id, action, decisionStage });
  }
  if (target && !focused) simulation = queueKqUnfocusedIntervention(simulation, { id: key + ":sector", target, action });
  return simulation;
}

export async function applyKqIncidentAction(userId: string, runId: string, incidentId: string, action: "inspect" | "isolate", clock: Clock) {
  if (!uuid.test(userId) || !uuid.test(runId) || !/^[\w-]{1,80}$/.test(incidentId)) throw new Error("Observation invalide.");
  await settleKqIncidents(userId, clock);
  const supabase = createSupabaseServiceClient();
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await supabase.from("kq_runs").select("state,updated_at").eq("user_id", userId).eq("id", runId).eq("status", "active").maybeSingle();
    if (r.error) throw new Error("[supabase:kq-incidents] Suivi indisponible.");
    const state = parseKqGameSave(encodeKqSave(r.data?.state));
    const simulation = state?.incidentSimulation;
    if (!state || !simulation || state.stageIndex >= 5 || state.campaign || state.phase === "complete"
      || !simulation.incidents.some(i => i.id === incidentId)) throw new Error("Observation indisponible.");
    const next = queueKqIncidentIntervention(simulation, { id: action + ":" + incidentId + ":" + (action === "inspect" ? "once" : simulation.day), incidentId, action });
    if (next === simulation) return publicKqIncidentRun(state);
    const updated = await supabase.rpc("rpc_kq_record_incident_action", { p_user_id: userId, p_run_id: runId,
      p_expected_updated_at: r.data!.updated_at, p_simulation: next });
    if (updated.error) throw new Error("[supabase:kq-incidents] Observation indisponible.");
    if (updated.data === true) return publicKqIncidentRun({ ...state, incidentSimulation: next });
  }
  throw new Error("Cette culture vient d’évoluer. Actualise son suivi.");
}
