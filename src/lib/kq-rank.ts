import type { ArenaCustomerRewardStanding } from "./arena-customer-rewards";
import { ARENA_CUSTOMER_PRIZE_FORMULA } from "./arena-customer-rewards";

export type RankScores = { notebookScore: number; placardScore: number; businessScore: number; duelSeasonPoints: number };
export type RankSummary = {
  totalPlayers: number;
  score: number | null;
  contributions: RankScores | null;
  nextRank: { rank: number; score: number } | null;
  tied: number;
};

/** Read-only projection. Neither user ids nor other profiles leave the server. */
export function rankSummary(rows: readonly (ArenaCustomerRewardStanding & Partial<RankScores>)[], viewerId?: string): RankSummary {
  const me = viewerId ? rows.find(r => r.playerId === viewerId) : undefined;
  let nextRank: RankSummary["nextRank"] = null;
  let tied = 0;
  for (const row of rows) {
    if (row.leaderboardRank === me?.leaderboardRank) tied++;
    if (row.leaderboardRank < (me?.leaderboardRank ?? Infinity) && row.leaderboardRank > (nextRank?.rank ?? 0)) {
      nextRank = { rank: row.leaderboardRank, score: row.score };
    }
  }
  const { notebookScore, placardScore, businessScore, duelSeasonPoints } = me ?? {};
  return {
    totalPlayers: rows.length, tied, score: me?.score ?? null, nextRank,
    contributions: notebookScore != null && placardScore != null && businessScore != null && duelSeasonPoints != null
      ? { notebookScore, placardScore, businessScore, duelSeasonPoints } : null,
  };
}

export function rankDeadline(value?: string | null) {
  if (!value || !Number.isFinite(Date.parse(value)) || !/(Z|[+-]\d\d:?\d\d)$/i.test(value)) return "Date à annoncer";
  return new Intl.DateTimeFormat("fr-FR", {dateStyle:"medium",timeStyle:"short", timeZone:"Europe/Paris"}).format(new Date(value)) + " (Paris)";
}
export function rankDelivery(formula?: string) {
  if (formula === ARENA_CUSTOMER_PRIZE_FORMULA) return "Lot seul à 0 €, livraison comprise";
  if (formula === "arena-customer-dice-v2") return "Bon sur commande payante";
  return "Mode de remise à confirmer";
}
