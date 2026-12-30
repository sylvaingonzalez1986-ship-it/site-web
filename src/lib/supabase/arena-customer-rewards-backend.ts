import "server-only";
import { rankSummary } from "@/lib/kq-rank";
import { cacheArenaSharedRead, invalidateArenaSharedReads } from "@/lib/arena-shared-cache";
import { getArenaRewardMilestone } from "@/lib/arena-reward-presentation";
import { ARENA_FORMULA_VERSION } from "@/lib/arena-ranking";
import { arenaPublicPlayerKey } from "@/lib/arena-public-player-key";

import { createHash } from "node:crypto";
import {
  ARENA_CUSTOMER_REWARD_SLOTS,
  ARENA_CUSTOMER_PRIZE_FORMULA, buildArenaCustomerRewardPreview,
  isArenaCustomerRewardEligible,
  type ArenaCustomerRewardStanding, type ArenaPrizeDelivery,
} from "@/lib/arena-customer-rewards";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getKqArenaLeaderboardInternal } from "@/lib/supabase/kanab-quest-backend";

export async function recordArenaPrizeReturn(itemId: number, reference: string, grams: number) {
  const result = await createSupabaseServiceClient().rpc("rpc_arena_prize_record_return", {
    p_item_id: itemId, p_reference: reference, p_grams: grams,
  });
  if (result.error) throw new Error("Retour indisponible. Vérifier la référence et le poids de la ligne de commande.");
  invalidateArenaSharedReads();
  return { itemId, reference, grams: Number(result.data) };
}

type RewardPoolRpcPayload = {
  seasonCode?: unknown;
  status?: unknown;
  formulaVersion?: unknown;
  baseGrams?: unknown;
  guaranteedBaseGrams?: unknown;
  seasonSalesGrams?: unknown;
  adjustmentGrams?: unknown;
  floorSupplementGrams?: unknown;
  carryInGrams?: unknown;
  carryPending?: unknown;
  reportGrams?: unknown;
  unknownSaleLines?: unknown;
  contributionRateBps?: unknown;
  surpriseShareBps?: unknown;
  minHumanBattles?: unknown;
  startsAt?: unknown;
  endsAt?: unknown;
  poolGrams?: unknown;
  currentWeekGrams?: unknown;
  weeklyDice?: unknown;
  updatedAt?: unknown;
  lastFinalWeek?: unknown;
  viewerRoll?: unknown;
  alreadyRolled?: unknown;
};

const toNumber = (value: unknown, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

function toRewardStandings(entries: Awaited<ReturnType<typeof getKqArenaLeaderboardInternal>>["entries"], rankingFormulaVersion?: string): ArenaCustomerRewardStanding[] {
  return entries.map((entry) => ({
    playerId: entry.userId,
    leaderboardRank: entry.rank,
    pseudo: entry.pseudo,
    score: entry.score,
    rating: entry.rating,
    wins: entry.wins,
    losses: entry.losses,
    ...(entry.qualifyingMatches !== undefined ? { qualifyingMatches: entry.qualifyingMatches } : {}),
    ...(rankingFormulaVersion ? { rankingFormulaVersion, tastedFlowerCount: entry.tastedFlowerCount ?? 0 } : {}),
  }));
}

async function getActiveRewardSeasonCode() {
  const supabase = createSupabaseServiceClient();
  const result = await supabase.from("arena_customer_reward_seasons")
    .select("season_code")
    .in("status", ["active", "frozen", "settled"])
    .order("starts_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (result.error) throw new Error(`[supabase:arena_customer_reward_seasons] ${result.error.message}`);
  if (!result.data?.season_code) throw new Error("Aucune saison de récompenses client active.");
  return String(result.data.season_code);
}

async function loadSharedRewardPool(finalizePreviousWeeks = false) {
  const supabase = createSupabaseServiceClient();
  const seasonCode = await getActiveRewardSeasonCode();
  const [poolResult, seasonResult] = await Promise.all([
    supabase.rpc("rpc_arena_refresh_customer_reward_pool", {
      p_season_code: seasonCode,
      p_finalize_previous_weeks: finalizePreviousWeeks,
    }),
    supabase.from("arena_customer_reward_seasons").select("*").eq("season_code", seasonCode).single(),
  ]);
  if (poolResult.error) throw new Error(`[supabase:rpc_arena_refresh_customer_reward_pool] ${poolResult.error.message}`);
  const raw = poolResult.data && typeof poolResult.data === "object" && !Array.isArray(poolResult.data)
    ? poolResult.data as RewardPoolRpcPayload
    : {};
  if (seasonResult.error) throw new Error("Classement de clôture indisponible.");
  const leaderboard = raw.status === "active" ? await getKqArenaLeaderboardInternal() : null;
  const snapshot = seasonResult.data?.standings_snapshot as ArenaCustomerRewardStanding[] | null;
  const current = leaderboard?.seasonCode === seasonCode ? leaderboard : null;
  const rankingRevision = current ? createHash("sha256").update(JSON.stringify(current.entries)).digest("hex") : null;
  // Keep the historical reward projection and settlement inputs intact.
  const standings = current ? toRewardStandings(current.entries, current.formulaVersion) : Array.isArray(snapshot) ? snapshot : [];
  const displayStandings = current
    ? standings.map((standing, index) => {
        const { notebookScore, placardScore, businessScore, duelSeasonPoints } = current.entries[index];
        return { ...standing, notebookScore, placardScore, businessScore, duelSeasonPoints };
      })
    : !leaderboard && Array.isArray(snapshot) ? snapshot : null;
  const rankingFormulaVersion = leaderboard && leaderboard.seasonCode === seasonCode
    ? leaderboard.formulaVersion : standings[0]?.rankingFormulaVersion ?? seasonResult.data?.ranking_formula_version;
  return { seasonCode, raw, standings, rankingFormulaVersion, rankingRevision, displayStandings };
}

const readCachedRewardPool = cacheArenaSharedRead("reward-pool-with-rank-v1", () => loadSharedRewardPool());

export async function getArenaCustomerRewardPool(input: { finalizePreviousWeeks?: boolean; viewerId?: string; fresh?: boolean } = {}) {
  const supabase = createSupabaseServiceClient();
  const { seasonCode, raw, standings, rankingFormulaVersion, rankingRevision, displayStandings } = input.fresh || input.finalizePreviousWeeks
    ? await loadSharedRewardPool(input.finalizePreviousWeeks === true)
    : await readCachedRewardPool();
  const poolGrams = Math.max(0, toNumber(raw.poolGrams));
  const funding = {
    base: raw.guaranteedBaseGrams, carry: raw.carryInGrams, sales: raw.seasonSalesGrams,
    adjustments: raw.adjustmentGrams, supplement: raw.floorSupplementGrams,
  };
  const prizeRules = raw.formulaVersion === ARENA_CUSTOMER_PRIZE_FORMULA;
  const minHumanBattles = Math.max(0, Math.floor(toNumber(raw.minHumanBattles, 3)));
  const preview = buildArenaCustomerRewardPreview(poolGrams, standings, minHumanBattles);
  const viewerStanding = input.viewerId ? standings.find(entry => entry.playerId === input.viewerId) : null;
  const viewerProjection = input.viewerId ? preview.rankingWinners.find(entry => entry.playerId === input.viewerId) : null;
  // Positive scores or qualified zero scores are present in the ranking.
  // Partial participation for an unranked player is read separately, never
  // presented as a qualification or a position.
  let viewerMatches: number | null = viewerStanding ? viewerStanding.qualifyingMatches ?? viewerStanding.wins + viewerStanding.losses : 0;
  if (input.viewerId && raw.status === "active" && !viewerStanding) {
    const result = await supabase.rpc("rpc_kq_pot_qualification_progress", { p_season_code: seasonCode, p_user: input.viewerId });
    viewerMatches = result.error || result.data == null ? null : toNumber(result.data);
  }
  let viewerGrant: { grams: number; kind: string } | null = null;
  if (input.viewerId && raw.status === "settled") {
    const result = await supabase.from("arena_customer_reward_grants").select("gift_weight_grams,kind")
      .eq("season_code", seasonCode).eq("user_id", input.viewerId).maybeSingle();
    if (result.error) throw new Error("Récompense attribuée indisponible.");
    if (result.data) viewerGrant = { grams: Number(result.data.gift_weight_grams), kind: String(result.data.kind) };
  }
  const lastFinalWeek = raw.lastFinalWeek && typeof raw.lastFinalWeek === "object" && !Array.isArray(raw.lastFinalWeek)
    ? raw.lastFinalWeek as Record<string, unknown>
    : null;
  const weeklyDice = raw.weeklyDice && typeof raw.weeklyDice === "object" && !Array.isArray(raw.weeklyDice)
    ? raw.weeklyDice as Record<string, unknown>
    : {};

  return {
    seasonCode: String(raw.seasonCode ?? seasonCode),
    status: String(raw.status ?? "active"),
    rankingRevision,
    summary: displayStandings ? rankSummary(displayStandings, input.viewerId) : null,
    viewer: input.viewerId ? {
      rank: viewerStanding?.leaderboardRank ?? null,
      battles: viewerMatches,
      tastedFlowerCount: viewerStanding?.tastedFlowerCount ?? 0,
      eligible: viewerStanding ? isArenaCustomerRewardEligible(viewerStanding, minHumanBattles) : false,
      estimatedGrams: viewerProjection?.grams ?? null,
      grant: viewerGrant,
    } : null,
    formulaVersion: String(raw.formulaVersion ?? "arena-customer-v1"),
    ...(typeof funding.base === "number" && typeof funding.carry === "number" && typeof funding.sales === "number"
      && typeof funding.adjustments === "number" && typeof funding.supplement === "number"
      && Math.round((funding.base + funding.carry + funding.sales + funding.adjustments + funding.supplement) * 10) === Math.round(poolGrams * 10)
      ? { funding: { base: funding.base, carry: funding.carry, sales: funding.sales, adjustments: funding.adjustments, supplement: funding.supplement } } : {}),
    ...(prizeRules ? {
      baseGrams: toNumber(raw.baseGrams), carryInGrams: toNumber(raw.carryInGrams), carryPending: raw.carryPending === true,
      reportGrams: raw.reportGrams == null
        ? Math.round((poolGrams - preview.rankingWinners.reduce((sum, winner) => sum + winner.grams, 0)
          - (preview.surpriseCandidates.length ? preview.surprisePoolGrams : 0)) * 10) / 10
        : toNumber(raw.reportGrams),
      unknownSaleLines: raw.unknownSaleLines == null ? null : toNumber(raw.unknownSaleLines),
    } : {}),
    rankingFormulaVersion: rankingFormulaVersion ?? "arena-v2",
    minimumTastedFlowers: rankingFormulaVersion === ARENA_FORMULA_VERSION ? 1 : null,
    contributionRateBps: Math.floor(toNumber(raw.contributionRateBps, 100)),
    poolGrams,
    wholePoolGrams: preview.wholePoolGrams,
    carriedGrams: preview.carriedGrams,
    currentWeekGrams: Math.max(0, toNumber(raw.currentWeekGrams)),
    startsAt: raw.startsAt ? String(raw.startsAt) : null,
    endsAt: raw.endsAt ? String(raw.endsAt) : null,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : new Date().toISOString(),
    lastFinalWeek: lastFinalWeek ? {
      startsOn: String(lastFinalWeek.startsOn ?? ""),
      endsOn: String(lastFinalWeek.endsOn ?? ""),
      contributionGrams: Math.max(0, toNumber(lastFinalWeek.contributionGrams)),
    } : null,
    weeklyDice: {
      startsOn: weeklyDice.startsOn ? String(weeklyDice.startsOn) : null,
      endsOn: weeklyDice.endsOn ? String(weeklyDice.endsOn) : null,
      rollCount: Math.max(0, Math.floor(toNumber(weeklyDice.rollCount))),
      average: weeklyDice.average === null || weeklyDice.average === undefined
        ? null
        : Math.max(1, Math.min(6, toNumber(weeklyDice.average))),
      rateBps: Math.floor(toNumber(weeklyDice.rateBps, raw.contributionRateBps === undefined ? 100 : toNumber(raw.contributionRateBps))),
      eligibleFlowerGrams: Math.max(0, toNumber(weeklyDice.eligibleFlowerGrams)),
      contributionGrams: Math.max(0, toNumber(weeklyDice.contributionGrams, raw.currentWeekGrams === undefined ? 0 : toNumber(raw.currentWeekGrams))),
    },
    milestone: getArenaRewardMilestone(poolGrams),
    minimumHumanBattles: minHumanBattles,
    eligiblePlayers: preview.eligiblePlayers,
    // A large tie can contain thousands of zero-gram projections. Keep those
    // in the private viewer calculation, but only publish distributable gifts.
    topRewards: preview.rankingWinners.filter((winner) => winner.grams > 0).map((winner) => ({
      entryKey: arenaPublicPlayerKey(winner.playerId),
      leaderboardRank: winner.leaderboardRank,
      rewardRank: winner.rewardRank,
      pseudo: winner.pseudo,
      shareBps: winner.shareBps,
      estimatedGrams: winner.grams,
      tiedPlayers: winner.tiedPlayers,
      occupiedThroughRank: winner.occupiedThroughRank,
    })),
    distribution: preview.slots.map((slot) => ({
      code: slot.code,
      kind: slot.kind,
      rewardRank: slot.rewardRank,
      label: slot.label,
      shareBps: slot.shareBps,
      estimatedGrams: slot.grams,
    })),
    surpriseReward: {
      shareBps: Math.floor(toNumber(raw.surpriseShareBps, 1_000)),
      estimatedGrams: preview.surprisePoolGrams,
      eligiblePlayers: preview.surpriseCandidates.length,
      oneChancePerCustomer: true,
    },
  };
}

export async function getArenaPrizeDeliveries(userId: string): Promise<ArenaPrizeDelivery[]> {
  const client = createSupabaseServiceClient();
  const result = await client.from("arena_customer_reward_grants")
    .select("id,season_code,kind,gift_weight_grams,fulfillment_order_id,arena_customer_reward_seasons!inner(formula_version,status)")
    .eq("user_id", userId).is("claim_id", null)
    .eq("arena_customer_reward_seasons.formula_version", ARENA_CUSTOMER_PRIZE_FORMULA)
    .eq("arena_customer_reward_seasons.status", "settled")
    .order("granted_at", { ascending: false });
  if (result.error) throw new Error("Tes lots sont momentanément indisponibles.");
  return result.data.map(award => ({
    id: award.id, seasonCode: award.season_code, kind: award.kind === "surprise" ? "surprise" : "ranking",
    grams: Number(award.gift_weight_grams), orderId: award.fulfillment_order_id,
  }));
}

export async function createArenaPrizeDelivery(grantId: string, userId: string, shipping: {
  name: string; address: string; city: string; postalCode: string; email: string; phone: string;
}) {
  const client = createSupabaseServiceClient();
  return client.rpc("rpc_arena_order_customer_prize", { p_grant_id: grantId, p_user_id: userId, p_shipping: shipping });
}

export async function getArenaCustomerRewardDiceState(userId: string) {
  const supabase = createSupabaseServiceClient();
  const { seasonCode, raw } = await readCachedRewardPool();
  const weeklyDice = raw.weeklyDice && typeof raw.weeklyDice === "object" && !Array.isArray(raw.weeklyDice)
    ? raw.weeklyDice as Record<string, unknown>
    : {};
  const startsOn = weeklyDice.startsOn ? String(weeklyDice.startsOn) : null;
  const [profileResult, rollResult] = await Promise.all([
    supabase.from("kq_rank_profiles")
      .select("user_id")
      .eq("season_code", seasonCode)
      .eq("user_id", userId)
      .maybeSingle(),
    startsOn
      ? supabase.from("arena_customer_reward_week_rolls")
          .select("dice_value, rolled_at")
          .eq("season_code", seasonCode)
          .eq("week_start", startsOn)
          .eq("user_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (profileResult.error) throw new Error(`[supabase:kq_rank_profiles] ${profileResult.error.message}`);
  if (rollResult.error) throw new Error(`[supabase:arena_customer_reward_week_rolls] ${rollResult.error.message}`);
  return {
    seasonCode,
    startsOn,
    endsOn: weeklyDice.endsOn ? String(weeklyDice.endsOn) : null,
    eligible: Boolean(profileResult.data),
    viewerRoll: rollResult.data ? Math.floor(toNumber(rollResult.data.dice_value)) : null,
    rolledAt: rollResult.data?.rolled_at ? String(rollResult.data.rolled_at) : null,
  };
}

export async function rollArenaCustomerRewardDice(userId: string) {
  const supabase = createSupabaseServiceClient();
  const seasonCode = await getActiveRewardSeasonCode();
  const result = await supabase.rpc("rpc_arena_roll_customer_reward_dice", {
    p_season_code: seasonCode,
    p_user_id: userId,
  });
  if (result.error) {
    const message = result.error.message;
    if (message.includes("arena_customer_reward_dice_player_required")) {
      throw new Error("Crée ton profil de joueur dans l’Arène avant de lancer le dé.");
    }
    if (message.includes("arena_customer_reward_dice_closed")) {
      throw new Error("Les lancers de cette semaine sont terminés.");
    }
    throw new Error(`[supabase:rpc_arena_roll_customer_reward_dice] ${message}`);
  }
  const raw = result.data && typeof result.data === "object" && !Array.isArray(result.data)
    ? result.data as RewardPoolRpcPayload
    : {};
  invalidateArenaSharedReads();
  const pool = await getArenaCustomerRewardPool({ viewerId: userId, fresh: true });
  return {
    viewerRoll: Math.max(1, Math.min(6, Math.floor(toNumber(raw.viewerRoll, 1)))),
    alreadyRolled: raw.alreadyRolled === true,
    pool,
  };
}

export async function freezeArenaCustomerRewardSeason(execute: boolean) {
  const supabase = createSupabaseServiceClient();
  const seasonCode = await getActiveRewardSeasonCode();
  const leaderboard = await getKqArenaLeaderboardInternal({ forceRefresh: true });
  if (leaderboard.seasonCode !== seasonCode) throw new Error("La saison du classement ne correspond pas à celle des récompenses.");
  const result = await supabase.rpc("rpc_arena_freeze_customer_reward_snapshot", {
    p_standings: toRewardStandings(leaderboard.entries, leaderboard.formulaVersion),
    p_season_code: seasonCode,
    p_execute: execute,
  });
  if (result.error) throw new Error(`[supabase:rpc_arena_freeze_customer_reward_season] ${result.error.message}`);
  if (execute) invalidateArenaSharedReads();
  return {
    ...(result.data && typeof result.data === "object" ? result.data as Record<string, unknown> : {}),
    seasonCode,
  };
}

export async function settleArenaCustomerRewards(execute: boolean) {
  const supabase = createSupabaseServiceClient();
  const seasonCode = await getActiveRewardSeasonCode();
  const pool = await getArenaCustomerRewardPool({ finalizePreviousWeeks: true });
  if (pool.seasonCode !== seasonCode) throw new Error("Saisons incompatibles.");
  const seasonResult = await supabase.from("arena_customer_reward_seasons").select("*").eq("season_code", seasonCode).single();
  if (seasonResult.error) throw new Error("Classement de clôture indisponible.");
  let standings = seasonResult.data?.standings_snapshot as ArenaCustomerRewardStanding[] | null;
  if (!standings && pool.status === "active" && !execute) {
    const leaderboard = await getKqArenaLeaderboardInternal({ forceRefresh: true });
    if (leaderboard.seasonCode !== seasonCode) throw new Error("Saisons incompatibles.");
    standings = toRewardStandings(leaderboard.entries, leaderboard.formulaVersion);
  }
  if (!Array.isArray(standings)) throw new Error("Aucun classement figé disponible. Vérifier la clôture avant attribution.");
  const preview = buildArenaCustomerRewardPreview(pool.poolGrams, standings, pool.minimumHumanBattles);
  const topRewards = preview.rankingWinners.filter((winner) => winner.grams > 0).map((winner) => ({
    userId: winner.playerId,
    leaderboardRank: winner.leaderboardRank,
    rewardRank: winner.rewardRank,
    shareBps: winner.shareBps,
    grams: winner.grams,
    score: winner.score,
    rating: winner.rating,
    wins: winner.wins,
    losses: winner.losses,
    ...(winner.rankingFormulaVersion ? { rankingFormulaVersion: winner.rankingFormulaVersion, tastedFlowerCount: winner.tastedFlowerCount ?? 0 } : {}),
  }));
  const surpriseCandidates = preview.surpriseCandidates.map((candidate) => ({
    userId: candidate.playerId,
    leaderboardRank: candidate.leaderboardRank,
    score: candidate.score,
    rating: candidate.rating,
    wins: candidate.wins,
    losses: candidate.losses,
    ...(candidate.rankingFormulaVersion ? { rankingFormulaVersion: candidate.rankingFormulaVersion, tastedFlowerCount: candidate.tastedFlowerCount ?? 0 } : {}),
  }));
  const candidateHash = createHash("sha256")
    .update(surpriseCandidates.map((candidate) => `${candidate.leaderboardRank}:${candidate.userId}`).join("\n"))
    .digest("hex");
  const result = await supabase.rpc("rpc_arena_settle_customer_rewards", {
    p_season_code: seasonCode,
    p_top_rewards: topRewards,
    p_surprise_candidates: surpriseCandidates,
    p_candidate_hash: candidateHash,
    p_surprise_grams: preview.surprisePoolGrams,
    p_execute: execute,
  });
  if (result.error) throw new Error(`[supabase:rpc_arena_settle_customer_rewards] ${result.error.message}`);
  if (execute) invalidateArenaSharedReads();
  return {
    seasonCode,
    poolGrams: pool.poolGrams,
    candidateHash,
    // A concurrent fractional correction can preserve every whole-gram award.
    // The SQL receipt remains authoritative, including on an idempotent retry.
    ...(result.data && typeof result.data === "object" ? result.data as Record<string, unknown> : {}),
    shares: ARENA_CUSTOMER_REWARD_SLOTS.map((slot) => ({ code: slot.code, shareBps: slot.shareBps })),
  };
}
