import "server-only";
import { createSupabaseServiceClient } from "./admin";

/** Uses the database clock and does not settle stock, bills or rewards. */
export async function getKqJuryReadiness(userId: string): Promise<{ availableFlowerCount: number; curingFlowerCount: number; trimFlowerCount?: number; individualReadyFlowerIds?: string[]; individualUnpersistedCount?: number }> {
  const result = await createSupabaseServiceClient().rpc("rpc_kq_jury_readiness", { p_user_id: userId });
  const value = result.data;
  if (result.error || !value || !Number.isSafeInteger(value.availableFlowerCount) || value.availableFlowerCount < 0
    || !Number.isSafeInteger(value.curingFlowerCount) || value.curingFlowerCount < 0
    || (value.individualReadyFlowerIds !== undefined && (!Array.isArray(value.individualReadyFlowerIds) || value.individualReadyFlowerIds.some((id: unknown) => typeof id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))))
    || (value.individualUnpersistedCount !== undefined && (!Number.isSafeInteger(value.individualUnpersistedCount) || value.individualUnpersistedCount < 0))
    || (value.trimFlowerCount !== undefined && (!Number.isSafeInteger(value.trimFlowerCount) || value.trimFlowerCount < 0))) {
    throw new Error("Le suivi de l’affinage et du jury est momentanément indisponible.");
  }
  return { availableFlowerCount: value.availableFlowerCount, curingFlowerCount: value.curingFlowerCount,
    ...(value.trimFlowerCount !== undefined ? { trimFlowerCount: value.trimFlowerCount } : {}),
    ...(value.individualReadyFlowerIds !== undefined ? { individualReadyFlowerIds: value.individualReadyFlowerIds } : {}),
    ...(value.individualUnpersistedCount !== undefined ? { individualUnpersistedCount: value.individualUnpersistedCount } : {}) };
}
