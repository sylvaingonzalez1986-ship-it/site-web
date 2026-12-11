import "server-only";
import { createSupabaseServiceClient } from "./admin";
import { isKqDryerExposure } from "../kq-drying-live-loss";
import { isKqDryerAirSnapshot, type KqDryerAirSnapshot } from "../kq-dryer-airflow";

type Journal = { runId: string; incurredExposure: number; projectedExposure: number; changes: number; profile: KqDryerAirSnapshot };

export async function readKqDryerJournals(ownerId: string, ids: string[]): Promise<Map<string,Journal>> {
  if (!ids.length) return new Map();
  const { data,error } = await createSupabaseServiceClient().rpc("rpc_kq_dryer_journal_batch", {
    p_user_id:ownerId,p_run_ids:ids,
  });
  // Rolling deployment: on the older schema, no journal can exist yet.
  if (error?.code === "PGRST202" && error.message.includes("rpc_kq_dryer_journal_batch")) return new Map();
  if (error || !Array.isArray(data)) throw Error(`[supabase:kq-dryer-journal] ${error?.message ?? "Réponse invalide"}`);
  const result = new Map<string,Journal>();
  for (const row of data) {
    if (!row || typeof row.runId !== "string" || !ids.includes(row.runId) || result.has(row.runId)
      || !isKqDryerExposure(row.incurredExposure) || !isKqDryerExposure(row.projectedExposure)
      || row.incurredExposure > row.projectedExposure || !Number.isSafeInteger(row.changes) || row.changes < 0
      || !isKqDryerAirSnapshot(row.profile)) throw Error("[supabase:kq-dryer-journal] Ligne invalide");
    result.set(row.runId,row as Journal);
  }
  return result;
}
