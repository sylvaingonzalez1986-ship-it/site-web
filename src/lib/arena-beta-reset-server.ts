import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";

const resetVersionFormat = /^[a-z0-9][a-z0-9-]{0,63}$/;
const uuidFormat = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function resolveArenaBetaResetVersion(authenticatedOwner: string, strict = false): Promise<string | null> {
  const configuredVersion = getArenaBetaResetVersion(authenticatedOwner);
  if (!uuidFormat.test(authenticatedOwner)) return configuredVersion;
  try {
    const { data, error } = await createSupabaseServiceClient()
      .from("kq_beta_reset_notices").select("version").eq("user_id", authenticatedOwner).maybeSingle();
    if (error && strict) throw error;
    if (!error && typeof data?.version === "string" && resetVersionFormat.test(data.version)) {
      return data.version;
    }
  } catch (error) {
    if (strict) throw error;
    // An unavailable notice must not prevent entering the game.
  }
  return configuredVersion;
}

// Non-public config: only the current authenticated player's matching version is serialized.
export function getArenaBetaResetVersion(ownerId: string): string | null {
  const version = process.env.KQ_BETA_RESET_NOTICE_VERSION?.trim();
  if (!version || !resetVersionFormat.test(version)) return null;
  const owners = process.env.KQ_BETA_RESET_NOTICE_OWNERS?.split(",").map(owner => owner.trim());
  return owners?.includes(ownerId) ? version : null;
}
