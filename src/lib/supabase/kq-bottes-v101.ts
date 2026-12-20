import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

type PackRequest =
  | { action: "read"; lot?: string }
  | { action: "open"; packId: string; lot?: string }
  | { action: "gild"; card: number };

export async function getBotteState(owner: string, cmd: PackRequest) {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_bottes_v101", {
    p_user_id: owner,
    p_action: cmd.action,
    p_pack_id: cmd.action === "open" ? cmd.packId : null,
    p_card: cmd.action === "gild" ? cmd.card : null,
    p_lot: cmd.action !== "gild" ? cmd.lot ?? null : null,
  });
  if (result.error) throw new Error(result.error.message);
  if (!result.data || typeof result.data !== "object" || !Array.isArray(result.data.album)
    || !Number.isInteger(result.data.available)) throw new Error("kq_v101_state");
  return result.data;
}

export async function getBotteCounts(owner: string) {
  const { available, compensation, weekPacks, days } = await getBotteState(owner, { action: "read" });
  return { available, compensation, weekPacks, days };
}
