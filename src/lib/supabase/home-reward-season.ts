import "server-only";

import { ARENA_CUSTOMER_PRIZE_FORMULA, ARENA_CUSTOMER_REWARD_MIN_BATTLES } from "@/lib/arena-customer-rewards";
import { ARENA_FORMULA_VERSION } from "@/lib/arena-ranking";
import { isArenaRewardSeasonOpen } from "@/lib/arena-reward-presentation";
import { cacheArenaSharedRead } from "@/lib/arena-shared-cache";
import { isKqPublicPlayerApiEnabled } from "@/lib/kanab-quest-player-access";
import { createSupabaseServiceClient } from "./admin";

const readSeason = cacheArenaSharedRead("home-reward-season", async () => {
  // Homepage visits must not refresh the Pot or run any of the settlement RPCs.
  const { data, error } = await createSupabaseServiceClient()
    .from("arena_customer_reward_seasons")
    .select("status, starts_at, ends_at, formula_version, ranking_formula_version, min_human_battles, surprise_bps")
    .eq("status", "active")
    .abortSignal(AbortSignal.timeout(1200))
    .maybeSingle();
  if (error) throw error;
  return data;
});

export async function hasOpenHomeRewardSeason(): Promise<boolean> {
  if (!isKqPublicPlayerApiEnabled()) return false;
  try {
    const season = await readSeason();
    return Boolean(
      season && season.formula_version === ARENA_CUSTOMER_PRIZE_FORMULA
        && season.ranking_formula_version === ARENA_FORMULA_VERSION
        && season.min_human_battles === ARENA_CUSTOMER_REWARD_MIN_BATTLES
        && season.surprise_bps === 1000
        && isArenaRewardSeasonOpen({ status: season.status, startsAt: season.starts_at, endsAt: season.ends_at })
    );
  } catch {
    // The catalog stays available even if season status cannot be verified.
    return false;
  }
}
