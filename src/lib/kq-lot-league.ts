import { createHash } from "node:crypto";
import { lockKqBattle, resolveKqBattle, type KqFlowerCard } from "@/lib/kanab-quest-battle";

type LotSnapshot = {
  id: string;
  variety: string;
  stats: KqFlowerCard["stats"];
  rulesVersion: 2 | 3;
};

export type LotLeaguePair = { season: string; a: LotSnapshot; b: LotSnapshot };

export function resolveLotLeaguePair(pair: LotLeaguePair) {
  const { season } = pair;
  const [a, b] = pair.a.id < pair.b.id ? [pair.a, pair.b] : [pair.b, pair.a];
  if (!season || a.id === b.id) throw new Error("invalid_lot_league_pair");
  const seed = createHash("sha256").update(JSON.stringify(["lot-league-v1", season, a.id, b.id])).digest().readUInt32BE(0);
  const card = (x: LotSnapshot): KqFlowerCard => ({
    ...x, ownerName: "", tier: "", status: "available", createdAt: "", integrityCode: "", traits: [],
  });
  // The legacy resolver also returns transient "burned" cards.
  // Never persist those cards: the league records only rounds and the winning lot.
  const result = resolveKqBattle(lockKqBattle(card(a), card(b), seed), seed, new Date(0));
  return { season, a: a.id, b: b.id, winner: result.winner === "player" ? a.id : b.id, rounds: result.rounds };
}
