import "server-only";
import { queueKqIncidentIntervention } from "@/lib/kanab-quest-incidents";
import { kqSettledIncidentRuns, type KqLiveIncidentRun } from "@/lib/kanab-quest-incident-schedule";
import { kqDay, publicKqIncidentRun } from "@/lib/kanab-quest-incident-run";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
export { kqQueueRunCare } from "@/lib/kanab-quest-incident-treatment";
import { getKqWarehouseCare } from "./kanab-quest-warehouse-care-backend";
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
  let irrigationCaughtUp=false;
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
      const bloom=state.cultureCycle?.events.find(e=>e.kind==="flowering"&&e.status!=="upcoming");
      return [{ ...(bloom?.openedAt?{floweringDay:kqDay(clock.businessStartedAt!,Date.parse(bloom.openedAt),cutoverMs)}:{}),
        id: row.id, state, updatedAt: row.updated_at, simulation: state.incidentSimulation,
        plantedDay: kqDay(clock.businessStartedAt!, Date.parse(state.cultureCycle?.plantedAt ?? row.started_at), cutoverMs) }];
    });
    if(runs.some(r=>r.simulation.basilArrival&&r.simulation.basilArrival.day<=day&&r.simulation.basilArrival.day>r.simulation.day)){
      if(!irrigationCaughtUp){
        // Resolve due irrigation through its native owner-locked command
        // before making an irreversible arrival observation.
        await getKqWarehouseCare(userId);
        irrigationCaughtUp=true;
        continue;
      }
      const frozen=await supabase.rpc("rpc_kq_basil_arrival_evidence",{p_user_id:userId});
      // Never use a modern snapshot as retroactive exposure. Without the
      // migration on a preview environment, the feature fails closed.
      if(frozen.error && frozen.error.code!=="PGRST202" && frozen.error.code!=="42883")throw new Error("[supabase:kq-incidents] Relevé des compagnes indisponible.");
      if(Array.isArray(frozen.data))for(const r of runs){
        const e=frozen.data.find(x=>x.runId===r.id&&Number.isSafeInteger(x.day)&&typeof x.eligible==="boolean");
        if(e)r.basilEvidence={day:e.day,eligible:e.eligible};
      }
    }
    const batch = kqSettledIncidentRuns(runs, day);
    if (!batch.length) return;
    // Validate the entire candidate before requesting a single atomic write.
    // The parser also rejects duplicate observations and intervention receipts.
    const ids = batch.flatMap(row => row.simulation.incidents.map(incident => incident.id));
    if (new Set(ids).size !== ids.length || batch.length !== runs.length || new Set(batch.map(row => row.id)).size !== runs.length
      || batch.some(({ id, simulation }, index) => {
        const run = runs[index];
        const history = new Map(run.simulation.incidents.map(i => [i.id, i.appearedDay]));
        for (const incident of simulation.incidents) {
          if (history.has(incident.id) ? history.get(incident.id) !== incident.appearedDay
            : incident.appearedDay <= run.simulation.day) return true;
          history.delete(incident.id);
        }
        return history.size !== 0 || id !== run.id || simulation.day !== day || simulation.day < run.simulation.day
          || simulation.lastGeneratedId < run.simulation.lastGeneratedId
          || !parseKqGameSave(encodeKqSave({ ...run.state, incidentSimulation: simulation }));
      })) throw new Error("[supabase:kq-incidents] Suivi incohérent, sauvegarde conservée.");
    const saved = await supabase.rpc("rpc_kq_settle_incidents", { p_user_id: userId, p_runs: batch });
    if (saved.error) throw new Error("[supabase:kq-incidents] Suivi indisponible.");
    if (saved.data === true) return;
  }
  throw new Error("Les cultures viennent d’évoluer. Actualise leur suivi.");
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
