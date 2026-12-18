import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getKqRunProjection, type KqGameState } from "../kanab-quest-game";
import { encodeKqSave, parseKqGameSave } from "../kanab-quest-persistence";
import { createKqHarvestMassReceipt, isKqHarvestMassReceipt } from "../kq-harvest-mass-receipt";
import { projectKqRoomCropAdjustment } from "../kq-room-life-crop";
import { isKqRoomLifeEnabledForUser } from "../kq-room-life-release";

export async function readKqHarvestRoomCrop(client: SupabaseClient, ownerId: string, runId: string, state: KqGameState) {
  if (state.stageIndex !== 5 || state.campaign || state.warehouse?.version !== 2 || !await isKqRoomLifeEnabledForUser(ownerId)) return undefined;
  const exposure = await client.rpc("rpc_kq_room_life_crop_service", { p_user_id: ownerId, p_run_id: runId });
  if (exposure.error) throw new Error("Le service du matériel n’a pas pu être vérifié. Réessaie.");
  return exposure.data == null ? undefined : projectKqRoomCropAdjustment(state.warehouse, exposure.data) ?? undefined;
}

/** Must run after the stage-5 commit, whose triggers close the equipment meters.
 * A pending marker survives a lost response and settlement rewrites. The CAS
 * installs only this receipt, never replacing an intervening gameplay change. */
export async function resolveKqHarvestMassReceipt(client: SupabaseClient, ownerId: string, runId: string,
  initial: KqGameState, expectedUpdatedAt?: string,
) {
  let state = initial;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (state.harvestMassReceipt) return state.harvestMassReceipt;
    if (state.harvestMassReceiptPending !== 1) return null;
    if (!expectedUpdatedAt) {
      const row = await client.from("kq_runs").select("state,updated_at").eq("id",runId).eq("user_id",ownerId).maybeSingle();
      if (row.error || !row.data || typeof row.data.updated_at !== "string") throw new Error("[kq:mass-receipt] run reload failed");
      const loaded = parseKqGameSave(encodeKqSave(row.data.state));
      if (!loaded) throw new Error("[kq:mass-receipt] invalid run");
      state = loaded;
      expectedUpdatedAt = row.data.updated_at;
      if (state.harvestMassReceipt) return state.harvestMassReceipt;
    }
    const harvestedAt = state.cultureCycle?.harvestedAt;
    const zoneId = state.warehouse?.zoneId;
    if (!harvestedAt || !zoneId || state.stageIndex !== 5 || state.phase === "complete") {
      throw new Error("[kq:mass-receipt] pending harvest is not drying");
    }
    const crop = await readKqHarvestRoomCrop(client,ownerId,runId,state);
    const receipt = createKqHarvestMassReceipt({lotId:runId,zoneId,varietyCode:state.varietyCode,harvestedAt},
      getKqRunProjection(state,crop).harvestGrams);
    const copy = await client.rpc("rpc_kq_record_harvest_mass_receipt", {
      p_user_id: ownerId, p_run_id: runId, p_expected_updated_at: expectedUpdatedAt, p_receipt: receipt,
    });
    if (copy.error?.message.includes("kq_mass_receipt_stale")) {
      expectedUpdatedAt = undefined;
      continue;
    }
    if (copy.error || !isKqHarvestMassReceipt(copy.data) || copy.data.lotId !== runId) {
      throw new Error(`[kq:mass-receipt] ${copy.error?.message ?? "invalid receipt"}`);
    }
    return copy.data;
  }
  throw new Error("[kq:mass-receipt] culture changed during receipt creation");
}
